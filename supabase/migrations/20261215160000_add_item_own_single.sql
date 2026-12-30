-- „Pre mňa“ je pri výrobku jedno množstvo v jednej jednotke (pokyn majiteľa 15. 12.: „500 g na recept + 1 kus pre mňa,
-- ALEBO namiesto kusu 200 g → spolu 700 g; nie recept + 200 g + 1 kus – to je nezmysel“).
--
-- Vlastná položka bez poznámky a rovnaký výrobok (item_key) už v zozname ako vlastná:
--   * rovnaký druh jednotky (ks, bal, g/dkg/kg, ml/dl/l) → pripočíta sa v jednotke riadku (ako doteraz);
--   * iný druh (bol 1 ks, teraz 200 g) → NAHRADÍ množstvo aj jednotku; vráti 'replaced' a pôvodné množstvo
--     a jednotku ('prev_quantity', 'prev_unit'), aby appka vedela povedať „namiesto 1 ks“ a vrátiť to späť.
-- Pridanie s poznámkou ostáva samostatnou položkou. Žiadosť pre iného nakupujúceho bez zmeny.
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
      -- vlastná položka toho istého výrobku; prednosť má tá v rovnakom druhu jednotky
      select x.* into hit from public.shopping_list_items x
       where x.list_id = p_list_id and x.status = 'OPEN' and x.needs is null
         and coalesce(cardinality(x.recipe_keys), 0) = 0 and x.note is null
         and public.item_key(x.name) = public.item_key(nm)
       order by (public.unit_family(x.unit) = public.unit_family(un)) desc, x.created_at
       limit 1;
      if hit.id is not null and public.unit_family(hit.unit) = public.unit_family(un) then
        amt := trim_scale(round(coalesce(p_quantity, 1) * public.unit_factor(un) / public.unit_factor(hit.unit), 3));
        update public.shopping_list_items
           set quantity = coalesce(quantity, 1) + amt
         where id = hit.id
        returning quantity into q;
        return jsonb_build_object('kind', 'ITEM', 'id', hit.id, 'merged', true, 'quantity', q,
                                  'unit', hit.unit, 'added', amt);
      elsif hit.id is not null then
        update public.shopping_list_items
           set quantity = p_quantity, unit = un
         where id = hit.id;
        return jsonb_build_object('kind', 'ITEM', 'id', hit.id, 'merged', true, 'replaced', true,
                                  'quantity', coalesce(p_quantity, 1), 'unit', un,
                                  'prev_quantity', coalesce(hit.quantity, 1), 'prev_unit', hit.unit);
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
