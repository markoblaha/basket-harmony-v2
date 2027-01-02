-- Celé ≠ mleté, čerstvé ≠ sušené, solené ≠ nesolené: každý tvar je v mape cien vlastný druh s vlastnou cenou.
-- Znova sa overí len druh, ktorému sa zmenilo, čo sa v e-shope hľadá.
insert into public.shop_kinds as k (id, names, food, slug, inc, exc, category_id) values
  ('Tofu', array['Tofu', 'Tofu natural'], 'tofu', 'c3697-tofu-tempeh-a-shmaky', 'tofu', 'uden', null),
  ('Petržlen', array['Petržlen', 'Petržlen koreň'], 'petrzlen', 'c2937-petrzlen-a-pastrnak', 'petrzl', 'vnat', null),
  ('Zázvor', array['Zázvor', 'Čerstvý zázvor'], 'zazvor', 'c2960-zazvor-a-kurkuma', 'zazvor', null, null),
  ('Kôpor', array['Kôpor', 'Čerstvý kôpor'], 'kopor', 'c3057-rezane', 'kopor', null, null),
  ('Bazalka', array['Bazalka', 'Čerstvá bazalka'], 'bazalka', 'c3056-bylinky-a-korenie', 'bazal', null, null),
  ('Petržlenová vňať', array['Petržlenová vňať', 'Čerstvá petržlenová vňať'], 'petrzlenova_vnat', 'c3057-rezane', 'petrz', null, null),
  ('Pažítka', array['Pažítka', 'Čerstvá pažítka'], 'pazitka', 'c3057-rezane', 'pazit', null, null),
  ('Koriander', array['Koriander', 'Čerstvý koriander'], 'koriander', 'c3057-rezane', 'koriand', null, null),
  ('Rozmarín', array['Rozmarín', 'Čerstvý rozmarín'], 'rozmarin', 'c3056-bylinky-a-korenie', 'rozmar', null, null),
  ('Bravčové rebrá', array['Bravčové rebrá', 'Rebierka'], 'bravcove_rebierka', 'c3185-rebra', null, 'marin|uden', null),
  ('Bravčové koleno', array['Bravčové koleno'], 'bravcove_koleno', 'c3184-koleno', null, 'uden', null),
  ('Škorica', array['Škorica', 'Mletá škorica'], 'skorica', 'c3935-korenie-do-sladkych-jedal', 'skoric', 'cel', null),
  ('Čierne korenie', array['Čierne korenie', 'Mleté čierne korenie', 'Korenie'], 'korenie', 'c3927-mlety', 'ciern', 'cel', null),
  ('Celé čierne korenie', array['Celé čierne korenie', 'Čierne korenie celé'], 'korenie_cele', 'c3926-cely', 'ciern', 'mlet', null),
  ('Nové korenie', array['Nové korenie', 'Celé nové korenie'], 'nove_korenie', 'c3934-nove-korenie', null, 'mlet', null),
  ('Mleté nové korenie', array['Mleté nové korenie'], null, 'c3934-nove-korenie', 'mlet', null, 'pantry'),
  ('Rasca', array['Rasca', 'Celá rasca'], 'rasca', 'c3937-rasca', 'rasc', 'rimsk|mlet|drven', null),
  ('Majorán', array['Majorán', 'Sušený majorán'], 'majoran', 'c3941-bylinky', 'major', null, null),
  ('Oregano', array['Oregano', 'Sušené oregano'], 'oregano', 'c3941-bylinky', 'oregan', null, null),
  ('Tymian', array['Tymian', 'Sušený tymian'], 'tymian', 'c3941-bylinky', 'tymi', null, null),
  ('Kešu', array['Kešu', 'Kešu natural'], 'kesu', 'c4103-kesu', 'kesu', 'slad|cokol|vanil|(^| )solen', null),
  ('Solené kešu', array['Solené kešu'], null, 'c4103-kesu', 'kesu.* solen', null, 'snacks_sweets'),
  ('Arašidy', array['Arašidy', 'Nesolené arašidy'], 'arasidy', 'c4107-arasidy', 'arasid', 'slad|cokol|mix|(^| )solen', null),
  ('Mak', array['Mak', 'Mletý mak'], 'mak', 'c4174-mak', 'mak.*mlet', 'ochut', null),
  ('Celý mak', array['Celý mak', 'Modrý mak'], null, 'c4174-mak', 'mak modr', null, 'pantry'),
  ('Muškátový orech', array['Muškátový orech'], 'muskat', 'c3936-dalsie-druhy-korenia', 'musk', null, null),
  ('Pistácie', array['Pistácie', 'Nesolené pistácie'], 'pistacie', 'c4131-nesolene', 'pistac', 'sekan', null),
  ('Sušený koriander', array['Sušený koriander'], null, 'c3941-bylinky', 'koriand', null, 'pantry'),
  ('Čerstvé oregano', array['Čerstvé oregano'], null, 'c3058-v-kvetinaci', 'oregan', null, 'produce'),
  ('Čerstvý majorán', array['Čerstvý majorán'], null, 'c3058-v-kvetinaci', 'major', null, 'produce')
