-- =============================================================================
-- Kategórie receptov (návrh schválený 26. 11.): kategória = typ jedla, podkategória = druh v nej.
-- Rovnaký zoznam je v src/features/recipes/catalog.ts (TAXONOMY) – meniť spolu (stráži test catalog.test.ts).
-- Staré kategórie „hlavne“ sa rozdelia podľa druhu mäsa (mäso / hydina / ryby / bezmäsité jedlá).
-- =============================================================================

create or replace function public.recipe_subcategory_ok(cat text, sub text)
returns boolean language sql immutable as $$
  select case cat
    when 'polievky' then sub in ('vyvary', 'kremove', 'zeleninove', 'masove')
    when 'maso' then sub in ('hovadzie', 'bravcove', 'mlete', 'jahnacie_zverina')
    when 'hydina' then sub in ('kuracie', 'kacica_hus', 'morka')
    when 'ryby' then sub in ('ryby', 'morske')
    when 'cestoviny' then sub in ('paradajkove', 'smotanove', 'zapekane', 'azijske')
    when 'ryza' then sub in ('rizota', 'ryzove', 'obilniny')
    when 'muctne' then sub in ('halusky', 'pirohy', 'knedle', 'zemiakove')
    when 'bezmasa' then sub in ('zeleninove_jedla', 'syr_vajcia', 'strukoviny')
    when 'salaty' then sub in ('zeleninove_salaty', 'cestovinove_salaty', 'masove_salaty')
    when 'pizza' then sub in ('pizza', 'slane_kolace', 'chlieb')
    when 'ranajky' then sub in ('sladke_ranajky', 'slane_ranajky', 'kase')
    when 'sladke' then sub in ('torty', 'cheesecaky', 'kolace_rezy', 'kysnute', 'zakusky', 'cukrovie', 'muffiny', 'dezerty', 'sladke_jedla')
    else false
  end
$$;

-- vlastné recepty domácností
alter table public.recipes drop constraint if exists recipes_category_check;
update public.recipes set category = case
    when category <> 'hlavne' then category
    when meat = 'kuracie' then 'hydina'
    when meat in ('bravcove', 'hovadzie') then 'maso'
    when meat = 'ryby' then 'ryby'
    else 'bezmasa' end
  where category = 'hlavne';
alter table public.recipes alter column category set default 'bezmasa';
alter table public.recipes add constraint recipes_category_check check (category in ('polievky', 'maso', 'hydina', 'ryby', 'cestoviny', 'ryza', 'muctne', 'bezmasa', 'salaty', 'pizza', 'ranajky', 'sladke'));

-- kniha receptov
update public.book_recipes set category = case subcategory
    when 'kacica_hus' then 'hydina' when 'kuracie' then 'hydina' when 'morka' then 'hydina'
    else 'maso' end
  where category = 'hlavne';
update public.book_dishes d set category = r.category from public.book_recipes r where r.dish_id = d.id and d.category <> r.category;
alter table public.book_recipes add constraint book_recipes_category_check check (category in ('polievky', 'maso', 'hydina', 'ryby', 'cestoviny', 'ryza', 'muctne', 'bezmasa', 'salaty', 'pizza', 'ranajky', 'sladke'));
alter table public.book_recipes add constraint book_recipes_subcategory_pair_check check (subcategory is null or public.recipe_subcategory_ok(category, subcategory));
