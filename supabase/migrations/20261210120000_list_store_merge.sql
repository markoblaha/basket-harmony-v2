-- =============================================================================
-- Nákupy – karty podľa variantu A (pokyn majiteľa 10. 12. 2026):
--  1. store_key – obchod zoznamu ako samostatný údaj (kľúč appky: lidl, billa, kaufland…).
--     Doteraz bol obchod len súčasťou názvu („Lidl · sobota“), takže zoznam s vlastným
--     názvom („Víkend“) alebo z receptu („Domáca pizza“) obchod nemal. Null = neuvedený;
--     appka ho pri starších zoznamoch rozpozná z názvu.
--  2. finish_shopping – pokračujúci zoznam si nechá aj obchod.
--  3. merge_lists – spojenie zoznamov do jedného (napr. dva zoznamy do Lidla na dnes):
--     otvorené položky a naplánované recepty prejdú do cieľa, zdroje sa archivujú.
--     Položky sa nezlučujú do jedného riadku – každá si nechá, kto ju pridal.
--     Vráti presný záznam presunov, aby sa dalo spojenie vrátiť (unmerge_lists).
--  4. unmerge_lists – Vrátiť: položky a recepty späť do pôvodných zoznamov.
-- =============================================================================

-- ---------------------------------------------------------------- 1. obchod zoznamu
alter table public.shopping_lists add column if not exists store_key text
  check (store_key is null or store_key ~ '^[a-z0-9]{1,20}$');
grant insert (household_id, name, is_private, planned_for, planned_time, note, store_key) on public.shopping_lists to authenticated;
grant update (name, is_archived, is_private, planned_for, planned_time, note, store_key) on public.shopping_lists to authenticated;

-- ---------------------------------------------------------------- 2. koniec nákupu (migrácia 32 + obchod)
create or replace function public.finish_shopping(p_session_id uuid, p_unbought text default 'KEEP')
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public._require_uid();
  s   public.shopping_sessions;
  lst public.shopping_lists;
  new_id uuid;
begin
  if p_unbought not in ('MOVE', 'KEEP') then raise exception 'INVALID_INPUT'; end if;
  select * into s from public.shopping_sessions where id = p_session_id for update;
  if not found or not public.can_access_list(s.list_id) then raise exception 'NOT_FOUND'; end if;
  select * into lst from public.shopping_lists where id = s.list_id for update;

  if p_unbought = 'MOVE'
     and exists (select 1 from public.shopping_list_items i
                  where i.list_id = lst.id
                    and (i.status = 'OPEN' or (i.status = 'UNAVAILABLE' and i.purchased_at >= s.started_at))) then
    insert into public.shopping_lists (household_id, name, created_by, is_private, planned_for, planned_time, note, store_key)
    values (lst.household_id, lst.name, uid, lst.is_private, greatest(lst.planned_for, current_date + 1), lst.planned_time, lst.note, lst.store_key)
    returning id into new_id;
    update public.shopping_list_items set list_id = new_id
     where list_id = lst.id and status = 'OPEN';
    insert into public.shopping_list_items (household_id, list_id, name, quantity, unit, note, category_id, added_by)
    select i.household_id, new_id, i.name, i.quantity, i.unit, i.note, i.category_id, i.added_by
      from public.shopping_list_items i
     where i.list_id = lst.id and i.status = 'UNAVAILABLE' and i.purchased_at >= s.started_at;
  end if;

  perform public.end_shopping(p_session_id);
  return new_id;
end $$;
revoke all on function public.finish_shopping(uuid, text) from public, anon;
grant execute on function public.finish_shopping(uuid, text) to authenticated;

