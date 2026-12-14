-- Recepty v zozname: koľko presne chce každý recept (pokyn majiteľa 14. 12.).
--
-- V zozname má byť pod nadpisom receptu presne to, čo potrebuje ten recept („Maslo – 1 lyžica“ na pizzu,
-- „150 g“ na palacinky), a v aktívnom nákupe jeden riadok na výrobok so súčtom na kúpu a rozpisom po receptoch.
-- Doteraz si položka pamätala len spoločný súčet ako text („potrebné 165 g · na Pizza, Palacinky“) – po
-- receptoch sa nedal rozpísať ani spoľahlivo prepočítať, keď sa jeden recept zo zoznamu odoberie.
--
-- 1. shopping_list_items.needs – čo chce ktorý recept: pole {r: kľúč receptu, n: názov receptu, k: kľúč výrobku,
--    f: potravina, q: množstvo, u: jednotka}, jeden záznam za riadok suroviny v recepte (pizza: olej 2 lyžice do
--    cesta + olej podľa potreby na pokvapkanie = 2 záznamy). null = vlastná položka alebo staršia položka.
--    Množstvo na kúpu (quantity/unit) appka počíta z týchto záznamov; databáza ich len ukladá.
-- 2. recipe_plans.home – suroviny receptu, ktoré človek pri pridaní označil „mám doma“ (nekúpia sa): pole
--    {k: kľúč výrobku, n: názov}. Zoznam ich ukáže pod receptom, aby bolo vidieť, že sa naozaj vynechali.
-- 3. plan_recipes ukladá needs (nová položka `needs`, prepočet `merge_needs`) a home pri recepte.
-- 4. remove_list_recipe – odobratie receptu priamo zo zoznamu jedným krokom: zmaže jeho nekúpené suroviny,
--    prepočíta spoločné s inými receptami a recept bez dňa zruší (s dňom ostane naplánovaný, len bez nákupu).
--    Keď práve nakupuje niekto iný, odmietne (SESSION_ALREADY_ACTIVE) – nič sa nezmení.
-- 5. Domov/Recepty → Odstrániť z plánu volá pri recepte so zoznamom remove_list_recipe s p_dismiss = true (zruší
--    recept aj s dňom); spoločné suroviny sa prepočítajú v tom istom kroku (doteraz druhým volaním, ktoré mohlo
--    zlyhať samostatne). remove_recipe_plan ostáva pre staršiu appku a recepty bez zoznamu.
-- 6. households.pantry – „Čo mám doma“ je spoločné pre celú domácnosť (doteraz len v jednom telefóne): každý člen
--    ho vidí a môže meniť (set_pantry). null = ešte nenastavené, appka použije predvolené suroviny (soľ, olej…).
-- Nič sa nemaže (ani funkcie) okrem surovín, ktoré človek pri odobratí receptu sám potvrdí. Klient needs/home/pantry meniť priamo nemôže.

alter table public.shopping_list_items add column if not exists needs jsonb;
comment on column public.shopping_list_items.needs is
  'Čo chcú recepty: [{r, n, k, f, q, u}] (kľúč a názov receptu, kľúč výrobku, potravina, množstvo, jednotka); null = vlastná alebo staršia položka.';

alter table public.recipe_plans add column if not exists home jsonb;
comment on column public.recipe_plans.home is
  'Suroviny receptu označené pri pridaní do zoznamu „mám doma“ (nekupujú sa): [{k, n}].';

-- Záznamy needs z appky: len objekty s receptom, orezané texty, množstvo 0 – 100 000, najviac 60; inak null.
create or replace function public._item_needs(p jsonb)
 returns jsonb
 language sql
 immutable
 set search_path to ''
as $function$
  select case when jsonb_typeof(p) = 'array' then
    (select jsonb_agg(jsonb_build_object(
              'r', left(btrim(e->>'r'), 60),
              'n', left(btrim(coalesce(e->>'n', '')), 120),
              'k', left(btrim(coalesce(e->>'k', '')), 80),
              'f', nullif(left(btrim(coalesce(e->>'f', '')), 60), ''),
              'q', case when jsonb_typeof(e->'q') = 'number' then greatest(0, least(100000, (e->>'q')::numeric)) else 0 end,
              'u', left(btrim(coalesce(e->>'u', '')), 20)) order by n)
       from jsonb_array_elements(p) with ordinality as a(e, n)
      where jsonb_typeof(e) = 'object' and coalesce(btrim(e->>'r'), '') <> '' and n <= 60)
  end
$function$;

-- Kľúče receptov z needs (zoradené, bez duplicít) – recipe_keys ostáva v súlade pre staršie časti appky.
create or replace function public._needs_keys(p jsonb)
 returns text[]
 language sql
 immutable
 set search_path to ''
as $function$
  select case when jsonb_typeof(p) = 'array' then
    (select array_agg(distinct e->>'r' order by e->>'r') from jsonb_array_elements(p) e where coalesce(e->>'r', '') <> '')
  end
$function$;

-- Suroviny „mám doma“ pri recepte: {k, n}, najviac 60; inak null.
create or replace function public._plan_home(p jsonb)
 returns jsonb
 language sql
 immutable
 set search_path to ''
