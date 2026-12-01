#!/bin/bash
# Skúška migrácií NANEČISTO – bez zápisu do testovacej či ostrej DB (audit 1. 12. 2026).
# V čistom PostgreSQL (16+, v cloudovom prostredí Claude je /usr/lib/postgresql/16) zostaví náhrady za časti Supabase
# (auth, storage, cron, net, vault, roly a ich predvolené oprávnenia), prehrá migrácie a spustí core_test.sql.
#
#   supabase/tests/skuska_migracii.sh            všetky migrácie, potom core_test (hľadaj fails=0)
#   supabase/tests/skuska_migracii.sh 20261021000024
#                                                len migrácie STARŠIE ako dané číslo (= stav ostrej DB), bez testu
# Premenné: PGDIR (priečinok dát, predvolene $TMPDIR/bh-skuska), SKIP (súbory, ktoré sa vynechajú, predvolene
# rozpracovaná 20261113000042_auto_size – nie je v žiadnej DB, pozri DEVOPS-009).
# Porovnanie so skutočnou DB: supabase/tests/odtlacok.sql spustiť tu aj v Supabase (execute_sql) a porovnať riadky.
set -euo pipefail
cd "$(dirname "$0")/../migrations"
BIN=${PGBIN:-/usr/lib/postgresql/16/bin}
DIR=${PGDIR:-${TMPDIR:-/tmp}/bh-skuska}
PORT=${PGPORT:-54329}
SKIP=${SKIP:-20261113000042_auto_size.sql}
URL="postgresql://postgres@127.0.0.1:$PORT"
as_pg() { if [ "$(id -u)" = 0 ]; then su postgres -c "$*"; else bash -c "$*"; fi; }

if ! psql "$URL/postgres" -Atc 'select 1' >/dev/null 2>&1; then
  mkdir -p "$DIR"; [ "$(id -u)" = 0 ] && chown postgres "$DIR"
  [ -f "$DIR/data/PG_VERSION" ] || as_pg "$BIN/initdb -D '$DIR/data' -U postgres --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null"
  as_pg "$BIN/pg_ctl -D '$DIR/data' -o \"-p $PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=''\" -l '$DIR/log.txt' start >/dev/null"
  sleep 2
fi
psql "$URL/postgres" -q -c "drop database if exists skuska" -c "create database skuska"

psql "$URL/skuska" -q -v ON_ERROR_STOP=1 <<'SQL' 2>&1 | grep -v -e wal_level -e 'HINT:' || true
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create role authenticator noinherit login; grant anon, authenticated, service_role to authenticator;
  end if;
end $$;
create schema extensions; create extension pgcrypto with schema extensions; create extension "uuid-ossp" with schema extensions;
create schema auth;
create table auth.users (id uuid primary key default gen_random_uuid(), email text, aud text, role text,
  raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{}', created_at timestamptz default now(), updated_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $f$ select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''),
  (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $f$;
create function auth.role() returns text language sql stable as $f$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role') $f$;
grant usage on schema auth to anon, authenticated, service_role;
create schema storage;
create table storage.buckets (id text primary key, name text not null, owner uuid, public boolean default false, file_size_limit bigint,
  allowed_mime_types text[], created_at timestamptz default now(), updated_at timestamptz default now());
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets(id), name text, owner uuid,
  created_at timestamptz default now(), updated_at timestamptz default now(), metadata jsonb);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language plpgsql as $f$ declare p text[]; begin p := string_to_array(name, '/'); return p[1 : array_length(p, 1) - 1]; end $f$;
grant usage on schema storage to anon, authenticated, service_role;
create schema cron; create table cron.job (jobid bigserial primary key, schedule text, command text, jobname text unique, active boolean default true);
create function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as $f$ insert into cron.job (jobname, schedule, command)
  values (job_name, schedule, command) on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid $f$;
create function cron.unschedule(job_name text) returns boolean language sql as $f$ delete from cron.job where jobname = job_name returning true $f$;
create schema net; create table net.http_request_queue (id bigserial primary key, url text, body jsonb, headers jsonb, at timestamptz default now());
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds integer default 5000)
  returns bigint language sql as $f$ insert into net.http_request_queue (url, body, headers) values (url, body, headers) returning id $f$;
create schema vault;
create table vault.secrets (id uuid primary key default gen_random_uuid(), name text unique, description text default '', secret text not null, created_at timestamptz default now());
create view vault.decrypted_secrets as select id, name, description, secret, secret as decrypted_secret, created_at from vault.secrets;
create function vault.create_secret(new_secret text, new_name text default null, new_description text default '') returns uuid language sql as $f$
  insert into vault.secrets (secret, name, description) values (new_secret, new_name, new_description) returning id $f$;
insert into vault.secrets (name, secret) values ('project_url', 'https://skuska.invalid'), ('vapid_public', 'x'), ('vapid_private_jwk', '{}');
create publication supabase_realtime;
-- predvolené oprávnenia ako v Supabase (objekty vytvorené v public dostanú prístup pre anon, authenticated, service_role)
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
SQL

UNTIL=${1:-99999999999999}
for f in *.sql; do
  [ "${f%%_*}" \< "$UNTIL" ] || continue
  case " $SKIP " in *" $f "*) echo "vynechané $f"; continue;; esac
  # pg_cron a pg_net nie sú v čistom PostgreSQL – nahrádzajú ich schémy cron a net vyššie
  if ! sed -E 's/^create extension if not exists (pg_cron|pg_net)[^;]*;/-- (rozšírenie nahradené)/I' "$f" \
      | psql "$URL/skuska" -X -q -v ON_ERROR_STOP=1 -1 -f - >/dev/null 2>"$DIR/chyba.txt"; then
    echo "CHYBA v $f:"; grep -v NOTICE "$DIR/chyba.txt" | head -8; exit 1
  fi
  echo "ok $f"
done
[ -n "${1:-}" ] && exit 0
psql "$URL/skuska" -X -q -f ../tests/core_test.sql 2>&1 | grep -oE 'TEST_REPORT fails=[0-9]+|FAIL: .*' || true
