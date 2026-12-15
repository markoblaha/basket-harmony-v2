-- Cenník pre odhad ceny nákupu (item_catalog): záloha za obal, dlhšia história, obmedzený objem.
--
-- 1. Záloha (`z` pri nákupe = záloha na 1 balenie). Bloček ju píše ako samostatný riadok hneď za nápojom
--    („Záloh. plechovka“, „ALU obal záloha“, „Fľaša Kofola 1l“, 0,15 € alebo 0,30 € za kus). Odhad ju doteraz
--    nevedel, takže 6 plechoviek piva vyšlo o 0,90 € lacnejšie, než je pokladňa. Za zálohu sa berie riadok
--    na nasledujúcej pozícii, kladný (vratky sú záporné), 0,10–0,35 € za kus, pri nápojoch vždy, pri inom tovare
--    len s rovnakým počtom kusov (detská šťava áno, plienky s cudzou zálohou nie, súhrnná „Záloha za fľaše 0,50“
--    na konci bločku za taškou nie). Overené na ostrých bločkoch: z 53 riadkov zálohy sa priradí 51, vynechané sú
--    práve tie dva (súhrnná záloha za taškou, PET záloha za plienkami); +1 záloha zapísaná ako nápoj („PLZ 6x“ po 0,15).
-- 2. História 365 dní namiesto 180: výrobok kupovaný raz za pol roka má cenu, appka ju označí ako starú (> 120 dní).
-- 3. Najviac 12 posledných nákupov na výrobok: odhad používa medián posledných 3 bežných cien a strážcu
--    nezmyselných cien, viac netreba – objem dát do telefónu nerastie s rokmi bločkov.
-- Nič sa nemaže, len sa mení čítacia funkcia.

create or replace function public.item_catalog(p_household_id uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_uid();
  if not public.is_member(p_household_id) then raise exception 'NOT_FOUND'; end if;
  return coalesce((
    with f as (
      select pf.*, row_number() over (partition by pf.product_id order by pf.purchased_on desc, pf.item_id) as rn
        from public._price_facts(p_household_id) pf
       where pf.purchased_on > current_date - 365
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
