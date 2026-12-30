-- Vlastná položka sa pripočíta k rovnakej vlastnej položke v zozname (pokyn majiteľa 15. 12.: „Pomaranč 2×“).
-- Doteraz to robila len appka podľa toho, čo mala načítané: dvojité ťuknutie (0,14 s) alebo „Aj pre mňa“ skôr,
-- ako sa zoznam obnovil, vytvorili druhý riadok. Teraz rozhoduje databáza: otvorená vlastná položka (bez potrieb
-- receptov), rovnaký názov (name_key), obe v kusoch/baleniach a bez poznámky → quantity + nové množstvo.
-- Súbežné pridania do jedného zoznamu sa radia zámkom riadku zoznamu. Suroviny z receptov sa nespájajú (návrh 2:
-- presný súčet z receptov ostáva oddelený od „pre teba“). Žiadosť pre iného nakupujúceho ostáva bez zmeny.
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
    if nt is null and coalesce(un, 'ks') in ('ks', 'bal') then
      update public.shopping_list_items i
         set quantity = coalesce(i.quantity, 1) + coalesce(p_quantity, 1)
       where i.id = (
         select x.id from public.shopping_list_items x
          where x.list_id = p_list_id and x.status = 'OPEN' and x.needs is null
            and coalesce(cardinality(x.recipe_keys), 0) = 0 and x.note is null
            and public.name_key(x.name) = public.name_key(nm)
            and coalesce(x.unit, 'ks') = coalesce(un, 'ks')
          order by x.created_at limit 1)
      returning i.id, i.quantity into new_id, q;
      if new_id is not null then
        return jsonb_build_object('kind', 'ITEM', 'id', new_id, 'merged', true, 'quantity', q);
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
