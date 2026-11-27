-- Nová podkategória „Sendviče, bagety a wrapy“ v kategórii Pizza a slané pečivo (27. 11.):
-- z „Chlieb a pečivo“ sa oddelia obložené a plnené pečivá; v chlebe ostáva pečenie (focaccia, bagel, grissini…).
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
    when 'pizza' then sub in ('pizza', 'slane_kolace', 'chlieb', 'sendvice')
    when 'ranajky' then sub in ('sladke_ranajky', 'slane_ranajky', 'kase')
    when 'sladke' then sub in ('torty', 'cheesecaky', 'kolace_rezy', 'kysnute', 'zakusky', 'cukrovie', 'muffiny', 'dezerty', 'sladke_jedla')
    else false
  end
$$;
