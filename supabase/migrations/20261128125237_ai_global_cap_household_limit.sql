-- Audit N-1 (28. 11. 2026): globálny denný strop nákladov AI pre celú appku a limit domácností na účet.
-- Limity v ai_allow, register_receipt a queue_receipt sú na domácnosť – ďalšími účtami a domácnosťami sa dali násobiť
-- (SECURITY-004). Globálny strop chráni účet Gemini pred zneužitím; po prekročení AI do konca dňa (UTC) nejde, písanie áno.

-- Súčet nákladov za deň cez všetky domácnosti potrebuje index podľa času.
create index if not exists ai_usage_created_idx on public.ai_usage (created_at);

-- Strop všetkých volaní AI za deň v USD (dnes priemerne 0,09 $, najviac 0,53 $). Zmena hodnoty = nová migrácia.
create or replace function public._ai_global_day_cap() returns numeric
language sql immutable set search_path = '' as $$ select 10.0::numeric $$;
revoke execute on function public._ai_global_day_cap() from public, anon, authenticated;

create or replace function public._ai_global_day_exceeded() returns boolean
language sql stable set search_path = '' as $$
  select coalesce(sum(cost_usd), 0) >= public._ai_global_day_cap()
    from public.ai_usage where created_at >= date_trunc('day', now());
$$;
revoke execute on function public._ai_global_day_exceeded() from public, anon, authenticated;

-- Najviac domácností, ktoré jeden účet založí (je v nich vlastník). Vstup do cudzej domácnosti cez pozvánku nie je obmedzený.
create or replace function public._max_owned_households() returns int
language sql immutable set search_path = '' as $$ select 3 $$;
revoke execute on function public._max_owned_households() from public, anon, authenticated;

create or replace function public.create_household(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public._require_uid();
  hid uuid;
begin
  if p_name is null or char_length(trim(p_name)) not between 1 and 60 then
    raise exception 'VALIDATION';
  end if;
  if (select count(*) from public.household_members where user_id = uid and role = 'OWNER') >= public._max_owned_households() then
    raise exception 'HOUSEHOLD_LIMIT';
  end if;
  insert into public.households (name, created_by) values (trim(p_name), uid) returning id into hid;
  insert into public.household_members (household_id, user_id, role) values (hid, uid, 'OWNER');
  insert into public.shopping_lists (household_id, name, created_by) values (hid, 'Nákupný zoznam', uid);
  return hid;
end $$;

create or replace function public.ai_allow(p_household_id uuid, p_fn text) returns void
language plpgsql stable security definer set search_path = '' as $$
declare
  v_hour int;
  v_day  int;
  v_max_hour int;
  v_max_day  int;
  v_share numeric;
begin
  perform public._require_uid();
  if p_household_id is null or not public.is_member(p_household_id) then
    raise exception 'NOT_FOUND';
  end if;
  case p_fn
    when 'parse-voice'    then v_max_hour := 120; v_max_day := 400;
    when 'recipe-ai'      then v_max_hour := 20;  v_max_day := 60;
    when 'voice-live'     then v_max_hour := 30;  v_max_day := 120;
    when 'read-statement' then v_max_hour := 10;  v_max_day := 30;
    else raise exception 'INVALID_INPUT';
  end case;
  select count(*) filter (where created_at > now() - interval '1 hour'),
         count(*)
    into v_hour, v_day
    from public.ai_usage
   where household_id = p_household_id and fn = p_fn
     and created_at > now() - interval '1 day';
  if v_hour >= v_max_hour or v_day >= v_max_day then
    raise exception 'AI_LIMIT';
  end if;
  -- Globálny denný strop celej appky (N-1).
  if public._ai_global_day_exceeded() then
    raise exception 'AI_GLOBAL_LIMIT';
  end if;
  v_share := public._ai_month_share();
  if (p_fn <> 'read-statement' and public._ai_voice_month_cost(p_household_id) >= public._ai_voice_month_cap() * v_share)
     or public._ai_month_cost(p_household_id) >= public._ai_month_cap() * v_share then
    raise exception 'AI_MONTH_LIMIT';
  end if;
end $$;

create or replace function public.register_receipt(p_household_id uuid, p_checksum text, p_ext text default 'jpg', p_source text default 'APP')
returns table(receipt_id uuid, path text, already_exists boolean)
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public._require_uid();
  pg public.receipt_pages;
  new_id uuid;
  new_path text;
begin
  if not public.is_member(p_household_id) then raise exception 'FORBIDDEN'; end if;
  if p_checksum is null or p_checksum !~ '^[0-9a-f]{64}$' then raise exception 'VALIDATION'; end if;
  if p_ext not in ('jpg', 'png', 'webp', 'heic', 'pdf') or p_source not in ('APP', 'LOVABLE') then
    raise exception 'VALIDATION';
  end if;

  select * into pg from public.receipt_pages
   where household_id = p_household_id and image_checksum = p_checksum;
  if found then
    return query select pg.receipt_id, pg.image_path, true;
    return;
  end if;

  if (select count(*) from public.receipts
       where household_id = p_household_id and created_at > now() - interval '1 day') >= 40
     or public._ai_month_cost(p_household_id) >= public._ai_month_cap()
     or public._ai_global_day_exceeded() then
    raise exception 'RECEIPT_LIMIT';
  end if;

  new_id := gen_random_uuid();
  new_path := p_household_id::text || '/' || new_id::text || '.' || p_ext;
  insert into public.receipts (id, household_id, uploaded_by, image_path, image_checksum, source)
  values (new_id, p_household_id, uid, new_path, p_checksum, p_source);
  insert into public.receipt_pages (receipt_id, household_id, position, image_path, image_checksum)
  values (new_id, p_household_id, 1, new_path, p_checksum);
  return query select new_id, new_path, false;
end $$;

create or replace function public.queue_receipt(p_receipt_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.receipts;
begin
  perform public._require_uid();
  select * into r from public.receipts where id = p_receipt_id for update;
  if not found or not public.is_member(r.household_id) then raise exception 'NOT_FOUND'; end if;
  -- Každé čítanie je volanie AI: strop ako pri nahratí bločku (register_receipt) + globálny denný strop (N-1).
  if (select count(*) from public.ai_usage
       where household_id = r.household_id and fn = 'extract-receipt' and created_at > now() - interval '1 day') >= 80
     or public._ai_month_cost(r.household_id) >= public._ai_month_cap()
     or public._ai_global_day_exceeded() then
    raise exception 'RECEIPT_LIMIT';
  end if;
  update public.receipts
     set status = 'PROCESSING', review_reason = null, error_text = null,
         queued_at = now(), read_started_at = null, read_attempts = 0
   where id = p_receipt_id;
  perform public._dispatch_receipt(p_receipt_id);
end $$;
