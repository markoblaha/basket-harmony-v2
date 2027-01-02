-- Návrat plánu týždňa na jedno jedlo na deň (2. 1. 2027, pokyn majiteľa „Vráť to naspäť“).
--
-- Obrazovky „Týždeň“ sa z testovacej appky vrátili späť a pôvodný Plán týždňa ukazuje na deň jedno jedlo. Druhé jedlo
-- na ten istý deň by čakalo v databáze, ale nikde by ho nebolo vidieť. plan_recipes je preto opäť presne v podobe
-- z 20261214100000_recipes_in_list.sql: nové jedlo na deň nahradí to, ktoré tam čakalo.
--
-- Stĺpec recipe_plans.meal a funkcia health_data z 20261231160000_health_and_meals.sql ostávajú nepoužité
-- (nič sa nemaže). Pri zlúčení do main spustiť v ostrej DB obe migrácie v poradí: výsledok je pôvodný plán.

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
  cur   public.shopping_list_items;
  keys  text[];
  nd    jsonb;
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

  -- prepočet z receptov nie je ručná zmena množstva (spúšťač _item_qty_manual)
  perform set_config('bh.recipe_merge', '1', true);

  for it in select * from jsonb_array_elements(p_items) loop
    -- rovnako ako add_item: orezaný názov, prázdna jednotka/poznámka = null
    nm  := btrim(coalesce(it->>'name', ''));
    qty := nullif(it->>'quantity', '')::numeric;
    un  := nullif(btrim(coalesce(it->>'unit', '')), '');
    nt  := nullif(btrim(left(coalesce(it->>'note', ''), 200)), '');
    mid := nullif(it->>'merge_id', '')::uuid;
    if mid is not null and (s.id is null or s.shopper_id = uid) then
      select * into cur from public.shopping_list_items
       where id = mid and list_id = lid and status = 'OPEN' for update;
      if found then
        -- appka počítala z inej podoby riadku (medzitým ho zmenil niekto iný) → nič nemeniť
        if it ? 'merge_expect' and public._recipe_keys(it->'merge_expect') is distinct from public._recipe_keys(to_jsonb(cur.recipe_keys)) then
          raise exception 'STALE_LIST';
        end if;
        keys := case when it ? 'merge_keys' then public._recipe_keys(it->'merge_keys')
                     when it ? 'merge_needs' then public._needs_keys(public._item_needs(it->'merge_needs')) else cur.recipe_keys end;
        update public.shopping_list_items
           set quantity = case when cur.qty_manual then cur.quantity else nullif(it->>'merge_quantity', '')::numeric end,
               unit = case when cur.qty_manual then cur.unit else nullif(btrim(coalesce(it->>'merge_unit', '')), '') end,
               note = nullif(btrim(left(coalesce(it->>'merge_note', ''), 200)), ''),
               recipe_keys = keys,
               needs = case when it ? 'merge_needs' then public._item_needs(it->'merge_needs') else cur.needs end
         where id = mid;
        n_mrg := n_mrg + 1;
        continue;
      end if;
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
    if res->>'kind' = 'REQUEST' then
      n_req := n_req + 1;
    else
      n_it := n_it + 1;
      keys := public._recipe_keys(it->'recipes');
      nd := public._item_needs(it->'needs');
      if keys is not null or nd is not null then
        update public.shopping_list_items set recipe_keys = coalesce(keys, public._needs_keys(nd)), needs = nd
         where id = (res->>'id')::uuid and recipe_keys is null and needs is null;
      end if;
    end if;
  end loop;

  perform set_config('bh.recipe_merge', '', true);

  for rc in select * from jsonb_array_elements(p_recipes) loop
    if coalesce(btrim(rc->>'key'), '') = '' or coalesce(btrim(rc->>'name'), '') = '' then raise exception 'INVALID_INPUT'; end if;
    day := nullif(rc->>'day', '')::date;
    update public.recipe_plans set status = 'DISMISSED'
     where household_id = p_household_id and status = 'PENDING'
       and (recipe_key = rc->>'key' or (day is not null and planned_on = day));
    insert into public.recipe_plans (household_id, recipe_key, recipe_name, portions, list_id, created_by, planned_on, home)
    values (p_household_id, left(rc->>'key', 60), left(btrim(rc->>'name'), 120),
            greatest(1, least(50, coalesce((rc->>'portions')::int, 4))), lid, uid, day, public._plan_home(rc->'home'));
  end loop;

  return jsonb_build_object('list_id', lid, 'items', n_it, 'requests', n_req, 'skipped', n_skip, 'merged', n_mrg);
end $function$;
