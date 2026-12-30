-- „Mám doma“ pri surovine z receptov priamo v zozname (návrh 2, pokyn majiteľa 14. 12.).
--
-- Zoznam ukazuje surovinu z receptov raz s presným množstvom; po ťuknutí sa rozbalí a ponúkne „Mám doma“.
-- Surovina sa potom nekúpi pre žiadny svoj recept a ukáže sa v „Doma máte“ pri receptoch – presne ako keď ju človek
-- označí „mám doma“ pri pridávaní receptu (recipe_plans.home, migrácia 20261214100000).
--
-- 1. set_item_home(položka) – jedným krokom: nekúpenú surovinu z receptov (má needs) odoberie zo zoznamu a pridá ju
--    do „mám doma“ všetkých jej čakajúcich receptov v tomto zozname. Vráti odobratú položku (na „Vrátiť“).
--    Keď práve nakupuje niekto iný, odmietne (SESSION_ALREADY_ACTIVE) – nič sa nezmení.
-- 2. unset_item_home(zoznam, položka) – „Vrátiť“: surovinu vráti do zoznamu (cez plan_recipes, aj s needs) a odoberie
--    ju z „mám doma“ jej receptov.
-- Nič iné sa nemaže; odoberie sa len tá jedna položka, ktorú človek ťukol (ako potiahnutie doľava).

create or replace function public.set_item_home(p_item_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public._require_uid();
  it  public.shopping_list_items;
  s   public.shopping_sessions;
  k   text;
begin
  select * into it from public.shopping_list_items where id = p_item_id for update;
  if not found or not public.can_access_list(it.list_id) then raise exception 'NOT_FOUND'; end if;
  if it.status <> 'OPEN' or public._needs_keys(it.needs) is null then raise exception 'INVALID_INPUT'; end if;
  -- spod rúk tomu, kto práve nakupuje, sa suroviny neodoberajú
  s := public._lock_active_session(it.list_id);
  if s.id is not null and s.shopper_id <> uid then raise exception 'SESSION_ALREADY_ACTIVE'; end if;

  -- kľúč výrobku z potrieb (rovnaký ako pri „mám doma“ z receptu), inak podľa názvu
  k := coalesce(nullif(btrim(it.needs->0->>'k'), ''), public.name_key(it.name));
  update public.recipe_plans p
     set home = public._plan_home(coalesce(p.home, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('k', k, 'n', it.name)))
   where p.household_id = it.household_id and p.list_id = it.list_id and p.status = 'PENDING'
     and p.recipe_key = any(public._needs_keys(it.needs))
     and not exists (select 1 from jsonb_array_elements(coalesce(p.home, '[]'::jsonb)) h where h->>'k' = k);

  delete from public.shopping_list_items where id = it.id;
  return jsonb_build_object('name', it.name, 'quantity', it.quantity, 'unit', it.unit, 'note', it.note,
                            'category_id', it.category_id, 'recipe_keys', it.recipe_keys, 'needs', it.needs, 'k', k);
end $$;

create or replace function public.unset_item_home(p_list_id uuid, p_item jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid  uuid := public._require_uid();
  hid  uuid;
  nd   jsonb := public._item_needs(p_item->'needs');
  keys text[] := public._needs_keys(nd);
  k    text := nullif(btrim(coalesce(p_item->>'k', '')), '');
  res  jsonb;
begin
  if jsonb_typeof(coalesce(p_item, 'null')) <> 'object' or keys is null or coalesce(btrim(p_item->>'name'), '') = '' then
    raise exception 'INVALID_INPUT';
  end if;
  select household_id into hid from public.shopping_lists where id = p_list_id;
  if hid is null or not public.is_member(hid) or not public.can_access_list(p_list_id) then raise exception 'NOT_FOUND'; end if;
  k := coalesce(k, nullif(btrim(nd->0->>'k'), ''), public.name_key(p_item->>'name'));

  -- položka späť (pravidlá ako pri pridaní receptu: žiadosť, keď nakupuje niekto iný; duplicita sa nepridá)
  res := public.plan_recipes(hid, p_list_id, null,
           jsonb_build_array(jsonb_build_object('name', p_item->>'name', 'quantity', p_item->'quantity', 'unit', p_item->>'unit',
             'note', p_item->>'note', 'category_id', p_item->>'category_id', 'recipes', to_jsonb(keys), 'needs', nd)), '[]');
  update public.recipe_plans p
     set home = (select case when count(*) = 0 then null else jsonb_agg(h order by n) end
                   from jsonb_array_elements(p.home) with ordinality as a(h, n) where h->>'k' <> k)
   where p.household_id = hid and p.list_id = p_list_id and p.status = 'PENDING' and p.recipe_key = any(keys)
     and p.home is not null;
  return res;
end $$;

revoke all on function public.set_item_home(uuid) from public, anon;
grant execute on function public.set_item_home(uuid) to authenticated;
revoke all on function public.unset_item_home(uuid, jsonb) from public, anon;
grant execute on function public.unset_item_home(uuid, jsonb) to authenticated;
