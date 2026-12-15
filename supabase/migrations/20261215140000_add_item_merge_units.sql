-- Spájanie vlastných položiek – jedno pravidlo pre appku aj databázu (pokyn majiteľa 15. 12.: „500 g pre mňa
-- k 500 g na recept = 1 kg; 1 kus pre mňa ostane ako kus“).
--
-- 1. item_key: rovnaký výrobok aj v inom tvare („banán“ = „banány“, „rožok“ = „rožky“) – presne ako itemKey
--    v appke (src/features/lists/qty.ts). Doteraz appka spájala podľa tvarov a databáza len podľa presného názvu.
-- 2. Jednotky v jednom druhu sa sčítajú: g/dkg/kg, ml/dl/l, kusy, balenia. Výsledok je v jednotke riadku, ktorý už
--    v zozname je (500 g + 1 kg = 1500 g; 1 kg + 500 g = 1,5 kg). Kusy a gramy sa nesčítajú (nevieme, koľko váži kus).
-- 3. Nové pridanie s poznámkou ostane samostatné; bez poznámky sa pripočíta aj k položke s poznámkou.
-- add_item vracia pri spojení aj 'added' (pridané množstvo v jednotke riadku) a 'unit' – appka podľa toho vráti späť.

create or replace function public.item_key(p text)
returns text
language sql
immutable parallel safe
set search_path to ''
as $$
  select coalesce(string_agg(
           regexp_replace(
             case when length(w) > 3 then regexp_replace(w, '(ami|ach|ov|om|ia|ie|y|a|e|i|o|u)$', '') else w end,
             '([^aeiouy])[oe]([^aeiouy])$', '\1\2'),
           ' ' order by n), '')
    from unnest(string_to_array(public.name_key(p), ' ')) with ordinality as x(w, n)
$$;

-- druh jednotky (ks, bal, g, ml, inak jednotka sama) a jej veľkosť v základnej jednotke druhu
create or replace function public.unit_family(u text)
returns text
language sql
immutable parallel safe
set search_path to ''
as $$
  select case
    when nullif(trim(u), '') is null or lower(u) = 'ks' then 'ks'
    when lower(u) in ('g', 'dkg', 'kg') then 'g'
    when lower(u) in ('ml', 'dl', 'l') then 'ml'
    else lower(u) end
$$;

create or replace function public.unit_factor(u text)
returns numeric
language sql
immutable parallel safe
set search_path to ''
as $$
  select case lower(coalesce(u, ''))
    when 'dkg' then 10 when 'kg' then 1000 when 'dl' then 100 when 'l' then 1000 else 1 end::numeric
$$;

create or replace function public.add_item(
  p_list_id uuid, p_name text, p_quantity numeric default null, p_unit text default null, p_note text default null,
  p_category_id text default null, p_category_guess text default null, p_client_op_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  uid  uuid := public._require_uid();
  lst  public.shopping_lists;
  s    public.shopping_sessions;
  cat  text;
  new_id uuid;
  nm   text := trim(coalesce(p_name, ''));
  un   text := nullif(trim(p_unit), '');
  nt   text := nullif(trim(p_note), '');
  hit  public.shopping_list_items;
  amt  numeric;
  q    numeric;
begin
  if char_length(nm) not between 1 and 120 then raise exception 'VALIDATION'; end if;

  if p_client_op_id is not null then
    select id into new_id from public.shopping_list_items where client_op_id = p_client_op_id;
    if found then return jsonb_build_object('kind', 'ITEM', 'id', new_id); end if;
    select id into new_id from public.addition_requests where client_op_id = p_client_op_id;
    if found then return jsonb_build_object('kind', 'REQUEST', 'id', new_id); end if;
  end if;

  select * into lst from public.shopping_lists where id = p_list_id;
  if not found or not public.can_access_list(lst.id) then raise exception 'NOT_FOUND'; end if;
  if lst.is_archived then raise exception 'LIST_ARCHIVED'; end if;

  if p_category_id is not null and exists (select 1 from public.categories where id = p_category_id) then
    cat := p_category_id;
    perform public._remember_category(lst.household_id, nm, cat);
  else
    select category_id into cat from public.category_memory
     where household_id = lst.household_id and name_key = public.name_key(nm);
    if cat is null and exists (select 1 from public.categories where id = p_category_guess) then
      cat := p_category_guess;
    end if;
  end if;
  cat := coalesce(cat, 'other');

  -- Pridanie do nákupu z histórie ho vráti medzi rozpracované.
  if lst.completed_at is not null then
    update public.shopping_lists set completed_at = null where id = lst.id;
  end if;

  s := public._lock_active_session(p_list_id);

  if s.id is null or s.shopper_id = uid then
    -- súbežné pridania do toho istého zoznamu jedno po druhom (inak by obe nenašli riadok a obe ho vložili)
    perform 1 from public.shopping_lists where id = p_list_id for update;
    if nt is null then
      select x.* into hit from public.shopping_list_items x
       where x.list_id = p_list_id and x.status = 'OPEN' and x.needs is null
         and coalesce(cardinality(x.recipe_keys), 0) = 0
         and public.item_key(x.name) = public.item_key(nm)
         and public.unit_family(x.unit) = public.unit_family(un)
       order by x.created_at limit 1;
      if hit.id is not null then
        amt := trim_scale(round(coalesce(p_quantity, 1) * public.unit_factor(un) / public.unit_factor(hit.unit), 3));
        update public.shopping_list_items
           set quantity = coalesce(quantity, 1) + amt
         where id = hit.id
        returning quantity into q;
        return jsonb_build_object('kind', 'ITEM', 'id', hit.id, 'merged', true, 'quantity', q,
                                  'unit', hit.unit, 'added', amt);
      end if;
    end if;

    insert into public.shopping_list_items
      (list_id, household_id, name, quantity, unit, note, category_id, added_by, client_op_id)
    values
      (p_list_id, lst.household_id, nm, p_quantity, un, nt, cat, uid, p_client_op_id)
    returning id into new_id;
    return jsonb_build_object('kind', 'ITEM', 'id', new_id);
  end if;

  insert into public.addition_requests
    (session_id, list_id, household_id, requested_by, requested_for,
     name, quantity, unit, note, category_id, client_op_id)
  values
    (s.id, p_list_id, lst.household_id, uid, s.shopper_id,
     nm, p_quantity, un, nt, cat, p_client_op_id)
  returning id into new_id;
  return jsonb_build_object('kind', 'REQUEST', 'id', new_id, 'shopper_id', s.shopper_id);
exception
  when unique_violation then
    select id into new_id from public.shopping_list_items where client_op_id = p_client_op_id;
    if found then return jsonb_build_object('kind', 'ITEM', 'id', new_id); end if;
    select id into new_id from public.addition_requests where client_op_id = p_client_op_id;
    if found then return jsonb_build_object('kind', 'REQUEST', 'id', new_id); end if;
    raise;
end $function$;
