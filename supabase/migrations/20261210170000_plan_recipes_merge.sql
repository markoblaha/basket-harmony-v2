-- Zlúčenie surovín viacerých receptov v jednom zozname. Recept pridaný do zoznamu, v ktorom rovnakú surovinu
-- potrebuje iný recept, doteraz pridal druhý riadok („Maslo · na Slimáky“ + „Maslo · na Filety“) – v zozname aj pri
-- nákupe dvakrát a s dvojnásobným počtom balení. Appka spočíta, koľko treba spolu (pozná balenia potravín), a pošle
-- pri položke merge_id (riadok, ktorý už v zozname je) a merge_quantity / merge_unit / merge_note (súčet).
-- Databáza riadok prepíše, len ak je v tomto zozname, nekúpený a nikto iný práve nenakupuje; inak pridá položku
-- ako doteraz (samostatný riadok receptu, počas cudzieho nákupu žiadosť). Položka bez názvu len s merge_* (prepočet
-- po odobratí receptu z plánu) sa vtedy preskočí. Vracia aj počet zlúčených („merged“). Nič sa nemaže.
create or replace function public.plan_recipes(p_household_id uuid, p_list_id uuid, p_new_list jsonb, p_items jsonb, p_recipes jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  uid   uuid := public._require_uid();
  lid   uuid := p_list_id;
  it    jsonb;
  rc    jsonb;
  res   jsonb;
  day   date;
  nm    text;
  qty   numeric;
  un    text;
  nt    text;
  n_it  int := 0;
  n_req int := 0;
  n_skip int := 0;
  n_mrg int := 0;
  mid   uuid;
  s     public.shopping_sessions;
begin
  if not public.is_member(p_household_id) then raise exception 'NOT_FOUND'; end if;
  if jsonb_typeof(coalesce(p_items, 'null')) <> 'array' or jsonb_typeof(coalesce(p_recipes, 'null')) <> 'array'
     or jsonb_array_length(p_items) > 120 or jsonb_array_length(p_recipes) > 20 then
    raise exception 'INVALID_INPUT';
  end if;

  if lid is null and jsonb_typeof(coalesce(p_new_list, 'null')) = 'object' then
    if coalesce(btrim(p_new_list->>'name'), '') = '' then raise exception 'INVALID_INPUT'; end if;
    insert into public.shopping_lists (household_id, name, created_by, planned_for, note)
    values (p_household_id, left(btrim(p_new_list->>'name'), 60), uid,
            nullif(p_new_list->>'planned_for', '')::date, nullif(left(btrim(p_new_list->>'note'), 300), ''))
    returning id into lid;
  elsif lid is not null and (not exists (select 1 from public.shopping_lists where id = lid and household_id = p_household_id)
        or not public.can_access_list(lid)) then
    raise exception 'NOT_FOUND';
  end if;
  if lid is null and jsonb_array_length(p_items) > 0 then raise exception 'INVALID_INPUT'; end if;
  if lid is not null and jsonb_array_length(p_items) > 0 then s := public._lock_active_session(lid); end if;

  for it in select * from jsonb_array_elements(p_items) loop
    -- rovnako ako add_item: orezaný názov, prázdna jednotka/poznámka = null
    nm  := btrim(coalesce(it->>'name', ''));
    qty := nullif(it->>'quantity', '')::numeric;
    un  := nullif(btrim(coalesce(it->>'unit', '')), '');
    nt  := nullif(btrim(left(coalesce(it->>'note', ''), 200)), '');
    mid := nullif(it->>'merge_id', '')::uuid;
    if mid is not null and (s.id is null or s.shopper_id = uid) then
      update public.shopping_list_items
         set quantity = nullif(it->>'merge_quantity', '')::numeric,
             unit = nullif(btrim(coalesce(it->>'merge_unit', '')), ''),
             note = nullif(btrim(left(coalesce(it->>'merge_note', ''), 200)), '')
       where id = mid and list_id = lid and status = 'OPEN';
      if found then n_mrg := n_mrg + 1; continue; end if;
    end if;
    if nm = '' and mid is not null then n_skip := n_skip + 1; continue; end if;
    if exists (select 1 from public.shopping_list_items i
                where i.list_id = lid and i.status = 'OPEN' and public.name_key(i.name) = public.name_key(nm)
                  and i.quantity is not distinct from qty and i.unit is not distinct from un and i.note is not distinct from nt)
       or exists (select 1 from public.addition_requests q
                where q.list_id = lid and q.status = 'PENDING' and public.name_key(q.name) = public.name_key(nm)
                  and q.quantity is not distinct from qty and q.unit is not distinct from un and q.note is not distinct from nt) then
      n_skip := n_skip + 1;
      continue;
    end if;
    res := public.add_item(lid, it->>'name', qty, un, nt, null, nullif(it->>'category_id', ''), gen_random_uuid());
    if res->>'kind' = 'REQUEST' then n_req := n_req + 1; else n_it := n_it + 1; end if;
  end loop;

  for rc in select * from jsonb_array_elements(p_recipes) loop
    if coalesce(btrim(rc->>'key'), '') = '' or coalesce(btrim(rc->>'name'), '') = '' then raise exception 'INVALID_INPUT'; end if;
    day := nullif(rc->>'day', '')::date;
    update public.recipe_plans set status = 'DISMISSED'
     where household_id = p_household_id and status = 'PENDING'
       and (recipe_key = rc->>'key' or (day is not null and planned_on = day));
    insert into public.recipe_plans (household_id, recipe_key, recipe_name, portions, list_id, created_by, planned_on)
    values (p_household_id, left(rc->>'key', 60), left(btrim(rc->>'name'), 120),
            greatest(1, least(50, coalesce((rc->>'portions')::int, 4))), lid, uid, day);
  end loop;

  return jsonb_build_object('list_id', lid, 'items', n_it, 'requests', n_req, 'skipped', n_skip, 'merged', n_mrg);
end $function$;
