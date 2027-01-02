-- Ceny a balenia z e-shopu (Košík.sk) pre odhad položiek, ktoré domácnosť ešte nemá na bločku (pokyn majiteľa 1. 1. 2027).
--
-- shop_kinds    – mapa „ako to ľudia píšu“ → kategória e-shopu a vzory (zdroj: tools/ceny/druhy.txt).
-- shop_products – výrobky: cena, bežná cena, veľkosť, záloha, výživa na 100 g, alergény. Len fakty, žiadne fotky ani popisy.
-- Funkcia shop-prices berie vždy najdlhšie neoverený druh (jeden každých 20 minút), takže sa všetko obnoví asi za 5 dní
-- a e-shop dostane pár požiadaviek za hodinu. Spoločné pre všetky domácnosti, neobsahuje nič o ľuďoch.

create table public.shop_products (
  id            bigint primary key,              -- číslo výrobku v e-shope
  name          text not null,
  brand         text,
  price         numeric(10, 2) not null check (price > 0),
  regular_price numeric(10, 2) not null check (regular_price > 0),
  size_value    numeric,                         -- veľkosť balenia v g | ml | ks
  size_unit     text check (size_unit in ('g', 'ml', 'ks')),
  deposit       numeric(6, 2) not null default 0,
  url           text not null,
  nutrition     jsonb,                           -- na 100 g/ml: kcal, kj, fat, sat, carbs, sugar, protein, salt, fiber
  allergens     text[],
  seen_at       timestamptz not null default now(),
  detail_at     timestamptz                      -- kedy sa čítala výživa (stačí raz)
);

create table public.shop_kinds (
  id          text primary key,
  names       text[] not null,
  food        text,                              -- kľúč potraviny (src/features/recipes/foods.ts)
  slug        text not null,
  inc         text,
  exc         text,
  category_id text,
  product_ids bigint[] not null default '{}',
  checked_at  timestamptz,
  error       text
);
create index shop_kinds_checked_idx on public.shop_kinds (checked_at nulls first);

-- číta sa len cez shop_catalog(), zapisuje len funkcia shop-prices (service_role)
alter table public.shop_products enable row level security;
alter table public.shop_kinds enable row level security;
revoke all on public.shop_products, public.shop_kinds from anon, authenticated;

-- Cenník pre appku: druhy s výrobkami videnými za posledných 45 dní.
create function public.shop_catalog() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public._require_uid();
  return coalesce((
    select jsonb_agg(jsonb_build_object('names', k.names, 'food', k.food, 'category', k.category_id, 'products', x.list) order by k.id)
      from public.shop_kinds k
      cross join lateral (
        select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'brand', p.brand, 'price', p.regular_price,
                           'size', p.size_value, 'unit', p.size_unit, 'deposit', p.deposit, 'day', p.seen_at::date) order by o.n) as list
          from unnest(k.product_ids) with ordinality o(id, n)
          join public.shop_products p on p.id = o.id
         where p.seen_at > now() - interval '45 days'
      ) x
     where x.list is not null
  ), '[]'::jsonb);
end $$;
revoke execute on function public.shop_catalog() from public, anon;
grant execute on function public.shop_catalog() to authenticated;

-- Plánovač: overí p_n najstarších druhov (starších ako 4 dni).
create function public.dispatch_shop_prices(p_n int default 1) returns void
language plpgsql security definer set search_path = '' as $$
declare v_url text := public._vault('project_url');
begin
  if v_url is null or not exists (select 1 from public.shop_kinds where checked_at is null or checked_at < now() - interval '4 days') then
    return;
  end if;
  perform net.http_post(
    url := v_url || '/functions/v1/shop-prices',
    body := jsonb_build_object('n', p_n),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-worker-secret', public._vault('receipt_worker_secret')),
    timeout_milliseconds := 60000);
end $$;
revoke execute on function public.dispatch_shop_prices(int) from public, anon, authenticated;
select cron.schedule('shop-prices', '*/20 * * * *', $$select public.dispatch_shop_prices(1)$$);