-- ---------------------------------------------------------------- 3. spojenie zoznamov
-- p_target: zoznam, ktorý ostane; p_sources: zoznamy, ktoré sa doň spoja (1–10).
-- Pravidlá: všetky v tej istej domácnosti, prístupné volajúcemu, nearchivované a nedokončené,
-- rovnaké súkromie (súkromné položky sa nesmú dostať do spoločného zoznamu) a žiadny sa práve
-- nenakupuje (LIST_IN_SHOPPING). Kúpené položky ostanú v zdrojovom zozname (história).
-- Vráti {sources:[…], items:[{id, from}], plans:[{id, from}]} pre unmerge_lists.
create or replace function public.merge_lists(p_target uuid, p_sources uuid[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid   uuid := public._require_uid();
  dst   public.shopping_lists;
  src   public.shopping_lists;
  sid   uuid;
  moved jsonb := '[]'::jsonb;
  plans jsonb := '[]'::jsonb;
begin
  if p_target is null or p_sources is null
     or coalesce(array_length(p_sources, 1), 0) not between 1 and 10
     or p_target = any (p_sources)
     or (select count(distinct x) from unnest(p_sources) x) <> array_length(p_sources, 1) then
    raise exception 'INVALID_INPUT';
  end if;

  select * into dst from public.shopping_lists where id = p_target for update;
  if not found or not public.can_access_list(dst.id) or dst.is_archived or dst.completed_at is not null then
    raise exception 'NOT_FOUND';
  end if;
  if (public._lock_active_session(dst.id)).id is not null then raise exception 'LIST_IN_SHOPPING'; end if;

  foreach sid in array p_sources loop
    select * into src from public.shopping_lists where id = sid for update;
    if not found or not public.can_access_list(src.id) or src.household_id <> dst.household_id
       or src.is_archived or src.completed_at is not null then
      raise exception 'NOT_FOUND';
    end if;
    if src.is_private <> dst.is_private then raise exception 'INVALID_INPUT'; end if;
    if (public._lock_active_session(src.id)).id is not null then raise exception 'LIST_IN_SHOPPING'; end if;

    select moved || coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'from', src.id)), '[]'::jsonb) into moved
      from public.shopping_list_items i where i.list_id = src.id and i.status = 'OPEN';
    update public.shopping_list_items set list_id = dst.id where list_id = src.id and status = 'OPEN';

    select plans || coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'from', src.id)), '[]'::jsonb) into plans
      from public.recipe_plans p where p.list_id = src.id and p.status = 'PENDING';
    update public.recipe_plans set list_id = dst.id where list_id = src.id and status = 'PENDING';

    update public.shopping_lists set is_archived = true where id = src.id;
  end loop;

  -- obchod cieľa: keď ho cieľ nemá, prevezme ho od prvého zdroja, ktorý ho má
  if dst.store_key is null then
    update public.shopping_lists l set store_key = s.store_key
      from (select store_key from public.shopping_lists where id = any (p_sources) and store_key is not null limit 1) s
     where l.id = dst.id;
  end if;

  return jsonb_build_object('sources', to_jsonb(p_sources), 'items', moved, 'plans', plans);
end $$;
revoke all on function public.merge_lists(uuid, uuid[]) from public, anon;
grant execute on function public.merge_lists(uuid, uuid[]) to authenticated;

-- ---------------------------------------------------------------- 4. vrátenie spojenia
-- p_undo = výsledok merge_lists. Zdroje sa obnovia, položky a recepty, ktoré sú ešte v cieli
-- (a položky stále nekúpené), sa vrátia tam, odkiaľ prišli. Čo sa medzitým kúpilo, ostane v cieli.
create or replace function public.unmerge_lists(p_target uuid, p_undo jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid  uuid := public._require_uid();
  dst  public.shopping_lists;
  srcs uuid[];
  sid  uuid;
begin
  if p_target is null or jsonb_typeof(p_undo) <> 'object' or jsonb_typeof(p_undo->'sources') <> 'array' then
    raise exception 'INVALID_INPUT';
  end if;
  select * into dst from public.shopping_lists where id = p_target for update;
  if not found or not public.can_access_list(dst.id) then raise exception 'NOT_FOUND'; end if;

  select coalesce(array_agg(x::uuid), '{}') into srcs from jsonb_array_elements_text(p_undo->'sources') x;
  if coalesce(array_length(srcs, 1), 0) not between 1 and 10 then raise exception 'INVALID_INPUT'; end if;
  foreach sid in array srcs loop
    if not exists (select 1 from public.shopping_lists l
                    where l.id = sid and l.household_id = dst.household_id and public.can_access_list(l.id)) then
      raise exception 'NOT_FOUND';
    end if;
  end loop;

  update public.shopping_lists set is_archived = false where id = any (srcs);

  update public.shopping_list_items i set list_id = (m->>'from')::uuid
    from jsonb_array_elements(coalesce(p_undo->'items', '[]'::jsonb)) m
   where i.id = (m->>'id')::uuid and i.list_id = dst.id and i.status = 'OPEN'
     and (m->>'from')::uuid = any (srcs);

  update public.recipe_plans p set list_id = (m->>'from')::uuid
    from jsonb_array_elements(coalesce(p_undo->'plans', '[]'::jsonb)) m
   where p.id = (m->>'id')::uuid and p.list_id = dst.id
     and (m->>'from')::uuid = any (srcs);
end $$;
revoke all on function public.unmerge_lists(uuid, jsonb) from public, anon;
grant execute on function public.unmerge_lists(uuid, jsonb) to authenticated;
