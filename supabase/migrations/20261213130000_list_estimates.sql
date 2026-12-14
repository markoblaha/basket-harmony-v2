-- Meranie presnosti odhadu: odhad zoznamu uložený pri začatí nákupu a porovnanie s bločkom.
--
-- Bez merania nevie nikto povedať, či odhad sedí – appka by len tvrdila „~31 €“. Pri začatí nákupu appka uloží,
-- čo odhadla (súčet, rozpätie, koľko položiek malo cenu a odhad každej položky aj s výrobkami, z ktorých počítala).
-- Keď sa k nákupu pripojí bloček, estimate_accuracy porovná odhad len so spárovanými riadkami bločku (ten istý výrobok
-- alebo zhoda slov v názve, rovnako ako párovanie bločku s nákupom) a zvlášť ukáže, čo bolo mimo zoznamu – zákazník
-- tak neporovnáva 31 € so 48 € pokladne, v ktorej sú aj veci, ktoré na zozname neboli.
--
-- list_estimates: jeden riadok na zoznam (posledné začatie nákupu ho prepíše). Zapisuje len save_list_estimate,
-- čítať môže člen domácnosti s prístupom k zoznamu. Riadky sa zmažú so zoznamom. Nič sa tu nemaže ručne.

create table public.list_estimates (
  list_id      uuid primary key references public.shopping_lists (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  created_by   uuid references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  total        numeric(10, 2) not null check (total >= 0 and total <= 100000),
  lo           numeric(10, 2) check (lo is null or (lo >= 0 and lo <= 100000)),
  hi           numeric(10, 2) check (hi is null or (hi >= 0 and hi <= 100000)),
  priced       int not null check (priced between 0 and 500),
  items        int not null check (items between 0 and 500),
  -- [{n: názov, q, u, v: odhad €, p: [id výrobkov, z ktorých appka počítala]}]
  lines        jsonb not null default '[]'::jsonb check (jsonb_typeof(lines) = 'array' and jsonb_array_length(lines) <= 300)
);
create index list_estimates_household_idx on public.list_estimates (household_id, created_at desc);

alter table public.list_estimates enable row level security;
revoke all on public.list_estimates from anon, authenticated;
grant select on public.list_estimates to authenticated;
create policy list_estimates_select on public.list_estimates for select to authenticated
  using (public.is_member(household_id) and public.can_access_list(list_id));

-- Uloženie odhadu pri začatí nákupu (appka ho vypočíta rovnako, ako ho ukazuje v zozname).
create or replace function public.save_list_estimate(p_list_id uuid, p_total numeric, p_lo numeric, p_hi numeric,
                                                     p_priced int, p_items int, p_lines jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public._require_uid();
  hid uuid;
begin
  select household_id into hid from public.shopping_lists where id = p_list_id;
  if hid is null or not public.can_access_list(p_list_id) then raise exception 'NOT_FOUND'; end if;
  if p_total is null or p_total < 0 or p_total > 100000 or coalesce(p_priced, -1) < 0 or coalesce(p_items, -1) < 0
     or p_priced > p_items or p_items > 500
     or jsonb_typeof(coalesce(p_lines, 'null')) <> 'array' or jsonb_array_length(p_lines) > 300 or length(p_lines::text) > 200000 then
    raise exception 'INVALID_INPUT';
  end if;
  insert into public.list_estimates (list_id, household_id, created_by, created_at, total, lo, hi, priced, items, lines)
  values (p_list_id, hid, uid, now(), round(p_total, 2), round(p_lo, 2), round(p_hi, 2), p_priced, p_items, p_lines)
  on conflict (list_id) do update
     set created_by = excluded.created_by, created_at = excluded.created_at, total = excluded.total, lo = excluded.lo,
         hi = excluded.hi, priced = excluded.priced, items = excluded.items, lines = excluded.lines;
end $$;
revoke all on function public.save_list_estimate(uuid, numeric, numeric, numeric, int, int, jsonb) from public, anon;
grant execute on function public.save_list_estimate(uuid, numeric, numeric, numeric, int, int, jsonb) to authenticated;

-- Presnosť odhadu: posledných 20 nákupov s uloženým odhadom a pripojeným bločkom.
--  est      – odhad položiek, ku ktorým sa na bločku našiel riadok
--  act      – tie riadky bločku (aj so zálohou na riadku hneď za nimi)
--  off_list – zvyšok bločku (veci mimo zoznamu alebo nespárované)
--  missing  – odhad položiek s cenou, ktoré sa na bločku nenašli (nekúpené alebo nespárované)
create or replace function public.estimate_accuracy(p_household_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_uid();
  if not public.is_member(p_household_id) then raise exception 'NOT_FOUND'; end if;
  return coalesce((
    with e as (
      select le.*, l.name as list_name, r.id as rid, r.total as rtotal, r.purchased_on, r.store_name
        from public.list_estimates le
        join public.shopping_lists l on l.id = le.list_id
        join lateral (
          select r.* from public.receipts r
           where r.list_id = le.list_id and r.status in ('OK', 'NEEDS_REVIEW')
           order by r.purchased_on desc nulls last limit 1
        ) r on true
       where le.household_id = p_household_id and public.can_access_list(le.list_id)
       order by r.purchased_on desc nulls last
       limit 20
    ),
    el as (
      select e.list_id, x.ord, (x.v->>'v')::numeric as v,
             public._match_words(public.name_key(x.v->>'n')) as words,
             array(select pp::uuid from jsonb_array_elements_text(case when jsonb_typeof(x.v->'p') = 'array' then x.v->'p' else '[]' end) pp
                    where pp ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$') as pids
        from e, jsonb_array_elements(e.lines) with ordinality as x(v, ord)
       where jsonb_typeof(x.v->'v') = 'number'
    ),
    rl as (
      select e.list_id, ri.id, ri.line_total
               + coalesce((select d.line_total from public.receipt_items d
                            where d.receipt_id = ri.receipt_id and d.position = ri.position + 1
                              and d.category_id = 'deposit' and d.line_total > 0 and d.line_total <= 0.35 * greatest(ri.quantity, 1)), 0) as paid,
             public._match_words(ri.name_key) as words, coalesce(p.merged_into, p.id) as pid
        from e
        join public.receipt_items ri on ri.receipt_id = e.rid
        left join public.products p on p.id = ri.product_id
       where ri.line_total > 0 and ri.category_id <> 'deposit'
    ),
    pair as (
      select rl.list_id, rl.id, rl.paid,
             exists (select 1 from el where el.list_id = rl.list_id and (rl.pid = any(el.pids) or el.words && rl.words)) as hit
        from rl
    ),
    est_hit as (
      select el.list_id, el.v,
             exists (select 1 from rl where rl.list_id = el.list_id and (rl.pid = any(el.pids) or el.words && rl.words)) as hit
        from el
    ),
    t as (
      select e.list_id, e.list_name, e.purchased_on, e.store_name, e.total, e.lo, e.hi, e.priced, e.items, e.rtotal,
             coalesce((select sum(v) from est_hit h where h.list_id = e.list_id and h.hit), 0) as est,
             coalesce((select sum(v) from est_hit h where h.list_id = e.list_id and not h.hit), 0) as missing,
             coalesce((select sum(paid) from pair p where p.list_id = e.list_id and p.hit), 0) as act,
             (select count(*) from est_hit h where h.list_id = e.list_id and h.hit) as matched
        from e
    )
    select jsonb_agg(jsonb_build_object(
      'list_id', t.list_id, 'name', t.list_name, 'date', t.purchased_on, 'store', t.store_name,
      'total', t.total, 'lo', t.lo, 'hi', t.hi, 'priced', t.priced, 'items', t.items, 'matched', t.matched,
      'est', round(t.est, 2), 'act', round(t.act, 2), 'missing', round(t.missing, 2),
      'receipt', t.rtotal, 'off_list', round(greatest(coalesce(t.rtotal, 0) - t.act, 0), 2),
      'err', case when t.act > 0 then round((t.est - t.act) / t.act, 4) end
    ) order by t.purchased_on desc nulls last)
      from t
  ), '[]'::jsonb);
end $$;
revoke all on function public.estimate_accuracy(uuid) from public, anon;
grant execute on function public.estimate_accuracy(uuid) to authenticated;
