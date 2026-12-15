-- Spresňovanie balení v obchode (fáza 2, pokyn majiteľa 14. 12.).
--
-- Prečo: odhad ceny receptu potrebuje vedieť, koľko gramov je v balení (šunka, chorizo, smotana). Bloček to často
-- nepíše („SUNKA BRAV VYB“) a AI to neuhádne. Človek to v obchode vidí na obale – appka sa ho v nákupe opýta
-- najviac na pár vecí (zapnúť v Nastaveniach) a odpoveď po spárovaní s bločkom zapíše k výrobku.
--
-- 1. products.size_source – odkiaľ je veľkosť balenia: 'user' (zadal človek vo výrobku alebo v Spresniť výrobky),
--    'trip' (odpoveď z obchodu po spárovaní s bločkom), null (z bločka / AI / prevzatá od rovnakého výrobku).
--    Zjednotenie výrobkov (AI) veľkosť od človeka neprepíše; odpoveď z obchodu prepíše len veľkosť, ktorú AI prečíta
--    z bločka – a vtedy ide odpoveď na kontrolu („Skontrolovať“).
-- 2. pack_answers – odpoveď pri položke nákupu (jedna na položku). Stav:
--      pending   – čaká na bloček,
--      applied   – zapísaná k výrobku (alebo výrobok už mal tú istú veľkosť),
--      conflict  – výrobok má inú veľkosť → človek rozhodne v Spresniť výrobky,
--      unmatched – bloček je, ale riadok sa nedal jednoznačne nájsť → človek vyberie riadok,
--      dismissed – zrušená, nekúpená alebo vážená (na bločku je presná váha, veľkosť netreba).
--    Zapisujú len funkcie; čítať môže člen domácnosti s prístupom k zoznamu. Nič sa nemaže (len so zoznamom).
-- 3. Párovanie odpovede s riadkom bločka: najprv výrobok, z ktorého appka pri začatí nákupu odhadla cenu
--    (list_estimates.lines.p), inak zhoda slov názvu (_match_words, ako párovanie bločka s nákupom). Keď sú dva
--    rôzne výrobky rovnako dobré, appka nehádá (unmatched).
-- 4. analytics_missing_sizes – „Chýba veľkosť“ ukáže aj suroviny z receptov (aj keď sa ich druh inak sleduje za kus)
--    a dá ich na začiatok.

-- ------------------------------------------------------------------ zdroj veľkosti
alter table public.products add column if not exists size_source text
  check (size_source is null or size_source in ('user', 'trip'));

-- ------------------------------------------------------------------ odpovede z obchodu
create table public.pack_answers (
  id              uuid primary key default gen_random_uuid(),
  household_id    uuid not null references public.households (id) on delete cascade,
  list_id         uuid not null references public.shopping_lists (id) on delete cascade,
  item_id         uuid unique references public.shopping_list_items (id) on delete set null,
  name            text not null check (char_length(name) between 1 and 200),
  size_value      numeric(10, 1) not null check (size_value > 0 and size_value <= 50000),
  size_unit       text not null check (size_unit in ('g', 'ml', 'ks')),
  state           text not null default 'pending' check (state in ('pending', 'applied', 'conflict', 'unmatched', 'dismissed')),
  product_id      uuid references public.products (id) on delete set null,
  receipt_item_id uuid references public.receipt_items (id) on delete set null,
  -- veľkosť výrobku pred zápisom (applied) alebo tá, s ktorou sa odpoveď nezhoduje (conflict)
  prev_value      numeric,
  prev_unit       text check (prev_unit is null or prev_unit in ('g', 'ml', 'ks')),
  answered_by     uuid references auth.users (id) on delete set null,
  created_at      timestamptz not null default now(),
  resolved_at     timestamptz
);
create index pack_answers_household_idx on public.pack_answers (household_id, state, created_at desc);
create index pack_answers_list_idx on public.pack_answers (list_id);
create index pack_answers_product_idx on public.pack_answers (product_id) where product_id is not null;

alter table public.pack_answers enable row level security;
revoke all on public.pack_answers from anon, authenticated;
grant select on public.pack_answers to authenticated;
create policy pack_answers_select on public.pack_answers for select to authenticated
  using (public.is_member(household_id) and public.can_access_list(list_id));

