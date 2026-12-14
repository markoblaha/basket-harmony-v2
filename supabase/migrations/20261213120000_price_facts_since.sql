-- Ceny z bločkov len za zvolené obdobie: _price_facts(domácnosť, od).
--
-- _price_facts prechádzala vždy celú históriu bločkov domácnosti a obdobie (90/180/365 dní) sa vyberalo až potom.
-- Pri rokoch bločkov (tisíce riadkov) by cenník pre odhad zbytočne spomaľoval. Nová verzia s dátumom „od“ filtruje
-- hneď pri čítaní bločkov (index receipts_household_date_idx); pôvodná verzia bez dátumu ostáva pre ostatné
-- prehľady a len volá novú. Výsledok je rovnaký, mení sa len rýchlosť. Nič sa nemaže.

create function public._price_facts(p_household_id uuid, p_since date)
returns table (
  item_id uuid, receipt_id uuid, product_id uuid, kind_key text, kind_name text, category_id text,
  purchased_on date, store_key text, store_name text,
  packs numeric,        -- počet balení (pri váženom tovare null)
  basis text,           -- kg | l | ks – v čom je units
  units numeric,        -- množstvo v basis
  sized boolean,        -- množstvo je známe (vážené alebo výrobok má veľkosť balenia)
  line_total numeric,   -- zaplatené
  price numeric,        -- zaplatené za 1 balenie (pri váženom za 1 kg/l)
  promo boolean,
  product_name text, brand text, size_value numeric, size_unit text
)
language sql stable security definer set search_path = '' as $$
  with base as (
    select i.id, i.receipt_id, coalesce(p0.merged_into, p0.id) as pid, i.quantity, lower(coalesce(i.unit, '')) as u,
           i.line_total, i.discount, i.raw_name, r.purchased_on,
           coalesce(r.store_key, '_none') as store_key, coalesce(r.store_name, 'Neznámy obchod') as store_name
      from public.receipt_items i
      join public.receipts r on r.id = i.receipt_id
      join public.products p0 on p0.id = i.product_id
     where i.household_id = p_household_id
       and i.line_total > 0 and i.quantity > 0
       and i.category_id <> 'deposit'
       -- záloha za obal priradená k nápoju (0,15 € za kus)
       and not (i.category_id in ('alcohol', 'beverages') and round(i.line_total / i.quantity, 2) = 0.15)
       and r.status in ('OK', 'NEEDS_REVIEW')
       and r.purchased_on is not null
       and (p_since is null or r.purchased_on > p_since)
       and not (r.status = 'NEEDS_REVIEW' and r.review_reason = 'DATE_SUSPECT')
  )
  select b.id, b.receipt_id, p.id, public.kind_key(p.kind, p.name), coalesce(p.kind, p.name), p.category_id,
         b.purchased_on, b.store_key, b.store_name,
         case when x.weighed then null else b.quantity end,
         x.basis, x.units, (x.weighed or p.size_value is not null),
         b.line_total,
         round(case when x.weighed then b.line_total / nullif(x.units, 0) else b.line_total / b.quantity end, 4),
         (b.discount > 0 and b.discount >= 0.15 * (b.line_total + b.discount)),
         p.name, p.brand, p.size_value, p.size_unit
    from base b
    join public.products p on p.id = b.pid
    cross join lateral (
      select b.u in ('kg', 'g', 'l', 'ml') as weighed,
             case when b.u in ('kg', 'g') or (b.u not in ('l', 'ml') and p.size_unit = 'g') then 'kg'
                  when b.u in ('l', 'ml') or p.size_unit = 'ml' then 'l'
                  else 'ks' end as basis,
             case when b.u in ('kg', 'l') then b.quantity
                  when b.u in ('g', 'ml') then b.quantity / 1000
                  when p.size_unit in ('g', 'ml') then b.quantity * p.size_value / 1000
                  -- balenie po N kusov: ak bloček už ráta kusy („PLZ 6x“, množstvo 6), nenásobí sa znova
                  when p.size_unit = 'ks' then
                    case when b.quantity >= p.size_value and mod(b.quantity, p.size_value) = 0
                              and b.raw_name ~* ('(^|[^0-9])' || p.size_value::int::text || '\s*(x|ks)')
                         then b.quantity else b.quantity * p.size_value end
                  else b.quantity end as units
    ) x
$$;
revoke execute on function public._price_facts(uuid, date) from public, anon, authenticated;

create or replace function public._price_facts(p_household_id uuid)
returns table (
  item_id uuid, receipt_id uuid, product_id uuid, kind_key text, kind_name text, category_id text,
  purchased_on date, store_key text, store_name text, packs numeric, basis text, units numeric, sized boolean,
  line_total numeric, price numeric, promo boolean, product_name text, brand text, size_value numeric, size_unit text
)
language sql stable security definer set search_path = '' as $$
  select * from public._price_facts(p_household_id, null)
$$;
revoke execute on function public._price_facts(uuid) from public, anon, authenticated;

-- Cenník pre odhad číta len posledný rok bločkov (popis v 20261213110000_item_catalog_deposit_history.sql).
create or replace function public.item_catalog(p_household_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_uid();
  if not public.is_member(p_household_id) then raise exception 'NOT_FOUND'; end if;
  return coalesce((
    with f as (
      select pf.*, row_number() over (partition by pf.product_id order by pf.purchased_on desc, pf.item_id) as rn
        from public._price_facts(p_household_id, current_date - 365) pf
    ),
    l as (
      select f.*, dep.z
        from f
        left join lateral (
          select round(d.line_total / f.packs, 2) as z
            from public.receipt_items i
            join public.receipt_items d on d.receipt_id = i.receipt_id and d.position = i.position + 1
           where i.id = f.item_id and f.packs > 0
             and d.line_total > 0 and d.quantity > 0
             and (d.category_id = 'deposit'
                  or (d.category_id in ('alcohol', 'beverages') and round(d.line_total / d.quantity, 2) in (0.15, 0.30)))
             and (i.category_id in ('alcohol', 'beverages') or d.quantity = i.quantity)
             and d.line_total / d.quantity between 0.10 and 0.35
           limit 1
        ) dep on true
       where f.rn <= 12
    ),
    agg as (
      select l.product_id,
             jsonb_agg(jsonb_build_object('d', l.purchased_on, 's', l.store_name, 'k', l.store_key, 't', l.line_total,
                         'q', coalesce(l.packs, l.units), 'u', case when l.packs is null then l.basis else 'ks' end,
                         'p', l.price, 'a', l.promo, 'z', l.z)
                       order by l.purchased_on) as buys
        from l group by l.product_id
    )
    select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'kind', p.kind, 'brand', p.brand, 'category_id', p.category_id,
      'size_value', p.size_value, 'size_unit', p.size_unit,
      'buys', coalesce(a.buys, '[]'::jsonb)
    ) order by p.name)
      from public.products p
      left join agg a on a.product_id = p.id
     where p.household_id = p_household_id and p.merged_into is null
  ), '[]'::jsonb);
end $$;