as $function$
  select case when jsonb_typeof(p) = 'array' then
    (select jsonb_agg(jsonb_build_object('k', left(btrim(coalesce(e->>'k', '')), 80), 'n', left(btrim(e->>'n'), 80)) order by n)
       from jsonb_array_elements(p) with ordinality as a(e, n)
      where jsonb_typeof(e) = 'object' and coalesce(btrim(e->>'n'), '') <> '' and n <= 60)
  end
$function$;

revoke all on function public._item_needs(jsonb) from public, anon, authenticated;
revoke all on function public._needs_keys(jsonb) from public, anon, authenticated;
revoke all on function public._plan_home(jsonb) from public, anon, authenticated;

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

-- Odobratie receptu priamo zo zoznamu (hlavička receptu v zozname → Odstrániť recept; p_dismiss = Odstrániť z plánu).
create or replace function public.remove_list_recipe(p_list_id uuid, p_recipe_key text, p_item_ids uuid[] default '{}', p_updates jsonb default null, p_dismiss boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public._require_uid();
  hid uuid;
  s   public.shopping_sessions;
  ids uuid[] := coalesce(p_item_ids, '{}');
  removed jsonb;
  dismissed jsonb;
  detached jsonb;
begin
  if coalesce(btrim(p_recipe_key), '') = '' or coalesce(array_length(ids, 1), 0) > 120 then raise exception 'INVALID_INPUT'; end if;
  if p_updates is not null and (jsonb_typeof(p_updates) <> 'array' or jsonb_array_length(p_updates) > 120) then raise exception 'INVALID_INPUT'; end if;
  select household_id into hid from public.shopping_lists where id = p_list_id;
  if hid is null or not public.is_member(hid) or not public.can_access_list(p_list_id) then raise exception 'NOT_FOUND'; end if;
  -- spod rúk tomu, kto práve nakupuje, sa suroviny nemažú
  s := public._lock_active_session(p_list_id);
  if s.id is not null and s.shopper_id <> uid then raise exception 'SESSION_ALREADY_ACTIVE'; end if;

  with gone as (
    delete from public.shopping_list_items i
     where i.id = any(ids) and i.list_id = p_list_id and i.status = 'OPEN'
     returning i.name, i.quantity, i.unit, i.note, i.category_id, i.recipe_keys, i.needs
  )
  select coalesce(jsonb_agg(to_jsonb(gone)), '[]'::jsonb) into removed from gone;

  if coalesce(jsonb_array_length(p_updates), 0) > 0 then
    perform public.plan_recipes(hid, p_list_id, null, p_updates, '[]');
  end if;

  -- recept bez dňa bol len „na tento nákup“ → zrušiť; s dňom ostane v pláne týždňa, len bez nákupu
  -- (Odstrániť z plánu, p_dismiss: zrušiť aj s dňom)
  with d as (
    update public.recipe_plans set status = 'DISMISSED'
     where household_id = hid and list_id = p_list_id and recipe_key = p_recipe_key and status = 'PENDING'
       and (planned_on is null or coalesce(p_dismiss, false))
    returning id, recipe_name, portions, planned_on, home
  )
  select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) into dismissed from d;
  with d as (
    update public.recipe_plans set list_id = null
     where household_id = hid and list_id = p_list_id and recipe_key = p_recipe_key and status = 'PENDING' and planned_on is not null
    returning id, recipe_name, portions, planned_on, home
  )
  select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) into detached from d;

  return jsonb_build_object('removed', removed, 'dismissed', dismissed, 'detached', detached);
end $$;

revoke all on function public.remove_list_recipe(uuid, text, uuid[], jsonb, boolean) from public, anon;
grant execute on function public.remove_list_recipe(uuid, text, uuid[], jsonb, boolean) to authenticated;

-- ------------------------------------------------------------------ Čo mám doma (spoločné pre domácnosť)
alter table public.households add column if not exists pantry text[];
comment on column public.households.pantry is
  'Čo mám doma: kľúče potravín, ktoré domácnosť bežne má (recepty ich predvolene nekúpia). null = nenastavené – appka použije predvolené. Mení sa cez set_pantry.';

-- Celý zoznam naraz (appka pošle zoznam po ťuknutí); duplikáty sa vynechajú, poradie ostane.
create or replace function public.set_pantry(p_household_id uuid, p_keys text[]) returns text[]
language plpgsql security definer set search_path = '' as $$
declare
  k text[];
begin
  perform public._require_uid();
  if not public.is_member(p_household_id) then raise exception 'FORBIDDEN'; end if;
  if p_keys is null or cardinality(p_keys) > 200 or exists (select 1 from unnest(p_keys) x where x is null or x !~ '^[a-z0-9_]{1,40}$') then
    raise exception 'VALIDATION';
  end if;
  select coalesce(array_agg(x order by o), '{}') into k
    from (select x, min(o) o from unnest(p_keys) with ordinality u(x, o) group by x) s;
  update public.households set pantry = k where id = p_household_id;
  return k;
end $$;

revoke all on function public.set_pantry(uuid, text[]) from public, anon;
grant execute on function public.set_pantry(uuid, text[]) to authenticated;
