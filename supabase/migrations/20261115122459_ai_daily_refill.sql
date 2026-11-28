-- Obnovené 28. 11. 2026 (audit DEVOPS-005) z histórie migrácií testovacej DB (verzia 20261115122459) – v testovacej DB
-- nasadené 15. 11., v repozitári chýbalo. Znenie bez zmeny.
-- Rozpočet AI domácnosti sa dopĺňa každý deň (súbor 20261115000044_ai_daily_refill.sql).
create or replace function public._ai_month_share() returns numeric
language sql stable set search_path = '' as $$
  select least(1, (extract(day from now()) + 4)
                  / extract(day from date_trunc('month', now()) + interval '1 month' - interval '1 day'))::numeric
$$;
revoke execute on function public._ai_month_share() from public, anon, authenticated;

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
    when 'parse-voice' then v_max_hour := 120; v_max_day := 400;
    when 'recipe-ai'   then v_max_hour := 20;  v_max_day := 60;
    when 'voice-live'  then v_max_hour := 30;  v_max_day := 120;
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
  v_share := public._ai_month_share();
  if public._ai_voice_month_cost(p_household_id) >= public._ai_voice_month_cap() * v_share
     or public._ai_month_cost(p_household_id) >= public._ai_month_cap() * v_share then
    raise exception 'AI_MONTH_LIMIT';
  end if;
end $$;