-- odpoveď použije riadok bločka: výrobok bez veľkosti ju dostane, iná veľkosť = na kontrolu (volajú len funkcie)
create or replace function public._pack_use_line(p_answer_id uuid, p_line_id uuid, p_source text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  a   public.pack_answers;
  ri  public.receipt_items;
  p   public.products;
  st  text;
begin
  select * into a from public.pack_answers where id = p_answer_id for update;
  select * into ri from public.receipt_items where id = p_line_id;
  if a.id is null or ri.id is null then return null; end if;
  -- vážený tovar: bloček má presnú váhu, veľkosť balenia netreba
  if lower(coalesce(ri.unit, '')) in ('kg', 'g', 'l', 'ml') then
    update public.pack_answers set state = 'dismissed', receipt_item_id = ri.id, resolved_at = now() where id = a.id;
    return 'dismissed';
  end if;
  select * into p from public.products where id = public._product_root(ri.product_id) for update;
  if p.id is null then return null; end if;
  if p.size_value is null then
    update public.products set size_value = a.size_value, size_unit = a.size_unit, size_source = p_source, size_from = null
     where id = p.id;
    -- rovnaký výrobok z iného obchodu bez veľkosti ju prevezme (spúšťač to v spúšťači bločka nespraví – hĺbka > 1)
    perform public._fill_sizes(p.household_id, p.name, p.brand);
    st := 'applied';
  elsif p.size_value = a.size_value and p.size_unit = a.size_unit then
    st := 'applied';
  else
    st := 'conflict';
  end if;
  update public.pack_answers
     set state = st, product_id = p.id, receipt_item_id = ri.id, prev_value = p.size_value, prev_unit = p.size_unit,
         resolved_at = now()
   where id = a.id;
  return st;
end $$;
revoke all on function public._pack_use_line(uuid, uuid, text) from public, anon, authenticated;

-- čakajúce odpovede domácnosti, ku ktorých nákupu už je bloček → zapíše ich k výrobkom; vráti počet spracovaných.
-- Volá ju spúšťač na bločkoch (prečítaný / pripojený k nákupu), answer_pack a pack_review.
create or replace function public._apply_pack_answers(p_household_id uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  a     record;
  pids  uuid[];
  words text[];
  ids   uuid[];
  roots uuid[];
  sps   boolean[];
  ovs   int[];
  n     int := 0;
begin
  for a in
    select pa.id, pa.list_id, pa.name, pa.item_id, rc.id as rid
      from public.pack_answers pa
      join lateral (
        -- bloček toho nákupu (z dňa odpovede ±1, keď ho bloček má)
        select r.id from public.receipts r
         where r.list_id = pa.list_id and r.status in ('OK', 'NEEDS_REVIEW')
           and (r.purchased_on is null or r.purchased_on between pa.created_at::date - 1 and pa.created_at::date + 1)
         order by r.purchased_on desc nulls last, r.created_at desc
         limit 1
      ) rc on true
     where pa.household_id = p_household_id and pa.state = 'pending'
     order by pa.created_at
     for update of pa
  loop
    n := n + 1;
    -- položku po odpovedi odznačili (nekúpená) → odpoveď sa nepoužije
    if exists (select 1 from public.shopping_list_items i where i.id = a.item_id and i.status <> 'PURCHASED') then
      update public.pack_answers set state = 'dismissed', resolved_at = now() where id = a.id;
      continue;
    end if;
    -- výrobky, z ktorých appka pri začatí nákupu odhadla cenu tejto položky
    select coalesce(array_agg(distinct public._product_root(pp::uuid)), '{}') into pids
      from public.list_estimates le
     cross join jsonb_array_elements(le.lines) x
     cross join jsonb_array_elements_text(case when jsonb_typeof(x->'p') = 'array' then x->'p' else '[]'::jsonb end) pp
     where le.list_id = a.list_id and public.name_key(x->>'n') = public.name_key(a.name)
       and pp ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       and exists (select 1 from public.products p where p.id = pp::uuid);
    words := public._match_words(public.name_key(a.name));

    -- dva najlepšie riadky bločka: rovnaký výrobok ako v odhade, potom počet zhodných slov
    select array_agg(c.id order by c.sp desc, c.ov desc, c.line_total desc),
           array_agg(c.pid order by c.sp desc, c.ov desc, c.line_total desc),
           array_agg(c.sp order by c.sp desc, c.ov desc, c.line_total desc),
           array_agg(c.ov order by c.sp desc, c.ov desc, c.line_total desc)
      into ids, roots, sps, ovs
      from (
        select x.* from (
          select ri.id, ri.line_total, public._product_root(ri.product_id) as pid,
                 public._product_root(ri.product_id) = any(pids) as sp,
                 cardinality(array(select unnest(public._match_words(ri.name_key)) intersect select unnest(words))) as ov
            from public.receipt_items ri
           where ri.receipt_id = a.rid and ri.line_total > 0 and ri.category_id <> 'deposit' and ri.product_id is not null
             -- riadok, ktorý už použila iná odpoveď, sa druhýkrát nepoužije
             and not exists (select 1 from public.pack_answers o
                              where o.receipt_item_id = ri.id and o.id <> a.id and o.state in ('applied', 'conflict'))
        ) x
        where x.sp or x.ov > 0
        order by x.sp desc, x.ov desc, x.line_total desc
        limit 2
      ) c;

    if ids is null
       -- dva rôzne výrobky rovnako dobré (napr. dve šunky) → appka nehádá, človek vyberie
       or (cardinality(ids) = 2 and sps[1] = sps[2] and ovs[1] = ovs[2] and roots[1] <> roots[2]) then
      update public.pack_answers set state = 'unmatched', resolved_at = now() where id = a.id;
    else
      perform public._pack_use_line(a.id, ids[1], 'trip');
    end if;
  end loop;
  return n;
end $$;
revoke all on function public._apply_pack_answers(uuid) from public, anon, authenticated;

-- bloček je prečítaný alebo pripojený k nákupu → čakajúce odpovede toho nákupu sa zapíšu
create or replace function public._receipts_pack_answers()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.list_id is not null and new.status in ('OK', 'NEEDS_REVIEW')
     and exists (select 1 from public.pack_answers a where a.list_id = new.list_id and a.state = 'pending') then
    perform public._apply_pack_answers(new.household_id);
  end if;
  return null;
end $$;
revoke all on function public._receipts_pack_answers() from public, anon, authenticated;
drop trigger if exists receipts_pack_answers on public.receipts;
create trigger receipts_pack_answers after insert or update of status, list_id on public.receipts
  for each row execute function public._receipts_pack_answers();

-- ------------------------------------------------------------------ odpoveď v obchode
-- Odpoveď pri položke (g / ml / ks; „predáva sa na kusy“ = 1 ks). Bez veľkosti = zrušiť odpoveď („Vrátiť“).
-- Vráti {id, state} alebo null (nebolo čo zrušiť).
create or replace function public.answer_pack(p_item_id uuid, p_size_value numeric, p_size_unit text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public._require_uid();
  it  public.shopping_list_items;
  a   public.pack_answers;
  v   numeric := round(p_size_value, 1);
begin
  select * into it from public.shopping_list_items where id = p_item_id;
  if not found or not public.is_member(it.household_id) or not public.can_access_list(it.list_id) then
    raise exception 'NOT_FOUND';
  end if;
  if p_size_value is null then
    update public.pack_answers set state = 'dismissed', resolved_at = now()
     where item_id = it.id and state in ('pending', 'unmatched')
    returning * into a;
    return case when a.id is null then null else jsonb_build_object('id', a.id, 'state', a.state) end;
  end if;
  if p_size_unit is null or p_size_unit not in ('g', 'ml', 'ks') or v <= 0 or v > 50000
     or (p_size_unit = 'ks' and (v <> trunc(v) or v > 500)) then
    raise exception 'INVALID_INPUT';
  end if;
  insert into public.pack_answers (household_id, list_id, item_id, name, size_value, size_unit, answered_by)
  values (it.household_id, it.list_id, it.id, left(it.name, 200), v, p_size_unit, uid)
  on conflict (item_id) do update
     set name = excluded.name, size_value = excluded.size_value, size_unit = excluded.size_unit,
         answered_by = excluded.answered_by, created_at = now(), state = 'pending', product_id = null,
         receipt_item_id = null, prev_value = null, prev_unit = null, resolved_at = null
   -- odpoveď, ktorá je už zapísaná k výrobku, sa mení v Spresniť výrobky (nie tu)
   where public.pack_answers.state in ('pending', 'unmatched', 'dismissed')
  returning * into a;
  if a.id is null then raise exception 'INVALID_INPUT'; end if;
  perform public._apply_pack_answers(it.household_id);
  select * into a from public.pack_answers where id = a.id;
  return jsonb_build_object('id', a.id, 'state', a.state);
end $$;
revoke all on function public.answer_pack(uuid, numeric, text) from public, anon;
grant execute on function public.answer_pack(uuid, numeric, text) to authenticated;

-- ------------------------------------------------------------------ Spresniť výrobky
-- Slová surovín z receptov za pol roka (položky zoznamov s needs) – na zoradenie „Chýba veľkosť“.
create or replace function public._recipe_words(p_household_id uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(distinct w), '{}')
    from public.shopping_list_items i
   cross join unnest(public._match_words(public.name_key(i.name))) w
   where i.household_id = p_household_id and jsonb_typeof(i.needs) = 'array' and jsonb_array_length(i.needs) > 0
     and i.created_at > now() - interval '180 days'
$$;
revoke all on function public._recipe_words(uuid) from public, anon, authenticated;

-- potraviny (kde má veľkosť balenia zmysel pre recepty a odhad nákupu)
create or replace function public._food_category(p_category_id text)
returns boolean language sql immutable parallel safe set search_path = '' as $$
  select p_category_id in ('produce', 'bakery', 'dairy_eggs', 'deli_chilled', 'meat_fish', 'frozen', 'pantry',
                           'breakfast', 'snacks_sweets', 'beverages', 'alcohol', 'baby')
$$;

-- Odpovede z obchodu na kontrolu a prehľad + koľko nákupov (riadkov bločkov za 90 dní) má známe množstvo.
-- Najprv zapíše čakajúce odpovede, ku ktorým medzitým prišiel bloček.
create or replace function public.pack_review(p_household_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  res jsonb;
begin
  perform public._require_uid();
  if not public.is_member(p_household_id) then raise exception 'FORBIDDEN'; end if;
  perform public._apply_pack_answers(p_household_id);
  select jsonb_build_object(
    'answers', coalesce((
      select jsonb_agg(x.j order by x.ord, x.at desc) from (
        select pa.created_at as at,
               case pa.state when 'conflict' then 1 when 'unmatched' then 2 when 'pending' then 3 else 4 end as ord,
               jsonb_build_object(
                 'id', pa.id, 'name', pa.name, 'value', pa.size_value, 'unit', pa.size_unit, 'state', pa.state,
                 'prev_value', pa.prev_value, 'prev_unit', pa.prev_unit, 'at', pa.created_at,
                 'list_id', pa.list_id, 'list_name', l.name,
                 'product', case when p.id is null then null else jsonb_build_object(
                   'id', p.id, 'name', p.name, 'brand', p.brand, 'kind', p.kind, 'category_id', p.category_id,
                   'size_value', p.size_value, 'size_unit', p.size_unit, 'size_source', p.size_source) end,
                 'raw', ri.raw_name,
                 -- riadky bločka na výber, keď sa riadok nenašiel sám
                 'lines', case when pa.state = 'unmatched' then coalesce((
                   select jsonb_agg(jsonb_build_object('id', c.id, 'raw', c.raw_name, 'price', c.line_total) order by c.ov desc, c.raw_name)
                     from (
                       select r2.id, r2.raw_name, r2.line_total,
                              cardinality(array(select unnest(public._match_words(r2.name_key))
                                                intersect select unnest(public._match_words(public.name_key(pa.name))))) as ov
                         from public.receipt_items r2
                         join public.receipts rc on rc.id = r2.receipt_id
                        where rc.list_id = pa.list_id and rc.status in ('OK', 'NEEDS_REVIEW')
                          and r2.line_total > 0 and r2.category_id <> 'deposit' and r2.product_id is not null
                          and lower(coalesce(r2.unit, '')) not in ('kg', 'g', 'l', 'ml')
                          and not exists (select 1 from public.pack_answers o
                                           where o.receipt_item_id = r2.id and o.id <> pa.id and o.state in ('applied', 'conflict'))
                        limit 60
                     ) c), '[]'::jsonb) end
               ) as j
          from public.pack_answers pa
          join public.shopping_lists l on l.id = pa.list_id
          left join public.products p on p.id = public._product_root(pa.product_id)
          left join public.receipt_items ri on ri.id = pa.receipt_item_id
         where pa.household_id = p_household_id and public.can_access_list(pa.list_id)
           and (pa.state in ('conflict', 'unmatched')
                or (pa.state = 'pending' and pa.created_at > now() - interval '30 days')
                or (pa.state = 'applied' and pa.resolved_at > now() - interval '30 days'))
         order by pa.created_at desc
         limit 60
      ) x), '[]'::jsonb),
    'coverage', (
      select jsonb_build_object('known', count(*) filter (where f.sized), 'total', count(*))
        from public._price_facts(p_household_id, current_date - 90) f
       where public._food_category(f.category_id))
  ) into res;
  return res;
end $$;
revoke all on function public.pack_review(uuid) from public, anon;
grant execute on function public.pack_review(uuid) to authenticated;

-- Rozhodnutie v Spresniť výrobky:
--   apply   – pri „Skontrolovať“ zapíše veľkosť z obchodu k výrobku; pri nenájdenom riadku použije vybraný riadok bločka
--   dismiss – odpoveď zruší (výrobok si nechá svoju veľkosť)
-- Vráti nový stav.
create or replace function public.resolve_pack_answer(p_answer_id uuid, p_action text, p_line_id uuid default null)
returns text language plpgsql security definer set search_path = '' as $$
declare
  a  public.pack_answers;
  st text;
begin
  perform public._require_uid();
  select * into a from public.pack_answers where id = p_answer_id for update;
  if not found or not public.is_member(a.household_id) or not public.can_access_list(a.list_id) then
    raise exception 'NOT_FOUND';
  end if;
  if p_action = 'dismiss' and a.state in ('pending', 'unmatched', 'conflict') then
    update public.pack_answers set state = 'dismissed', resolved_at = now() where id = a.id;
    return 'dismissed';
  elsif p_action = 'apply' and a.state = 'conflict' and a.product_id is not null then
    update public.products set size_value = a.size_value, size_unit = a.size_unit, size_source = 'user', size_from = null
     where id = public._product_root(a.product_id);
    update public.pack_answers set state = 'applied', resolved_at = now() where id = a.id;
    return 'applied';
  elsif p_action = 'apply' and a.state in ('pending', 'unmatched') and p_line_id is not null then
    -- riadok musí byť z bločka tohto nákupu a nesmie ho používať iná odpoveď
    if not exists (select 1 from public.receipt_items ri join public.receipts r on r.id = ri.receipt_id
                    where ri.id = p_line_id and r.list_id = a.list_id and r.status in ('OK', 'NEEDS_REVIEW')
                      and ri.product_id is not null and ri.category_id <> 'deposit')
       or exists (select 1 from public.pack_answers o
                   where o.receipt_item_id = p_line_id and o.id <> a.id and o.state in ('applied', 'conflict')) then
      raise exception 'INVALID_INPUT';
    end if;
    st := public._pack_use_line(a.id, p_line_id, 'user');
    return st;
  end if;
  raise exception 'INVALID_INPUT';
end $$;
revoke all on function public.resolve_pack_answer(uuid, text, uuid) from public, anon;
grant execute on function public.resolve_pack_answer(uuid, text, uuid) to authenticated;

-- ------------------------------------------------------------------ veľkosť od človeka
-- ručne zadaná veľkosť: už nie je „prevzatá“, AI ju neprepíše; rozhodne aj odpovede z obchodu „na kontrolu“
create or replace function public.set_product_size(p_product_id uuid, p_size_value numeric, p_size_unit text)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare p public.products;
begin
  perform public._require_uid();
  if p_size_value is null or p_size_value <= 0 or p_size_unit not in ('g', 'ml', 'ks') then raise exception 'INVALID_INPUT'; end if;
  select * into p from public.products where id = p_product_id and merged_into is null for update;
  if not found or not public.is_member(p.household_id) then raise exception 'NOT_FOUND'; end if;
  update public.products set size_value = p_size_value, size_unit = p_size_unit, size_from = null, size_source = 'user'
   where id = p.id returning * into p;
  update public.pack_answers
     set state = case when size_value = p_size_value and size_unit = p_size_unit then 'applied' else 'dismissed' end,
         resolved_at = now()
   where product_id = p.id and state = 'conflict';
  return p;
end $$;

-- úprava výrobku: zmenená veľkosť je od človeka
create or replace function public.update_product(
  p_product_id  uuid,
  p_name        text,
  p_brand       text,
  p_size_value  numeric,
  p_size_unit   text,
  p_category_id text
) returns public.products
language plpgsql security definer set search_path = '' as $$
declare
  p public.products;
  v_name text := left(nullif(trim(p_name), ''), 200);
  v_brand text := left(nullif(trim(p_brand), ''), 80);
  v_key text;
begin
  perform public._require_uid();
  select * into p from public.products where id = p_product_id and merged_into is null for update;
  if not found or not public.is_member(p.household_id) then raise exception 'NOT_FOUND'; end if;
  if v_name is null then raise exception 'VALIDATION'; end if;
  if (p_size_value is null) <> (p_size_unit is null) or p_size_unit not in ('g', 'ml', 'ks') or p_size_value <= 0 then
    raise exception 'VALIDATION';
  end if;
  if not exists (select 1 from public.categories where id = p_category_id) then raise exception 'VALIDATION'; end if;
  v_key := public._product_key(v_name, v_brand, p_size_value, p_size_unit);
  if exists (select 1 from public.products where household_id = p.household_id and product_key = v_key
              and merged_into is null and id <> p.id) then
    raise exception 'PRODUCT_EXISTS';
  end if;
  update public.products set name = v_name, brand = v_brand, size_value = p_size_value, size_unit = p_size_unit,
    size_source = case when (p_size_value, p_size_unit) is not distinct from (size_value, size_unit) then size_source
                       when p_size_value is null then null else 'user' end,
    product_key = v_key, normalized = true,
    category_manual = category_manual or category_id <> p_category_id,
    category_id = p_category_id
   where id = p.id returning * into p;
  update public.receipt_items set category_id = p.category_id where product_id = p.id;
  update public.pack_answers
     set state = case when size_value = p.size_value and size_unit = p.size_unit then 'applied' else 'dismissed' end,
         resolved_at = now()
   where product_id = p.id and state = 'conflict' and p.size_source = 'user';
  return p;
end $$;

-- ------------------------------------------------------------------ zjednotenie výrobkov (AI)
-- Ako 20261030000029, navyše: veľkosť od človeka ('user') AI neprepíše; veľkosť z obchodu ('trip') prepíše len iná
-- veľkosť prečítaná z bločka – odpoveď z obchodu potom ide na kontrolu. Pri spojení s rovnakým výrobkom bez veľkosti
-- sa veľkosť prenesie.
create or replace function public.apply_product_normalization(p_household_id uuid, p_items jsonb)
returns int language plpgsql security definer set search_path = '' as $$
declare
  it jsonb;
  p public.products;
  other uuid;
  v_name text;
  v_brand text;
  v_size numeric;
  v_unit text;
  v_src text;
  v_cat text;
  v_key text;
  v_kind text;
  n int := 0;
begin
  for it in select * from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) loop
    select * into p from public.products
     where id = (it ->> 'product_id')::uuid and household_id = p_household_id and merged_into is null
     for update;
    continue when not found;

    v_name := left(nullif(trim(it ->> 'name'), ''), 200);
    continue when v_name is null;
    v_brand := left(nullif(trim(it ->> 'brand'), ''), 80);
    v_unit := nullif(it ->> 'size_unit', '');
    v_size := nullif(it ->> 'size_value', '')::numeric;
    if v_unit not in ('g', 'ml', 'ks') or v_size is null or v_size <= 0 or v_size > 1000000 then
      v_unit := null;
      v_size := null;
    end if;
    v_src := null;
    if p.size_value is not null and (p.size_source = 'user' or (p.size_source = 'trip' and v_size is null)) then
      v_size := p.size_value;
      v_unit := p.size_unit;
      v_src := p.size_source;
    elsif p.size_source = 'trip' and (v_size, v_unit) is distinct from (p.size_value, p.size_unit) then
      -- bloček hovorí inak ako odpoveď z obchodu: platí bloček, odpoveď ide na kontrolu
      update public.pack_answers set state = 'conflict', prev_value = v_size, prev_unit = v_unit, resolved_at = now()
       where product_id = p.id and state = 'applied';
    end if;
    v_cat := it ->> 'category_id';
    if v_cat is null or not exists (select 1 from public.categories where id = v_cat) then v_cat := p.category_id; end if;
    if p.category_manual then v_cat := p.category_id; end if;
    v_kind := left(nullif(trim(it ->> 'kind'), ''), 60);
    v_key := public._product_key(v_name, v_brand, v_size, v_unit);

    select id into other from public.products
     where household_id = p_household_id and product_key = v_key and merged_into is null and id <> p.id;
    if other is not null then
      -- Rovnaký produkt už existuje: tento sa doň presunie.
      update public.products set normalized = true,
        category_id = case when category_manual then category_id else v_cat end,
        kind = case when kind_manual then kind else coalesce(v_kind, kind) end,
        size_source = case when size_value is null and v_size is not null then v_src else size_source end,
        size_unit = case when size_value is null then v_unit else size_unit end,
        size_value = coalesce(size_value, v_size)
       where id = other;
      update public.pack_answers set product_id = other where product_id = p.id;
      perform public._merge_product(other, p.id);
    else
      update public.products set name = v_name, brand = v_brand, size_value = v_size, size_unit = v_unit,
        size_source = v_src, product_key = v_key, category_id = v_cat, normalized = true,
        kind = case when kind_manual then kind else coalesce(v_kind, kind) end
       where id = p.id;
      update public.receipt_items set category_id = v_cat where product_id = p.id;
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.apply_product_normalization(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.apply_product_normalization(uuid, jsonb) to service_role;

-- ------------------------------------------------------------------ Chýba veľkosť
-- Ako 20261113000041 (druhy porovnávané za kg / l), navyše suroviny z receptov (aj keď sa druh inak sleduje za kus –
-- šunka, chorizo) a tie idú prvé (recipe = true). Hľadá sa v bločkoch za pol roka.
create or replace function public.analytics_missing_sizes(p_household_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  rw text[];
begin
  perform public._require_uid();
  if not public.is_member(p_household_id) then raise exception 'FORBIDDEN'; end if;
  rw := public._recipe_words(p_household_id);
  return coalesce((
    select jsonb_agg(x order by x.recipe desc, x.buys desc, x.name) from (
      select f.product_id, max(f.product_name) as name, max(f.brand) as brand, max(f.kind_name) as kind,
             max(f.category_id) as category_id, b.basis, count(*) as buys,
             (array_agg(f.price order by f.purchased_on desc))[1] as price,
             jsonb_agg(distinct f.store_name) as stores,
             -- veľkosti iných výrobkov toho istého druhu ako návrh
             (select jsonb_agg(distinct p2.size_value) from public.products p2
               where p2.household_id = p_household_id and p2.merged_into is null and p2.size_value is not null
                 and p2.size_unit = case b.basis when 'kg' then 'g' else 'ml' end
                 and public.kind_key(p2.kind, p2.name) = f.kind_key) as sizes,
             bool_or(r.recipe) as recipe
        from public._price_facts(p_household_id, current_date - 180) f
        join public._kind_basis(p_household_id) kb on kb.kind_key = f.kind_key
       cross join lateral (
         select public._food_category(f.category_id)
                and public._match_words(public.name_key(f.product_name)) && rw as recipe) r
       cross join lateral (
         select case when kb.basis in ('kg', 'l') then kb.basis
                     when f.category_id in ('beverages', 'alcohol') then 'l' else 'kg' end as basis) b
       where not f.sized and public._comparable(f.category_id) and (kb.basis in ('kg', 'l') or r.recipe)
       group by f.product_id, f.kind_key, b.basis
    ) x), '[]'::jsonb);
end $$;
