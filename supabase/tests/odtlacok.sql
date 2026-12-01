-- Odtlačok schémy (audit 1. 12. 2026): rovnaký výsledok = rovnaká DB. Spustiť v skúšobnej DB (skuska_migracii.sh),
-- v testovacej aj ostrej DB (execute_sql) a porovnať riadky. Skupina = druh objektu + prvé písmeno názvu, hash obsahu
-- bez komentárov, medzier a koncov riadkov (\r). f funkcie, x kto ich smie volať (anon/authenticated/service_role),
-- c stĺpce, k obmedzenia, i indexy, p pravidlá RLS, t spúšťače, r RLS a práva na tabuľky, cp práva na stĺpce,
-- pub realtime, cron plánovač. Pri rozdiele vypíš riadky skupiny: namiesto group by použi `select k, h ... order by k`.
with norm as (select p.oid, p.proname, pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.prokind = 'f')
select string_agg(b || '|' || n || '|' || hh, ' ' order by b) from (
select split_part(k, ':', 1) || ':' || left(split_part(k, ':', 2), 1) b, count(*) n, left(md5(string_agg(k || '=' || h, '|' order by k)), 6) hh from (
 select 'f:' || proname || '(' || args || ')' k,
        left(md5(regexp_replace(regexp_replace(replace(pg_get_functiondef(oid), chr(13), ''), '--[^\n]*', '', 'g'), '\s+', '', 'g')), 8) h from norm
 union all select 'x:' || proname || '(' || args || ')', (has_function_privilege('anon', oid, 'execute')::int)::text
        || (has_function_privilege('authenticated', oid, 'execute')::int)::text || (has_function_privilege('service_role', oid, 'execute')::int)::text from norm
 union all select 'c:' || table_name || '.' || column_name, left(md5(data_type || is_nullable || coalesce(regexp_replace(column_default, '\s+', '', 'g'), '')), 6)
        from information_schema.columns where table_schema = 'public'
 union all select 'p:' || c.relname || '/' || p.polname, left(md5(p.polcmd::text || array_to_string(array(select rolname from pg_roles r where r.oid = any(p.polroles) order by 1), ',')
        || coalesce(regexp_replace(pg_get_expr(p.polqual, p.polrelid), '\s+', '', 'g'), '') || coalesce(regexp_replace(pg_get_expr(p.polwithcheck, p.polrelid), '\s+', '', 'g'), '')), 6)
        from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname in ('public', 'storage')
 union all select 't:' || c.relname || '/' || t.tgname, left(md5(pg_get_triggerdef(t.oid)), 6)
        from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and not t.tgisinternal
 union all select 'i:' || indexname, left(md5(indexdef), 6) from pg_indexes where schemaname = 'public'
 union all select 'r:' || c.relname, (c.relrowsecurity::int)::text || (has_table_privilege('anon', c.oid, 'select')::int)::text
        || (has_table_privilege('authenticated', c.oid, 'select')::int)::text || (has_table_privilege('authenticated', c.oid, 'insert')::int)::text
        || (has_table_privilege('authenticated', c.oid, 'update')::int)::text || (has_table_privilege('authenticated', c.oid, 'delete')::int)::text
        from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r', 'v')
 union all select 'cp:' || table_name || '.' || privilege_type, left(md5(string_agg(column_name, ',' order by column_name)), 6)
        from information_schema.column_privileges where grantee = 'authenticated' and table_schema = 'public' and privilege_type in ('INSERT', 'UPDATE')
        group by table_name, privilege_type
 union all select 'pub:' || tablename, '1' from pg_publication_tables where pubname = 'supabase_realtime'
 union all select 'cron:' || jobname, left(md5(schedule || command), 6) from cron.job
 union all select 'k:' || conrelid::regclass::text || '/' || conname, left(md5(pg_get_constraintdef(oid)), 6) from pg_constraint where connamespace = 'public'::regnamespace
) x where k not like '%_upload_steps%' group by 1) y;
