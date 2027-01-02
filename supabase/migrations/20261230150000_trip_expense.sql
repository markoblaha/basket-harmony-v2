-- Suma nákupu bez bločku („Zadať sumu“ na Domove).
--
-- Nákup bez bločku dnes vo Výdavkoch chýba. Suma zadaná rukou sa uloží ako doklad s pôvodom MANUAL, na ktorý ukazuje
-- nákup (shopping_lists.receipt_id) – počíta sa do Výdavkov ako ručný výdavok a v appke je označená ako zadaná ručne.
-- receipts.list_id ostáva prázdne: podľa neho sa hľadá skutočný bloček (presnosť odhadu, odpovede o balení).
--
-- Keď sa bloček neskôr nájde, nahradí ručnú sumu a nič sa nezapočíta dvakrát:
--  * nákup s ručnou sumou sa pri párovaní bločkov správa ako nákup bez bločku (_trip_wants_receipt),
--  * po priradení skutočného bločku dostane ručný doklad stav FAILED a duplicate_of = bloček – do súčtov už nepatrí
--    a appka ho neukazuje. Nič sa nemaže.
-- Zmazanie dokladu vráti nákup medzi nákupy bez bločku (predtým ostal označený ako „má bloček“, hoci ho nemal).

-- Nákup, ku ktorému ešte patrí bloček: nemá žiadny doklad alebo má len sumu zadanú rukou.
create or replace function public._trip_wants_receipt(p_receipt_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select p_receipt_id is null
      or exists (select 1 from public.receipts r where r.id = p_receipt_id and r.origin = 'MANUAL')
$$;

-- Zadanie (alebo oprava) sumy ukončeného nákupu bez bločku.
create or replace function public.add_trip_expense(p_list_id uuid, p_amount numeric, p_store text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid    uuid := public._require_uid();
  lst    public.shopping_lists;
  v_name text;
  new_id uuid := gen_random_uuid();
begin
  select * into lst from public.shopping_lists where id = p_list_id for update;
  if not found or not public.can_access_list(p_list_id) then raise exception 'NOT_FOUND'; end if;
  if lst.completed_at is null or p_amount is null or p_amount <= 0 or p_amount >= 100000
     or not public._trip_wants_receipt(lst.receipt_id) then
    raise exception 'VALIDATION';
  end if;
  if lst.receipt_id is not null then
    update public.receipts set total = round(p_amount, 2) where id = lst.receipt_id;
    return lst.receipt_id;
  end if;
  v_name := left(coalesce(nullif(trim(p_store), ''), lst.name), 120);
  insert into public.receipts (id, household_id, uploaded_by, status, store_name, store_key, purchased_on, total,
                               items_sum, image_path, image_checksum, source, origin, category_id)
  values (new_id, lst.household_id, uid, 'OK', v_name, public.name_key(v_name),
          (lst.completed_at at time zone 'Europe/Bratislava')::date, round(p_amount, 2), 0, 'manual',
          encode(sha256(convert_to(new_id::text, 'UTF8')), 'hex'), 'APP', 'MANUAL', 'other');
  update public.shopping_lists set receipt_id = new_id, receipt_state = 'ATTACHED' where id = lst.id;
  return new_id;
end $$;

-- Doklad nákupu sa zmenil: skutočný bloček vyradí ručnú sumu; bez dokladu nákup znova čaká na bloček.
create or replace function public._trip_receipt_changed()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.receipt_id is null and new.receipt_state = 'ATTACHED' then new.receipt_state := 'LATER'; end if;
  if old.receipt_id is not null and new.receipt_id is not null then
    update public.receipts set status = 'FAILED', duplicate_of = new.receipt_id
     where id = old.receipt_id and origin = 'MANUAL';
  end if;
  return new;
end $$;
drop trigger if exists trip_receipt_changed on public.shopping_lists;
create trigger trip_receipt_changed before update of receipt_id on public.shopping_lists
  for each row when (old.receipt_id is distinct from new.receipt_id) execute function public._trip_receipt_changed();

-- ---------------------------------------------------------------- párovanie: ručná suma neprekáža bločku
create or replace function public._auto_match_receipt(p_receipt_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  r      public.receipts;
  best   uuid;
  best_s numeric := 0;
  cand   record;
  sc     numeric;
begin
  select * into r from public.receipts where id = p_receipt_id;
  if r.id is null or r.list_id is not null or r.status not in ('OK', 'NEEDS_REVIEW') then return null; end if;
  for cand in
    select l.id, l.receipt_state
      from public.shopping_lists l
     where l.household_id = r.household_id
       and l.completed_at is not null
       and public._trip_wants_receipt(l.receipt_id)
       and (l.receipt_state <> 'ATTACHED' or l.receipt_id is not null)
       and l.completed_at::date between coalesce(r.purchased_on, r.created_at::date) - 2
                                    and coalesce(r.purchased_on, r.created_at::date) + 2
  loop
    sc := public._receipt_list_score(r.id, cand.id) + case when cand.receipt_state = 'LATER' then 0.05 else 0 end;
    if sc > best_s then best_s := sc; best := cand.id; end if;
  end loop;
  -- Prah: musí sedieť aspoň časť položiek alebo obchod + deň.
  if best is null or best_s < 0.45 then return null; end if;
  update public.receipts set list_id = best, match_score = least(best_s, 1) where id = r.id;
  update public.shopping_lists set receipt_id = r.id, receipt_state = 'ATTACHED' where id = best;
  return best;
end $$;

create or replace function public.receipt_match_candidates(p_receipt_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  r   public.receipts;
  day date;
  res jsonb := '[]'::jsonb;
  l   record;
  st  boolean;
  hit jsonb; miss jsonb; extra jsonb;
begin
  perform public._require_uid();
  select * into r from public.receipts where id = p_receipt_id;
  if not found or not public.is_member(r.household_id) then raise exception 'NOT_FOUND'; end if;
  day := coalesce(r.purchased_on, r.created_at::date);

  for l in
    select x.id, x.name, x.completed_at, x.receipt_state
      from public.shopping_lists x
     where x.household_id = r.household_id
       and x.completed_at is not null
       and (public._trip_wants_receipt(x.receipt_id) or x.id = r.list_id)
       and public.can_access_list(x.id)
       and x.completed_at::date between day - 7 and day + 7
  loop
    st := r.store_key is not null and char_length(r.store_key) >= 3 and (
            position(public.name_key(l.name) in r.store_key) > 0 or position(r.store_key in public.name_key(l.name)) > 0
            or split_part(r.store_key, ' ', 1) = split_part(public.name_key(l.name), ' ', 1));
    with li as (
      select i.name, public._match_words(public.name_key(i.name)) as words
        from public.shopping_list_items i where i.list_id = l.id and i.status = 'PURCHASED'
    ), rw as (
      select ri.raw_name, ri.line_total, public._match_words(ri.name_key) as words
        from public.receipt_items ri where ri.receipt_id = r.id
    )
    select coalesce((select jsonb_agg(li.name order by li.name) from li where exists (select 1 from rw where rw.words && li.words)), '[]'),
           coalesce((select jsonb_agg(li.name order by li.name) from li where not exists (select 1 from rw where rw.words && li.words)), '[]'),
           coalesce((select jsonb_agg(jsonb_build_object('name', rw.raw_name, 'line_total', rw.line_total) order by rw.raw_name)
                       from rw where not exists (select 1 from li where li.words && rw.words)), '[]')
      into hit, miss, extra;
    res := res || jsonb_build_object(
      'list_id', l.id, 'name', l.name, 'completed_at', l.completed_at, 'receipt_state', l.receipt_state,
      'attached', l.id = r.list_id,
      'score', public._receipt_list_score(r.id, l.id), 'store_match', st,
      'days', abs(l.completed_at::date - day),
      'hit', hit, 'missing', miss, 'extra', extra);
  end loop;
  return coalesce((select jsonb_agg(e order by (e->>'score')::numeric desc) from jsonb_array_elements(res) e), '[]'::jsonb);
end $$;

create or replace function public.receipt_match_suggestions(p_household_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  r    record;
  l    record;
  best uuid; best_s numeric; sc numeric;
  res  jsonb := '[]'::jsonb;
begin
  perform public._require_uid();
  if not public.is_member(p_household_id) then raise exception 'NOT_FOUND'; end if;
  for r in
    select x.id, coalesce(x.purchased_on, x.created_at::date) as day
      from public.receipts x
     where x.household_id = p_household_id and x.list_id is null and x.match_score is null
       and x.origin = 'RECEIPT' and x.status in ('OK', 'NEEDS_REVIEW')
       and x.created_at > now() - interval '60 days'
  loop
    best := null; best_s := 0;
    for l in
      select x.id from public.shopping_lists x
       where x.household_id = p_household_id and x.completed_at is not null and public._trip_wants_receipt(x.receipt_id)
         and public.can_access_list(x.id)
         and x.completed_at::date between r.day - 7 and r.day + 7
    loop
      sc := public._receipt_list_score(r.id, l.id);
      if sc > best_s then best_s := sc; best := l.id; end if;
    end loop;
    if best is not null and best_s >= 0.25 then
      res := res || jsonb_build_object('receipt_id', r.id, 'list_id', best, 'score', best_s);
    end if;
  end loop;
  return res;
end $$;

revoke all on function public._trip_wants_receipt(uuid) from public, anon, authenticated;
revoke all on function public._trip_receipt_changed() from public, anon, authenticated;
revoke all on function public.add_trip_expense(uuid, numeric, text) from public, anon;
grant execute on function public.add_trip_expense(uuid, numeric, text) to authenticated;
