-- Audit N-3 (28. 11. 2026): hlásenie chýb z appky (pád obrazovky, nezachytená chyba JS) bez novej externej služby.
-- Ukladá sa len to, čo treba na opravu: druh, text chyby, stopa, obrazovka (id nahradené :id), verzia appky, prehliadač.
-- Čítať ich dá len majiteľ v Supabase (Table editor → client_errors); appka ani iní používatelia nie (RLS bez politík).
create table if not exists public.client_errors (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  user_id uuid,
  kind text not null check (kind in ('render', 'error', 'promise')),
  message text not null check (char_length(message) <= 500),
  stack text check (char_length(stack) <= 4000),
  route text check (char_length(route) <= 200),
  build text check (char_length(build) <= 40),
  agent text check (char_length(agent) <= 200)
);
alter table public.client_errors enable row level security;
revoke all on public.client_errors from public, anon, authenticated;
create index if not exists client_errors_user_time on public.client_errors (user_id, created_at desc);
create index if not exists client_errors_time on public.client_errors (created_at desc);

-- Zápis len cez funkciu: len prihlásený, najviac 30 záznamov za hodinu na používateľa (ochrana pred zahltením).
create or replace function public.log_client_error(p_kind text, p_message text, p_stack text, p_route text, p_build text, p_agent text)
returns void
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_kind not in ('render', 'error', 'promise') then return; end if;
  if (select count(*) from public.client_errors where user_id = uid and created_at > now() - interval '1 hour') >= 30 then return; end if;
  insert into public.client_errors (user_id, kind, message, stack, route, build, agent)
  values (uid, p_kind, left(coalesce(p_message, ''), 500), left(p_stack, 4000), left(p_route, 200), left(p_build, 40), left(p_agent, 200));
end $$;
revoke execute on function public.log_client_error(text, text, text, text, text, text) from public, anon;
grant execute on function public.log_client_error(text, text, text, text, text, text) to authenticated;
