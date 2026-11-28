-- Audit N-3 (28. 11. 2026, súhlas majiteľa s mazaním): hlásenia chýb appky sa po 30 dňoch zmažú.
-- Maže len tabuľku client_errors (technické záznamy o chybách), nikdy údaje používateľov. Raz denne o 03:17 UTC.
create or replace function public.purge_client_errors() returns void
language sql security definer set search_path = '' as $$
  delete from public.client_errors where created_at < now() - interval '30 days';
$$;
revoke execute on function public.purge_client_errors() from public, anon, authenticated;

select cron.unschedule('purge-client-errors') where exists (select 1 from cron.job where jobname = 'purge-client-errors');
select cron.schedule('purge-client-errors', '17 3 * * *', 'select public.purge_client_errors()');