on conflict (id) do update set names = excluded.names, food = excluded.food, slug = excluded.slug,
  inc = excluded.inc, exc = excluded.exc, category_id = excluded.category_id,
  checked_at = case when (k.slug, k.inc, k.exc) is distinct from (excluded.slug, excluded.inc, excluded.exc) then null else k.checked_at end;

-- Čo domácnosť opakovane kupuje podľa zoznamov (okno so zámenami). Ráta sa len odškrtnutý nákup v aspoň dvoch rôznych
-- dňoch; zápis bez nákupu ani surovina z receptu nie je zvyk.
create or replace function public.bought_names(p_household_id uuid)
returns table (name text, days integer, category_id text)
language sql stable set search_path to ''
as $$
  select (array_agg(i.name order by i.purchased_at desc))[1],
         count(distinct (i.purchased_at at time zone 'Europe/Bratislava')::date)::integer,
         (array_agg(i.category_id order by i.purchased_at desc))[1]
    from public.shopping_list_items i
   where i.household_id = p_household_id
     and i.status = 'PURCHASED'
     and i.purchased_at > now() - interval '180 days'
     and i.recipe_keys is null and i.needs is null
     and coalesce(i.note, '') !~* '^(potrebné|na )'
   group by public.name_key(i.name)
  having count(distinct (i.purchased_at at time zone 'Europe/Bratislava')::date) >= 2
   order by 2 desc
   limit 200;
$$;
revoke execute on function public.bought_names(uuid) from public, anon;
grant execute on function public.bought_names(uuid) to authenticated;

-- Recepty: mletá paprika nie je čerstvá paprika, mletý zázvor nie je koreň, granulovaný cesnak nie je strúčik.
-- Mení sa len potravina a názov riadku podľa pôvodného textu (orig), množstvá ostávajú.
update public.book_recipes b set ingredients = x.ing
from (
  select r.id, jsonb_agg(
    case
      when i->>'food' = 'paprika_cervena' and i->>'orig' ~* 'mlet' then i || case
        when i->>'orig' ~* 'údená' then '{"food":"paprika_udena","label":"mletá údená paprika"}'::jsonb
        when i->>'orig' ~* 'pikantná|štipľavá' then '{"food":"paprika_stiplava","label":"mletá štipľavá paprika"}'
        else '{"food":"paprika_mleta","label":"mletá sladká paprika"}' end
      when i->>'food' = 'chilli_paprika' and i->>'orig' ~* 'mleté (čili|chilli)' then i || '{"food":"chilli","label":"mleté chilli"}'
      when i->>'food' = 'chilli_paprika' and i->>'orig' ~* 'sušené chilli' then i || '{"food":"chilli","label":"sušené chilli"}'
      when i->>'food' = 'petrzlen' and i->>'orig' ~* 'vňať|vnať|čerstvého petržlenu' then i || '{"food":"petrzlenova_vnat","label":"petržlenová vňať"}'
      when i->>'food' = 'zazvor' and i->>'orig' ~* 'mlet' then i || '{"food":"zazvor_mlety","label":"mletý zázvor"}'
      when i->>'food' = 'cesnak' and i->>'orig' ~* 'granulovan' then i || '{"food":"cesnak_suseny","label":"sušený cesnak"}'
      else i end order by n) as ing
  from public.book_recipes r, jsonb_array_elements(r.ingredients) with ordinality as t(i, n)
  where r.ingredients::text ~ '"(paprika_cervena|chilli_paprika|petrzlen|zazvor|cesnak)"'
  group by r.id
) x
where b.id = x.id and b.ingredients is distinct from x.ing;
