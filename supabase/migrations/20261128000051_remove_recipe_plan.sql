-- =============================================================================
-- remove_recipe_plan – odstránenie naplánovaného receptu aj s vybranými surovinami v jeho nákupe.
-- Jedna akcia (atomicky): plán → DISMISSED a zo zoznamu plánu sa zmažú len vybrané ešte nekúpené položky.
-- Vráti zmazané položky, aby ich appka vedela vrátiť („Vrátiť“: set_recipe_plan_status PENDING + add_item).
-- =============================================================================
create or replace function public.remove_recipe_plan(p_plan_id uuid, p_item_ids uuid[] default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  p public.recipe_plans;
  ids uuid[] := coalesce(p_item_ids, '{}');
  removed jsonb;
begin
  perform public._require_uid();
  if coalesce(array_length(ids, 1), 0) > 80 then raise exception 'INVALID_INPUT'; end if;
  select * into p from public.recipe_plans where id = p_plan_id for update;
  if not found or not public.is_member(p.household_id) then raise exception 'NOT_FOUND'; end if;
  if p.status <> 'PENDING' then raise exception 'INVALID_INPUT'; end if;
  if coalesce(array_length(ids, 1), 0) > 0 and p.list_id is null then raise exception 'INVALID_INPUT'; end if;

  update public.recipe_plans set status = 'DISMISSED' where id = p.id;

  with gone as (
    delete from public.shopping_list_items i
     where i.id = any(ids)
       and i.list_id = p.list_id
       and i.household_id = p.household_id
       and i.status = 'OPEN'
     returning i.name, i.quantity, i.unit, i.note, i.category_id
  )
  select coalesce(jsonb_agg(to_jsonb(gone)), '[]'::jsonb) into removed from gone;

  return jsonb_build_object('removed', removed);
end $$;

revoke all on function public.remove_recipe_plan(uuid, uuid[]) from public, anon;
grant execute on function public.remove_recipe_plan(uuid, uuid[]) to authenticated;
