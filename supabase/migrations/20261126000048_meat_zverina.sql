-- Zverina ako samostatný druh mäsa vo filtri (pokyn majiteľa 26. 11.): jeleň, srnec, daniel, diviak, zajac.
-- Recepty v knihe sa preradia podľa potravín (jelenie, diviak), vlastné recepty domácnosti môžu zverinu zvoliť tiež.
alter table public.recipes drop constraint recipes_meat_check;
alter table public.recipes add constraint recipes_meat_check check (meat in ('kuracie', 'bravcove', 'hovadzie', 'zverina', 'ryby', 'bez'));

update public.book_recipes set meat = 'zverina'
where meat <> 'zverina' and exists (
  select 1 from jsonb_array_elements(ingredients) i where i->>'food' in ('jelenie', 'diviak')
);
