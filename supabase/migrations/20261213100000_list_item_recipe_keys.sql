-- Suroviny receptov v zozname: presné prepojenie položky s receptami a ochrana ručne zmeneného množstva.
--
-- Doteraz appka spoznala, pre ktoré recepty je položka, len podľa textu poznámky („… · na Guláš“): hľadala v nej
-- názov receptu. To zlyhá, keď je názov jedného receptu časťou iného („Palacinky“ v „Palacinky s džemom“),
-- keď si človek poznámku prepíše, alebo pri inom jazyku appky. Navyše zlúčenie s ďalším receptom prepísalo
-- množstvo, ktoré si človek ručne zmenil (580 ml → 1 l), a keď dvaja členovia pridali recepty naraz, druhý
-- mohol prepísať výsledok prvého.
--
-- 1. shopping_list_items.recipe_keys – kľúče receptov (recipe_plans.recipe_key), pre ktoré položka je.
--    null = položka nie je z receptu alebo je zo staršej verzie (appka vtedy použije poznámku ako doteraz).
-- 2. shopping_list_items.qty_manual – človek zmenil množstvo položky z receptu ručne. Recepty potom menia len
--    poznámku („potrebné 780 ml“), nie množstvo; rozdiel je v zozname vidieť. Nastavuje ho spúšťač pri každej
--    úprave množstva/jednotky okrem prepočtu cez plan_recipes.
-- 3. plan_recipes: nová položka si uloží kľúče receptov (`recipes`), zlúčenie ich nahradí (`merge_keys`).
--    Appka pri zlúčení pošle aj kľúče, ktoré videla (`merge_expect`); keď medzitým položku zmenil niekto iný,
--    funkcia zlyhá kódom STALE_LIST a nezmení nič (appka povie „zoznam sa medzitým zmenil, skús znova“).
--    Staršia appka bez týchto polí funguje ako doteraz.
-- Nič sa nemaže. Klient tieto stĺpce priamo meniť nemôže (update je povolený len pre vybrané stĺpce).

alter table public.shopping_list_items
  add column if not exists recipe_keys text[],
  add column if not exists qty_manual boolean not null default false;

comment on column public.shopping_list_items.recipe_keys is
  'Kľúče receptov (recipe_plans.recipe_key), pre ktoré je položka; null = nie z receptu alebo staršia položka.';
comment on column public.shopping_list_items.qty_manual is
  'Množstvo položky z receptu zmenil človek ručne – recepty ho neprepíšu, menia len poznámku.';

-- Ručná zmena množstva položky z receptu (okrem prepočtu v plan_recipes, ktorý nastaví bh.recipe_merge).
create or replace function public._item_qty_manual()
 returns trigger
 language plpgsql
 set search_path to ''
as $function$
begin
  if (new.quantity is distinct from old.quantity or new.unit is distinct from old.unit)
     and old.status = 'OPEN' and new.status = 'OPEN'
     and coalesce(array_length(new.recipe_keys, 1), 0) > 0
     and coalesce(current_setting('bh.recipe_merge', true), '') <> '1' then
    new.qty_manual := true;
  end if;
  return new;
end $function$;

drop trigger if exists shopping_list_items_qty_manual on public.shopping_list_items;
create trigger shopping_list_items_qty_manual
  before update of quantity, unit on public.shopping_list_items
  for each row execute function public._item_qty_manual();

-- Doplnenie kľúčov k nekúpeným položkám receptov, ktoré už v zoznamoch sú: poznámka končí „na <recept>“
-- alebo ho uvádza v zozname „na A, B“ (presná zhoda celého názvu, nie jeho časti).
update public.shopping_list_items i
   set recipe_keys = k.keys
  from (
    select x.id, array_agg(distinct p.recipe_key order by p.recipe_key) as keys
      from public.shopping_list_items x
      join public.recipe_plans p on p.list_id = x.list_id and p.status = 'PENDING'
     where x.status = 'OPEN' and x.recipe_keys is null and x.note is not null
       and exists (
         select 1 from unnest(array['na ', 'for ', ', ']) pre
          where right(x.note, length(pre || p.recipe_name)) = pre || p.recipe_name
             or strpos(x.note, pre || p.recipe_name || ', ') > 0)
     group by x.id
  ) k
 where i.id = k.id;

-- Kľúče receptov z JSON poľa: orezané, bez prázdnych a duplicít, zoradené (na porovnanie), najviac 20 po 60 znakov.
-- Nie pole alebo prázdne pole = null.
create or replace function public._recipe_keys(p jsonb)
 returns text[]
 language sql
 immutable
 set search_path to ''
as $function$
  select case when jsonb_typeof(p) = 'array' then
    (select array_agg(k order by k) from (
       select distinct left(btrim(e), 60) as k from jsonb_array_elements_text(p) with ordinality as a(e, n)
        where btrim(e) <> '' and n <= 20) z)
  end
$function$;

revoke all on function public._recipe_keys(jsonb) from public, anon, authenticated;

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
        keys := case when it ? 'merge_keys' then public._recipe_keys(it->'merge_keys') else cur.recipe_keys end;
        update public.shopping_list_items
           set quantity = case when cur.qty_manual then cur.quantity else nullif(it->>'merge_quantity', '')::numeric end,
               unit = case when cur.qty_manual then cur.unit else nullif(btrim(coalesce(it->>'merge_unit', '')), '') end,
               note = nullif(btrim(left(coalesce(it->>'merge_note', ''), 200)), ''),
               recipe_keys = keys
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
      if keys is not null then
        update public.shopping_list_items set recipe_keys = keys where id = (res->>'id')::uuid and recipe_keys is null;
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
    insert into public.recipe_plans (household_id, recipe_key, recipe_name, portions, list_id, created_by, planned_on)
    values (p_household_id, left(rc->>'key', 60), left(btrim(rc->>'name'), 120),
            greatest(1, least(50, coalesce((rc->>'portions')::int, 4))), lid, uid, day);
  end loop;

  return jsonb_build_object('list_id', lid, 'items', n_it, 'requests', n_req, 'skipped', n_skip, 'merged', n_mrg);
end $function$;

revoke all on function public._item_qty_manual() from public, anon, authenticated;
