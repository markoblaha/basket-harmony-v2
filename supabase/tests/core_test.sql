-- =============================================================================
-- Test databázových pravidiel na skutočnej databáze.
--
-- Simuluje troch používateľov: Anna a Cyril sú v jednej domácnosti,
-- Boris (útočník) je v inej. Na konci blok VŽDY vyhodí výnimku TEST_REPORT,
-- čím sa celá transakcia vráti späť – v databáze nezostane nič.
-- Spustenie: vložiť celý súbor do SQL editora / execute_sql.
-- Výsledok: chybová správa obsahuje riadky "ok:" a prípadne "FAIL:".
-- =============================================================================
do $test$
declare
  a uuid := gen_random_uuid();  -- Anna  (vlastník domácnosti H)
  b uuid := gen_random_uuid();  -- Boris (iná domácnosť – útočník)
  c uuid := gen_random_uuid();  -- Cyril (pozvaný do H)
  h uuid; hb uuid; l uuid; lb uuid; acc uuid;
  res jsonb; res2 jsonb; inv jsonb; inv2 jsonb;
  s1 public.shopping_sessions; s2 public.shopping_sessions;
  item_id uuid; req_id uuid; n int; n2 int; txt text; err text; num numeric;
  rc1 uuid; rc2 uuid; rg record; rrec public.receipts; lp uuid; ls uuid; t timestamptz;
  nl uuid; nl2 uuid; it2 uuid; pid uuid; rid uuid; rl uuid;
  m1 uuid; m2 uuid; m3 uuid; mres jsonb;
  pk uuid; pa1 uuid; pa2 uuid; pa3 uuid; pa4 uuid; pa5 uuid; pa6 uuid; prc uuid; pp1 uuid; pp2 uuid;
  te uuid; rt uuid;
  report text := '';
  fails int := 0;
begin
  -- ---------------------------------------------------------------- príprava
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (a, 'anna@test.invalid',  'authenticated', 'authenticated', '{"display_name":"Anna"}'),
    (b, 'boris@test.invalid', 'authenticated', 'authenticated', '{"display_name":"Boris"}'),
    (c, 'cyril@test.invalid', 'authenticated', 'authenticated', '{}');

  select count(*) into n from public.profiles where id in (a, b, c);
  if n = 3 then report := report || E'ok: profil sa vytvorí pri registrácii\n';
  else report := report || E'FAIL: profily po registrácii\n'; fails := fails + 1; end if;
  select display_name into txt from public.profiles where id = c;
  if txt = 'cyril' then report := report || E'ok: meno z e-mailu, keď nie je zadané\n';
  else report := report || 'FAIL: meno z e-mailu = ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- Anna
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  h := public.create_household('Domácnosť Anny');
  select id into l from public.shopping_lists where household_id = h;
  if l is not null then report := report || E'ok: založenie domácnosti vytvorí aj zoznam\n';
  else report := report || E'FAIL: domácnosť bez zoznamu\n'; fails := fails + 1; end if;
  inv := public.create_invitation(h);
  inv2 := public.create_invitation(h);

  -- ---------------------------------------------------------------- Boris
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  hb := public.create_household('Borisova domácnosť');
  select id into lb from public.shopping_lists where household_id = hb;

  select count(*) into n from public.households where id = h;
  select count(*) into n2 from public.shopping_lists where id = l;
  if n = 0 and n2 = 0 then report := report || E'ok: cudzí nevidí domácnosť ani zoznam\n';
  else report := report || E'FAIL: cudzí vidí cudziu domácnosť\n'; fails := fails + 1; end if;

  select count(*) into n from public.profiles where id = a;
  if n = 0 then report := report || E'ok: cudzí nevidí profil (meno) človeka z inej domácnosti\n';
  else report := report || E'FAIL: profil viditeľný cudziemu\n'; fails := fails + 1; end if;

  err := null;
  begin perform public.add_item(l, 'Útočná položka'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nepridá položku podvrhnutím ID zoznamu\n';
  else report := report || 'FAIL: cudzí add_item -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  err := null;
  begin perform public.create_invitation(h); exception when others then err := sqlerrm; end;
  if err = 'FORBIDDEN' then report := report || E'ok: cudzí nevytvorí pozvánku do cudzej domácnosti\n';
  else report := report || 'FAIL: cudzia pozvánka -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  err := null;
  begin perform public.start_shopping(l); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nezačne nákup v cudzom zozname\n';
  else report := report || 'FAIL: cudzí start_shopping -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  err := null;
  begin
    insert into public.shopping_list_items (list_id, household_id, name) values (lb, hb, 'Obchádzka');
  exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: priamy INSERT položky je zakázaný (len cez add_item)\n';
  else report := report || 'FAIL: priamy insert -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  err := null;
  begin
    insert into public.shopping_lists (household_id, name) values (h, 'Podvrhnutý zoznam');
  exception when others then err := sqlerrm; end;
  if err like 'new row violates row-level security%' then report := report || E'ok: cudzí nevloží zoznam do cudzej domácnosti\n';
  else report := report || 'FAIL: cudzí zoznam -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- pozvánky
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  res := public.invitation_preview(inv ->> 'token');
  if res ->> 'state' = 'VALID' and res ->> 'invited_by' = 'Anna' then
    report := report || E'ok: náhľad pozvánky (od koho, kam)\n';
  else report := report || 'FAIL: náhľad -> ' || res::text || E'\n'; fails := fails + 1; end if;

  acc := public.accept_invitation(inv ->> 'token');
  select count(*) into n from public.household_members where household_id = h and user_id = c;
  if acc = h and n = 1 then
    report := report || E'ok: prijatie pozvánky\n';
  else report := report || E'FAIL: prijatie pozvánky\n'; fails := fails + 1; end if;
  if public.accept_invitation(inv ->> 'token') = h then
    report := report || E'ok: opakované prijatie tým istým členom nič nepokazí\n';
  else report := report || E'FAIL: opakované prijatie\n'; fails := fails + 1; end if;

  err := null;
  begin perform public.accept_invitation('neexistujuci-token'); exception when others then err := sqlerrm; end;
  if err = 'INVITATION_INVALID' then report := report || E'ok: neplatná pozvánka sa odmietne\n';
  else report := report || 'FAIL: neplatná pozvánka -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  select count(*) into n from public.profiles where id in (a, c);
  if n = 2 then report := report || E'ok: členovia vidia mená navzájom\n';
  else report := report || E'FAIL: členovia nevidia mená\n'; fails := fails + 1; end if;

  -- Boris skúsi použiť už použitú pozvánku a potom vypršanú
  execute 'reset role';
  update public.household_invitations set expires_at = now() - interval '1 minute'
   where token_hash = encode(sha256(convert_to(inv2 ->> 'token', 'UTF8')), 'hex');
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null;
  begin perform public.accept_invitation(inv ->> 'token'); exception when others then err := sqlerrm; end;
  if err = 'INVITATION_USED' then report := report || E'ok: použitá pozvánka nefunguje druhýkrát\n';
  else report := report || 'FAIL: použitá pozvánka -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.accept_invitation(inv2 ->> 'token'); exception when others then err := sqlerrm; end;
  if err = 'INVITATION_EXPIRED' then report := report || E'ok: vypršaná pozvánka sa odmietne\n';
  else report := report || 'FAIL: vypršaná pozvánka -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- pravidlo A
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  res := public.add_item(l, 'Mlieko', 2, 'ks', null, null, 'dairy_eggs');
  if res ->> 'kind' = 'ITEM' then report := report || E'ok: A) nikto nenakupuje -> položka ide rovno do zoznamu\n';
  else report := report || 'FAIL: pravidlo A -> ' || res::text || E'\n'; fails := fails + 1; end if;
  select category_id into txt from public.shopping_list_items where id = (res ->> 'id')::uuid;
  if txt = 'dairy_eggs' then report := report || E'ok: kategória z odhadu aplikácie\n';
  else report := report || 'FAIL: kategória = ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- nákup
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  s1 := public.start_shopping(l);
  s2 := public.start_shopping(l);
  if s1.id = s2.id and s1.status = 'ACTIVE' then report := report || E'ok: opakovaný štart nákupu vráti ten istý nákup\n';
  else report := report || E'FAIL: opakovaný štart\n'; fails := fails + 1; end if;

  res := public.add_item(l, 'Chlieb');
  if res ->> 'kind' = 'ITEM' then report := report || E'ok: B) nakupujúci pridáva rovno, nič neschvaľuje sám sebe\n';
  else report := report || 'FAIL: pravidlo B -> ' || res::text || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null;
  begin perform public.start_shopping(l); exception when others then err := sqlerrm; end;
  if err = 'SESSION_ALREADY_ACTIVE' then report := report || E'ok: dva súčasné nákupy jedného zoznamu sú nemožné\n';
  else report := report || 'FAIL: druhý nákup -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  res := public.add_item(l, 'Olivový olej', 1, 'ks', null, null, null, '11111111-1111-4111-8111-111111111111');
  res2 := public.add_item(l, 'Olivový olej', 1, 'ks', null, null, null, '11111111-1111-4111-8111-111111111111');
  req_id := (res ->> 'id')::uuid;
  select count(*) into n from public.addition_requests where client_op_id = '11111111-1111-4111-8111-111111111111';
  if res ->> 'kind' = 'REQUEST' and (res ->> 'shopper_id')::uuid = a then
    report := report || E'ok: C) iný člen počas nákupu -> vznikne žiadosť pre nakupujúceho\n';
  else report := report || 'FAIL: pravidlo C -> ' || res::text || E'\n'; fails := fails + 1; end if;
  if res2 ->> 'id' = res ->> 'id' and n = 1 then report := report || E'ok: dvojité odoslanie (zlý signál) vytvorí iba jednu žiadosť\n';
  else report := report || E'FAIL: idempotencia add_item\n'; fails := fails + 1; end if;

  err := null;
  begin perform public.accept_request(req_id); exception when others then err := sqlerrm; end;
  if err = 'FORBIDDEN' then report := report || E'ok: žiadosť nemôže schváliť niekto iný ako nakupujúci\n';
  else report := report || 'FAIL: cudzie schválenie -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- schválenie
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.shopping_list_items where list_id = l;
  res := public.accept_request(req_id);
  res2 := public.accept_request(req_id);
  select count(*) into n2 from public.shopping_list_items where list_id = l;
  if res ->> 'outcome' = 'ACCEPTED' and res2 ->> 'item_id' = res ->> 'item_id' and n2 = n + 1 then
    report := report || E'ok: schválenie vytvorí položku; dvojité schválenie nevytvorí duplikát\n';
  else report := report || 'FAIL: schválenie ' || res::text || ' / ' || res2::text || E'\n'; fails := fails + 1; end if;
  select added_by into item_id from public.shopping_list_items where id = (res ->> 'item_id')::uuid;
  if item_id = c then report := report || E'ok: pri schválenej položke je uvedené, kto ju chcel\n';
  else report := report || E'FAIL: added_by pri schválení\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- zamietnutie
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  req_id := (public.add_item(l, 'Čokoláda') ->> 'id')::uuid;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.shopping_list_items where list_id = l;
  res := public.reject_request(req_id);
  res2 := public.accept_request(req_id);
  select count(*) into n2 from public.shopping_list_items where list_id = l;
  if res ->> 'outcome' = 'REJECTED' and res2 ->> 'outcome' = 'REJECTED' and n2 = n then
    report := report || E'ok: zamietnutá žiadosť sa nedá dodatočne schváliť\n';
  else report := report || 'FAIL: zamietnutie ' || res::text || ' / ' || res2::text || E'\n'; fails := fails + 1; end if;
  select count(*) into n from public.addition_requests where id = req_id and status = 'REJECTED';
  if n = 1 then report := report || E'ok: zamietnutá žiadosť ostáva v histórii\n';
  else report := report || E'FAIL: história zamietnutia\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- nákupná položka
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select id into item_id from public.shopping_list_items where list_id = l and name = 'Mlieko';
  update public.shopping_list_items set status = 'PURCHASED' where id = item_id;
  select purchased_by::text into txt from public.shopping_list_items where id = item_id;
  if txt = c::text then report := report || E'ok: odškrtnutie zapíše, kto položku kúpil\n';
  else report := report || E'FAIL: purchased_by\n'; fails := fails + 1; end if;

  err := null;
  begin update public.shopping_list_items set household_id = hb where id = item_id;
  exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: položku nemožno presunúť do inej domácnosti\n';
  else report := report || 'FAIL: zmena household_id -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- pamäť kategórií
  update public.shopping_list_items set category_id = 'beverages' where id = item_id;
  res := public.add_item(l, '  MLIEKO ');
  -- (počas nákupu Anny je to žiadosť – kategória sa berie z pamäte aj tak)
  select category_id into txt from public.addition_requests where id = (res ->> 'id')::uuid;
  if txt = 'beverages' then report := report || E'ok: domácnosť si pamätá zmenenú kategóriu (aj bez diakritiky/veľkých písmen)\n';
  else report := report || 'FAIL: pamäť kategórií = ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  req_id := (res ->> 'id')::uuid;

  -- ---------------------------------------------------------------- koniec nákupu
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  s2 := public.end_shopping(s1.id);
  select status::text into txt from public.addition_requests where id = req_id;
  res := public.accept_request(req_id);
  if s2.status = 'ENDED' and txt = 'EXPIRED' and res ->> 'outcome' = 'EXPIRED' then
    report := report || E'ok: po skončení nákupu nevybavené žiadosti prepadnú a nič nepridajú\n';
  else report := report || 'FAIL: koniec nákupu ' || txt || ' / ' || res::text || E'\n'; fails := fails + 1; end if;
  select count(*) into n from public.shopping_list_items where list_id = l and status = 'PURCHASED';
  select count(*) into n2 from public.shopping_list_items where list_id = l and status = 'OPEN';
  if n = 1 and n2 = 2 then report := report || E'ok: kúpené aj nekúpené položky ostanú zachované\n';
  else report := report || format(E'FAIL: po nákupe kúpené=%s otvorené=%s\n', n, n2); fails := fails + 1; end if;

  -- ---------------------------------------------------------------- vypršanie
  s1 := public.start_shopping(l);
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  req_id := (public.add_item(l, 'Syr') ->> 'id')::uuid;
  execute 'reset role';
  update public.shopping_sessions set expires_at = now() - interval '1 second' where id = s1.id;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  res := public.accept_request(req_id);
  if res ->> 'outcome' = 'EXPIRED' then report := report || E'ok: žiadosť z vypršaného nákupu sa nedá schváliť\n';
  else report := report || 'FAIL: žiadosť po vypršaní -> ' || res::text || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  res := public.add_item(l, 'Maslo');
  select status::text into txt from public.shopping_sessions where id = s1.id;
  if res ->> 'kind' = 'ITEM' and txt = 'EXPIRED' then
    report := report || E'ok: po vypršaní nákupu sa položky znova pridávajú normálne\n';
  else report := report || 'FAIL: po vypršaní ' || res::text || ' ' || txt || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- bločky
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select * into rg from public.register_receipt(h, repeat('a', 64));
  rc1 := rg.receipt_id;
  if rc1 is not null and not rg.already_exists and rg.path like h::text || '/%' then
    report := report || E'ok: fotka bločku sa zaregistruje do priečinka domácnosti\n';
  else report := report || E'FAIL: register_receipt\n'; fails := fails + 1; end if;
  select * into rg from public.register_receipt(h, repeat('a', 64));
  if rg.already_exists and rg.receipt_id = rc1 then
    report := report || E'ok: tá istá fotka sa druhýkrát neprijme (duplicita)\n';
  else report := report || E'FAIL: duplicitná fotka prešla\n'; fails := fails + 1; end if;
  select * into rg from public.register_receipt(h, repeat('d', 64), 'pdf');
  if rg.path like h::text || '/%.pdf' and not rg.already_exists then
    report := report || E'ok: PDF doklad (faktúra) sa zaregistruje\n';
  else report := report || E'FAIL: PDF register_receipt\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.register_receipt(h, repeat('e', 64), 'exe'); exception when others then err := sqlerrm; end;
  if err = 'VALIDATION' then report := report || E'ok: iný typ súboru ako obrázok alebo PDF sa odmietne\n';
  else report := report || 'FAIL: register_receipt exe -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.save_receipt_extraction(rc1, '{}'::jsonb); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: používateľ nemôže sám zapísať výsledok čítania\n';
  else report := report || 'FAIL: save_receipt_extraction z prehliadača -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null;
  begin perform public.register_receipt(h, repeat('b', 64)); exception when others then err := sqlerrm; end;
  if err = 'FORBIDDEN' then report := report || E'ok: cudzí nenahrá bloček do cudzej domácnosti\n';
  else report := report || 'FAIL: cudzí register_receipt -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  select count(*) into n from public.receipts where id = rc1;
  if n = 0 then report := report || E'ok: cudzí nevidí bločky inej domácnosti\n';
  else report := report || E'FAIL: cudzí vidí bloček\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.confirm_receipt(rc1); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nepotvrdí bloček\n';
  else report := report || 'FAIL: cudzí confirm_receipt -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- výsledok čítania (volá server) – kontrola súčtu, dátumu, duplicít
  execute 'reset role';
  rrec := public.save_receipt_extraction(rc1, jsonb_build_object(
    'store_name', 'Lidl', 'purchased_on', '2026-09-13', 'total', 3.50,
    'items', jsonb_build_array(
      jsonb_build_object('name', 'Mlieko', 'line_total', 1.20, 'category_id', 'dairy_eggs'),
      jsonb_build_object('name', 'Chlieb', 'line_total', 2.30, 'category_id', 'neexistuje'))));
  select count(*) into n from public.receipt_items where receipt_id = rc1;
  if rrec.status = 'OK' and n = 2 and rrec.items_sum = 3.50 then
    report := report || E'ok: súčet sedí -> bloček je v poriadku\n';
  else report := report || 'FAIL: súčet sedí -> ' || rrec.status::text || E'\n'; fails := fails + 1; end if;
  select category_id into txt from public.receipt_items where receipt_id = rc1 and raw_name = 'Chlieb';
  if txt = 'other' then report := report || E'ok: neznáma kategória sa zmení na "other"\n';
  else report := report || 'FAIL: neznáma kategória -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;

  rrec := public.save_receipt_extraction(rc1, jsonb_build_object(
    'store_name', 'Lidl', 'purchased_on', '2026-09-13', 'total', 3.50,
    'items', jsonb_build_array(jsonb_build_object('name', 'Mlieko', 'line_total', 1.20, 'category_id', 'dairy_eggs'))));
  select count(*) into n from public.receipt_items where receipt_id = rc1;
  if rrec.status = 'NEEDS_REVIEW' and rrec.review_reason = 'TOTAL_MISMATCH' and n = 1 then
    report := report || E'ok: súčet nesedí -> kontrola; opakované čítanie nahradí položky\n';
  else report := report || 'FAIL: nezhoda súčtu -> ' || rrec.status::text || ' ' || coalesce(rrec.review_reason, '-') || ' ' || n || E'\n'; fails := fails + 1; end if;

  rrec := public.save_receipt_extraction(rc1, jsonb_build_object(
    'store_name', 'Lidl', 'purchased_on', '2031-01-01', 'total', 1.20,
    'items', jsonb_build_array(jsonb_build_object('name', 'Mlieko', 'line_total', 1.20, 'category_id', 'dairy_eggs'))));
  if rrec.review_reason = 'DATE_SUSPECT' then report := report || E'ok: dátum v budúcnosti -> kontrola\n';
  else report := report || 'FAIL: dátum v budúcnosti -> ' || coalesce(rrec.review_reason, 'OK') || E'\n'; fails := fails + 1; end if;

  rrec := public.save_receipt_extraction(rc1, jsonb_build_object(
    'store_name', 'Lidl', 'purchased_on', (current_date - 700)::text, 'total', 1.20,
    'items', jsonb_build_array(jsonb_build_object('name', 'Mlieko', 'line_total', 1.20, 'category_id', 'dairy_eggs'))));
  if rrec.review_reason = 'DATE_SUSPECT' then report := report || E'ok: dátum starší ako 18 mesiacov -> kontrola\n';
  else report := report || 'FAIL: starý dátum -> ' || coalesce(rrec.review_reason, 'OK') || E'\n'; fails := fails + 1; end if;

  rrec := public.save_receipt_extraction(rc1, jsonb_build_object(
    'store_name', 'Lidl', 'purchased_on', '2026-09-13', 'total', 1.20,
    'items', jsonb_build_array(jsonb_build_object('name', 'Mlieko', 'line_total', 1.20, 'category_id', 'dairy_eggs'))));
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select * into rg from public.register_receipt(h, repeat('c', 64));
  rc2 := rg.receipt_id;
  execute 'reset role';
  rrec := public.save_receipt_extraction(rc2, jsonb_build_object(
    'store_name', 'LIDL', 'purchased_on', '2026-09-13', 'total', 1.20,
    'items', jsonb_build_array(jsonb_build_object('name', 'Mlieko', 'line_total', 1.20, 'category_id', 'dairy_eggs'))));
  if rrec.review_reason = 'POSSIBLE_DUPLICATE' and rrec.duplicate_of = rc1 then
    report := report || E'ok: rovnaký obchod, dátum a suma -> podozrenie na duplicitu\n';
  else report := report || 'FAIL: duplicita -> ' || coalesce(rrec.review_reason, 'OK') || E'\n'; fails := fails + 1; end if;

  -- člen potvrdí, cudzí nemôže upravovať ani mazať
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.confirm_receipt(rc2);
  select status::text into txt from public.receipts where id = rc2;
  if txt = 'OK' then report := report || E'ok: člen domácnosti potvrdí bloček po kontrole\n';
  else report := report || 'FAIL: confirm_receipt -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  update public.receipts set total = 9.99 where id = rc2;
  select * into rrec from public.receipts where id = rc2;
  if rrec.total = 9.99 then report := report || E'ok: člen opraví sumu bločku\n';
  else report := report || E'FAIL: oprava sumy\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.receipts set total = 0 where id = rc2;
  get diagnostics n = row_count;
  delete from public.receipts where id = rc2;
  get diagnostics n2 = row_count;
  if n = 0 and n2 = 0 then report := report || E'ok: cudzí nemôže upraviť ani zmazať cudzí bloček\n';
  else report := report || 'FAIL: cudzí upravil/zmazal ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  delete from public.receipts where id = rc2;
  get diagnostics n = row_count;
  select count(*) into n2 from public.receipt_items where receipt_id = rc2;
  if n = 1 and n2 = 0 then report := report || E'ok: člen zmaže bloček aj s položkami\n';
  else report := report || 'FAIL: mazanie bločku ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;

  -- ------------------------------------------------- viac strán, spájanie
  -- (vyžaduje migrácie 17 a 18; člen C je stále prihlásený)
  select * into rg from public.register_receipt_page(rc1, repeat('1', 64), 'png');
  select count(*) into n from public.receipt_pages where receipt_id = rc1;
  if not rg.already_exists and n = 2 and rg.path like h::text || '/%.png' then
    report := report || E'ok: k bločku sa dá pridať ďalšia strana\n';
  else report := report || 'FAIL: register_receipt_page ' || n || E'\n'; fails := fails + 1; end if;
  select * into rg from public.register_receipt_page(rc1, repeat('1', 64), 'png');
  if rg.already_exists and rg.owner_receipt_id = rc1 then
    report := report || E'ok: tá istá strana sa nepridá dvakrát\n';
  else report := report || E'FAIL: duplicitná strana prešla\n'; fails := fails + 1; end if;

  select * into rg from public.register_receipt(h, repeat('2', 64));
  rc2 := rg.receipt_id;
  select * into rg from public.register_receipt(h, repeat('3', 64));
  perform public.merge_receipts(array[rc2, rg.receipt_id]);
  select count(*) into n from public.receipt_pages where receipt_id = rc2;
  select count(*) into n2 from public.receipts where id = rg.receipt_id;
  select status::text into txt from public.receipts where id = rc2;
  if n = 2 and n2 = 0 and txt = 'PROCESSING' then
    report := report || E'ok: spojenie dvoch dokladov dá jeden s dvoma stranami\n';
  else report := report || 'FAIL: merge_receipts ' || n || '/' || n2 || '/' || coalesce(txt, '-') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.merge_receipts(array[rc2]); exception when others then err := sqlerrm; end;
  if err = 'VALIDATION' then report := report || E'ok: spojiť sa dá najmenej dva doklady\n';
  else report := report || 'FAIL: merge jeden doklad -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ručne zadaný obchod prepočíta store_key
  update public.receipts set store_name = 'Tesco' where id = rc2;
  select store_key into txt from public.receipts where id = rc2;
  if txt = public.name_key('Tesco') then report := report || E'ok: ručne zadaný obchod prepočíta store_key\n';
  else report := report || 'FAIL: store_key -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;

  -- doklad bez obchodu ide na kontrolu
  execute 'reset role';
  rrec := public.save_receipt_extraction(rc2, jsonb_build_object(
    'store_name', null, 'purchased_on', '2026-09-20', 'total', 1.20,
    'items', jsonb_build_array(jsonb_build_object('name', 'Mlieko', 'line_total', 1.20, 'category_id', 'dairy_eggs'))));
  if rrec.review_reason = 'STORE_MISSING' then report := report || E'ok: chýbajúci obchod -> kontrola\n';
  else report := report || 'FAIL: STORE_MISSING -> ' || coalesce(rrec.review_reason, 'OK') || E'\n'; fails := fails + 1; end if;

  -- ručné doplnenie obchodu uzavrie kontrolu; úprava a mazanie položiek (migrácia 19)
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  update public.receipts set store_name = 'Tesco' where id = rc2;
  select status::text into txt from public.receipts where id = rc2;
  if txt = 'OK' then report := report || E'ok: doplnený obchod uzavrie kontrolu sám\n';
  else report := report || 'FAIL: auto-uzavretie -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  rrec := public.save_receipt_item(rc2, null, 'Chlieb', 2.00, 1, 0, 'bakery');
  select id into item_id from public.receipt_items where receipt_id = rc2 and raw_name = 'Chlieb';
  if rrec.items_sum = 3.20 and item_id is not null then report := report || E'ok: člen pridá položku, súčet sa prepočíta\n';
  else report := report || 'FAIL: save_receipt_item -> ' || coalesce(rrec.items_sum::text, 'null') || E'\n'; fails := fails + 1; end if;
  rrec := public.save_receipt_item(rc2, item_id, 'Chlieb celozrnný', 2.50, 1, 0, 'bakery');
  if rrec.items_sum = 3.70 then report := report || E'ok: člen zmení cenu položky\n';
  else report := report || 'FAIL: zmena položky -> ' || coalesce(rrec.items_sum::text, 'null') || E'\n'; fails := fails + 1; end if;
  rrec := public.remove_receipt_item(item_id);
  if rrec.items_sum = 1.20 then report := report || E'ok: člen zmaže položku, súčet sa prepočíta\n';
  else report := report || 'FAIL: remove_receipt_item -> ' || coalesce(rrec.items_sum::text, 'null') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.save_receipt_item(rc2, null, '  ', 1); exception when others then err := sqlerrm; end;
  if err = 'VALIDATION' then report := report || E'ok: položka bez názvu sa odmietne\n';
  else report := report || 'FAIL: prázdny názov -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';

  -- cudzí nespojí ani nepridá stranu
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null;
  begin perform public.register_receipt_page(rc1, repeat('4', 64)); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nepridá stranu k cudziemu bločku\n';
  else report := report || 'FAIL: cudzia strana -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.save_receipt_item(rc2, null, 'Cudzia', 1); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nepridá položku k cudziemu dokladu\n';
  else report := report || 'FAIL: cudzia položka -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.merge_receipts(array[rc1, rc2]); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nespojí cudzie doklady\n';
  else report := report || 'FAIL: cudzí merge -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ------------------------------------------------- analytika (migrácia 20)
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.receipt_items where household_id = h and product_id is null;
  if n = 0 then report := report || E'ok: každá položka bločku má produkt\n';
  else report := report || 'FAIL: položky bez produktu ' || n || E'\n'; fails := fails + 1; end if;
  res := public.analytics_overview(h, '2020-01-01', current_date, '2019-01-01', '2019-12-31', 'all');
  if (res ->> 'total')::numeric > 0
     and abs((select coalesce(sum((x ->> 'amount')::numeric), 0) from jsonb_array_elements(res -> 'categories') x)
             - (res ->> 'total')::numeric) < 0.01 then
    report := report || E'ok: prehľad – kategórie spolu dajú celkovú sumu\n';
  else report := report || 'FAIL: prehľad ' || left(res::text, 200) || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null;
  begin perform public.analytics_overview(h, '2020-01-01', current_date, '2019-01-01', '2019-12-31'); exception when others then err := sqlerrm; end;
  if err = 'FORBIDDEN' then report := report || E'ok: cudzí nevidí prehľady inej domácnosti\n';
  else report := report || 'FAIL: cudzí prehľad -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  select count(*) into n from public.products where household_id = h;
  if n = 0 then report := report || E'ok: cudzí nevidí produkty inej domácnosti\n';
  else report := report || E'FAIL: cudzí vidí produkty\n'; fails := fails + 1; end if;
  execute 'reset role';

  -- ------------------------------------------------- rodinné financie (migrácia 21)
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.add_manual_expense(h, 'Nájom', current_date, 650, 'housing');
  select count(*) into n from public.receipts where household_id = h and origin = 'MANUAL' and category_id = 'housing';
  if n = 1 then report := report || E'ok: ručný výdavok s kategóriou\n';
  else report := report || E'FAIL: ručný výdavok\n'; fails := fails + 1; end if;
  n := public.import_bank_payments(h, jsonb_build_array(jsonb_build_object(
    'date', current_date, 'amount', 45.5, 'merchant', 'OMV', 'category_id', 'fuel', 'ref', 'test:1')));
  n2 := public.import_bank_payments(h, jsonb_build_array(jsonb_build_object(
    'date', current_date, 'amount', 45.5, 'merchant', 'OMV', 'category_id', 'fuel', 'ref', 'test:1')));
  if n = 1 and n2 = 0 then report := report || E'ok: platba z výpisu sa pridá raz, opakovaný import ju nezdvojí\n';
  else report := report || 'FAIL: import výpisu ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;
  res := public.analytics_overview(h, '2020-01-01', current_date, '2019-01-01', '2019-12-31', 'all');
  if abs((select coalesce(sum((x ->> 'amount')::numeric), 0) from jsonb_array_elements(res -> 'categories') x)
         - (res ->> 'total')::numeric) < 0.01 then
    report := report || E'ok: aj s platbami bez bločku dajú kategórie celkovú sumu\n';
  else report := report || E'FAIL: súčet kategórií s platbami\n'; fails := fails + 1; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null;
  begin perform public.add_manual_expense(h, 'X', current_date, 1, 'housing'); exception when others then err := sqlerrm; end;
  if err = 'FORBIDDEN' then report := report || E'ok: cudzí nepridá výdavok do cudzej domácnosti\n';
  else report := report || 'FAIL: cudzí výdavok -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';

  -- ------------------------------------------------- nákup v3 (migrácia 22)
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.shopping_lists (household_id, name) values (h, 'Test v3') returning id into lb;
  perform public.add_item(lb, 'Banány', 3);
  perform public.add_item(lb, 'banány', 1, null, 'zrelé');  -- s poznámkou ostane samostatný riadok (inak by sa pripočítal)
  perform public.add_item(lb, 'Rožok', 6);
  -- vlastná položka sa pripočíta k rovnakej vlastnej (migrácia 20261215120000): dvojité ťuknutie = jeden riadok
  res := public.add_item(lb, 'rožok', 2);
  select count(*), max(quantity) into n, num from public.shopping_list_items where list_id = lb and public.name_key(name) = 'rozok';
  if res ->> 'merged' = 'true' and (res ->> 'quantity')::numeric = 8 and n = 1 and num = 8 then
    report := report || E'ok: rovnaká vlastná položka sa pripočíta (6 + 2 = 8 ks, jeden riadok)\n';
  else report := report || 'FAIL: spájanie vlastnej položky -> ' || res::text || ' riadkov=' || n || E'\n'; fails := fails + 1; end if;
  perform public.add_item(lb, 'Rožok', 1, null, 'celozrnné');
  select count(*) into n from public.shopping_list_items where list_id = lb and public.name_key(name) = 'rozok';
  if n = 2 then report := report || E'ok: pridanie s poznámkou = samostatný riadok\n';
  else report := report || 'FAIL: rožky riadkov = ' || n || E' (čakané 2)\n'; fails := fails + 1; end if;
  -- iný tvar slova = ten istý výrobok (public.item_key, migrácia 20261215140000) – rovnako ako appka
  res := public.add_item(lb, 'rožky', 1);
  select count(*) into n from public.shopping_list_items where list_id = lb and public.name_key(name) = 'rozok';
  if res ->> 'merged' = 'true' and (res ->> 'quantity')::numeric = 9 and n = 2 then
    report := report || E'ok: „rožky“ sa pripočítajú k „Rožok“ (8 + 1 = 9 ks)\n';
  else report := report || 'FAIL: tvar slova -> ' || res::text || ' riadkov=' || n || E'\n'; fails := fails + 1; end if;
  -- gramy a kilá sa sčítajú v jednotke riadku
  perform public.add_item(lb, 'Zemiaky', 500, 'g');
  res := public.add_item(lb, 'zemiaky', 1, 'kg');
  if res ->> 'merged' = 'true' and (res ->> 'quantity')::numeric = 1500 and res ->> 'unit' = 'g' and (res ->> 'added')::numeric = 1000 then
    report := report || E'ok: 500 g + 1 kg = 1500 g v jednom riadku, „added“ v jednotke riadku\n';
  else report := report || 'FAIL: gramy + kilá -> ' || res::text || E'\n'; fails := fails + 1; end if;
  -- „pre mňa“ je jedno množstvo v jednej jednotke (migrácia 20261215160000): kus namiesto gramov ich nahradí
  res := public.add_item(lb, 'zemiaky', 2);
  select count(*) into n from public.shopping_list_items where list_id = lb and public.item_key(name) = 'zemiak';
  if res ->> 'replaced' = 'true' and (res ->> 'quantity')::numeric = 2 and res ->> 'unit' is null
     and (res ->> 'prev_quantity')::numeric = 1500 and res ->> 'prev_unit' = 'g' and n = 1 then
    report := report || E'ok: 2 ks namiesto 1500 g – jeden riadok, appka dostane pôvodné množstvo na Vrátiť\n';
  else report := report || 'FAIL: iná jednotka -> ' || res::text || ' riadkov=' || n || E'\n'; fails := fails + 1; end if;
  res := public.add_item(lb, 'Vajcia', 2);
  execute 'reset role';
  update public.shopping_list_items set recipe_keys = array['palacinky'] where id = (res ->> 'id')::uuid;
  execute 'set local role authenticated';
  res := public.add_item(lb, 'vajcia', 1);
  select count(*) into n from public.shopping_list_items where list_id = lb and public.name_key(name) = 'vajcia';
  if res ->> 'merged' is null and n = 2 then report := report || E'ok: surovina z receptu sa s vlastnou položkou nespája (súčet ukáže nákup)\n';
  else report := report || 'FAIL: recept + vlastná -> ' || res::text || ' riadkov=' || n || E'\n'; fails := fails + 1; end if;
  select times into n from public.frequent_items(h) where public.name_key(name) = 'banany';
  if n >= 2 then report := report || E'ok: najčastejšie položky zrátajú rovnaký produkt spolu\n';
  else report := report || 'FAIL: frequent_items banány = ' || coalesce(n::text, 'null') || E'\n'; fails := fails + 1; end if;
  insert into public.favorite_tiles (household_id, label, item_name) values (h, 'Banány pre malého', 'Banány');
  s1 := public.start_shopping(lb);

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.favorite_tiles;
  if n = 0 then report := report || E'ok: obľúbené dlaždice vidí iba ich majiteľ\n';
  else report := report || E'FAIL: cudzie dlaždice viditeľné\n'; fails := fails + 1; end if;
  res := public.add_item(lb, 'Kefír', 2, null, 'ten zelený');
  req_id := (res ->> 'id')::uuid;
  err := null;
  begin perform public.reply_request(req_id, 'ja odpovedám sám sebe'); exception when others then err := sqlerrm; end;
  if err = 'FORBIDDEN' then report := report || E'ok: na žiadosť odpovedá iba nakupujúci\n';
  else report := report || 'FAIL: žiadateľ odpovedal -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.reply_request(req_id, 'Beriem, ale iba jeden');
  select response_note into txt from public.addition_requests where id = req_id;
  if txt = 'Beriem, ale iba jeden' then report := report || E'ok: nakupujúci pošle odpoveď na žiadosť\n';
  else report := report || E'FAIL: odpoveď sa neuložila\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.reply_request(req_id, '   '); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: prázdna odpoveď sa neuloží\n';
  else report := report || 'FAIL: prázdna odpoveď -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  -- Ochutnávač (migrácia 34): „Chcem“ len za seba
  insert into public.recipe_likes (household_id, recipe_key) values (h, 'segedin');
  err := null; begin insert into public.recipe_likes (household_id, user_id, recipe_key) values (h, a, 'x'); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: „Chcem“ sa nedá dať za iného člena\n';
  else report := report || 'FAIL: recipe_likes za iného -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  -- plán týždňa: naplánovanie bez zoznamu, viac jedál na jeden deň (31. 12. 2026), ten istý recept čaká len raz
  res := public.plan_recipes(h, null, null, '[]', jsonb_build_array(jsonb_build_object('key', 'kari', 'name', 'Kuracie na kari', 'portions', 4, 'day', (current_date + 3)::text, 'meal', 'lunch')));
  res := public.plan_recipes(h, null, null, '[]', jsonb_build_array(jsonb_build_object('key', 'rizoto', 'name', 'Kuracie rizoto', 'portions', 4, 'day', (current_date + 3)::text, 'meal', 'nezmysel')));
  select count(*), string_agg(recipe_key || ':' || coalesce(meal, '-'), ',' order by recipe_key) into n, txt
    from public.recipe_plans where household_id = h and status = 'PENDING' and planned_on = current_date + 3;
  if res->>'list_id' is null and n = 2 and txt = 'kari:lunch,rizoto:-' then report := report || E'ok: plán týždňa – viac jedál na deň, bez zoznamu, neznáme jedlo dňa sa neuloží\n';
  else report := report || 'FAIL: plán dňa ' || res::text || ' ' || n || ' ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  res := public.plan_recipes(h, null, null, '[]', jsonb_build_array(jsonb_build_object('key', 'kari', 'name', 'Kuracie na kari', 'portions', 4, 'day', (current_date + 4)::text, 'meal', 'dinner')));
  select count(*), string_agg(planned_on::text || meal, ',') into n, txt from public.recipe_plans where household_id = h and status = 'PENDING' and recipe_key = 'kari';
  if n = 1 and txt = (current_date + 4)::text || 'dinner' then report := report || E'ok: presunutý recept čaká v pláne len raz\n';
  else report := report || 'FAIL: presun receptu ' || n || ' ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.plan_recipes(h, null, null, '[{"name":"Mlieko"}]', '[]'); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: suroviny bez zoznamu sa odmietnu\n';
  else report := report || 'FAIL: položky bez zoznamu -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  perform public.end_shopping(s1.id);

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null;
  begin perform public.reply_request(req_id, 'cudzí'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí neodpovie na cudziu žiadosť\n';
  else report := report || 'FAIL: cudzí reply -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin insert into public.favorite_tiles (household_id, label, item_name) values (h, 'X', 'X'); exception when others then err := sqlerrm; end;
  if err is not null then report := report || E'ok: cudzí nevloží dlaždicu do cudzej domácnosti\n';
  else report := report || E'FAIL: cudzia dlaždica prešla\n'; fails := fails + 1; end if;
  select count(*) into n from public.frequent_items(h);
  if n = 0 then report := report || E'ok: cudzí nevidí najčastejšie položky inej domácnosti\n';
  else report := report || E'FAIL: frequent_items cudzej domácnosti\n'; fails := fails + 1; end if;

  -- ------------------------------------------------- nákupy, súkromné zoznamy, doklad k nákupu (migrácia 23)
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.shopping_lists (household_id, name, is_private) values (h, 'Darček', true) returning id into lp;
  perform public.add_item(lp, 'Prekvapenie');
  insert into public.shopping_lists (household_id, name, planned_for, note) values (h, 'Lidl test', current_date, 'po práci') returning id into ls;
  perform public.add_item(ls, 'Kaiserka natural', 4);
  perform public.add_item(ls, 'Bio jogurt', 2);
  perform public.add_item(ls, 'Banány', 3);

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.shopping_lists where id = lp;
  select count(*) into n2 from public.shopping_list_items where list_id = lp;
  if n = 0 and n2 = 0 then report := report || E'ok: súkromný zoznam ani jeho položky druhý člen nevidí\n';
  else report := report || E'FAIL: súkromný zoznam viditeľný\n'; fails := fails + 1; end if;
  err := null; begin perform public.add_item(lp, 'Vniknutie'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: do súkromného zoznamu druhý člen nepridá\n';
  else report := report || 'FAIL: add_item súkromný -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.start_shopping(lp); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: súkromný zoznam druhý člen nenakupuje\n';
  else report := report || 'FAIL: start súkromný -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  update public.shopping_list_items set status = 'PURCHASED' where list_id = lp;
  get diagnostics n = row_count;
  if n = 0 then report := report || E'ok: položky súkromného zoznamu druhý člen nezmení\n';
  else report := report || E'FAIL: zmena súkromných položiek\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  s1 := public.start_shopping(ls);
  update public.shopping_list_items set status = 'PURCHASED' where list_id = ls and name <> 'Banány';
  perform public.end_shopping(s1.id);
  select completed_at into t from public.shopping_lists where id = ls;
  if t is null then report := report || E'ok: s nekúpenou položkou nákup ostane rozpracovaný\n';
  else report := report || E'FAIL: predčasne v histórii\n'; fails := fails + 1; end if;
  s1 := public.start_shopping(ls);
  update public.shopping_list_items set status = 'PURCHASED' where list_id = ls;
  perform public.end_shopping(s1.id);
  select completed_at into t from public.shopping_lists where id = ls;
  if t is not null then report := report || E'ok: všetko kúpené -> nákup ide do histórie\n';
  else report := report || E'FAIL: neuložil sa do histórie\n'; fails := fails + 1; end if;
  perform public.set_receipt_later(ls);

  select * into rg from public.register_receipt(h, repeat('9', 64));
  rc1 := rg.receipt_id;
  execute 'reset role';
  rrec := public.save_receipt_extraction(rc1, jsonb_build_object(
    'store_name', 'LIDL Slovenská republika', 'purchased_on', current_date::text, 'total', 6.10,
    'items', jsonb_build_array(
      jsonb_build_object('name', 'KAISERKA NAT. 4X', 'line_total', 1.20, 'category_id', 'bakery'),
      jsonb_build_object('name', 'JOGURT BIO BIELY', 'line_total', 1.40, 'category_id', 'dairy_eggs'),
      jsonb_build_object('name', 'BANANY', 'line_total', 1.50, 'category_id', 'produce'),
      jsonb_build_object('name', 'PIVO', 'line_total', 2.00, 'category_id', 'alcohol'))));
  select list_id::text into txt from public.receipts where id = rc1;
  if txt = ls::text then report := report || E'ok: samostatne nahratý bloček sa sám priradí k nákupu bez dokladu\n';
  else report := report || 'FAIL: auto-match -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  -- meranie presnosti odhadu (migrácia 20261213130000): odhad pri začatí nákupu vs. spárované riadky bločku
  perform public.save_list_estimate(ls, 5.30, 4.60, 6.20, 4, 5, '[
    {"n":"Banány","q":1,"u":"kg","v":1.40,"p":[]},
    {"n":"Jogurt biely","q":1,"u":"ks","v":1.20,"p":["nie-je-id"]},
    {"n":"Pivo","q":1,"u":"ks","v":1.50},
    {"n":"Mlieko","q":1,"u":"l","v":1.20},
    {"n":"Soľ","q":1,"u":"ks","v":null}]'::jsonb);
  res := public.estimate_accuracy(h);
  select count(*) into n from jsonb_array_elements(res) x
   where x->>'list_id' = ls::text and (x->>'est')::numeric = 4.10 and (x->>'act')::numeric = 4.90
     and (x->>'missing')::numeric = 1.20 and (x->>'off_list')::numeric = 1.20 and (x->>'matched')::int = 3;
  if n = 1 then report := report || E'ok: odhad z nákupu sa porovná len so spárovanými riadkami bločku, zvyšok je „mimo zoznamu“\n';
  else report := report || 'FAIL: estimate_accuracy ' || coalesce(res::text, 'null') || E'\n'; fails := fails + 1; end if;
  perform public.save_list_estimate(ls, 6.00, null, null, 4, 5, '[]'::jsonb);
  select count(*) into n from public.list_estimates where list_id = ls and total = 6.00;
  select count(*) into n2 from public.list_estimates where list_id = ls;
  if n = 1 and n2 = 1 then report := report || E'ok: ďalšie začatie nákupu odhad prepíše (jeden na zoznam)\n';
  else report := report || E'FAIL: prepísanie odhadu\n'; fails := fails + 1; end if;
  err := null; begin perform public.save_list_estimate(ls, 1, null, null, 6, 5, '[]'::jsonb); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: nezmyselný odhad sa neuloží\n';
  else report := report || 'FAIL: save_list_estimate zlý vstup -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin update public.list_estimates set total = 0 where list_id = ls; exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: uložený odhad nemožno meniť priamo\n';
  else report := report || 'FAIL: priamy zápis odhadu -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  err := null; begin perform public.save_list_estimate(ls, 1, null, null, 0, 0, '[]'::jsonb); exception when others then err := sqlerrm; end;
  select count(*) into n from public.list_estimates where list_id = ls;
  txt := null; begin perform public.estimate_accuracy(h); exception when others then txt := sqlerrm; end;
  if err = 'NOT_FOUND' and txt = 'NOT_FOUND' and n = 0 then report := report || E'ok: cudzí odhad nezapíše ani nevidí presnosť cudzej domácnosti\n';
  else report := report || 'FAIL: cudzí odhad -> ' || coalesce(err, 'prešlo') || ' / ' || coalesce(txt, 'prešlo') || ' / ' || n || E'\n'; fails := fails + 1; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

  -- ---------------------------------------------------------------- suma nákupu bez bločku (migrácia 20261230150000)
  err := null; begin perform public.add_trip_expense(ls, 12.5); exception when others then err := sqlerrm; end;
  if err = 'VALIDATION' then report := report || E'ok: nákup s bločkom neprijme ručnú sumu\n';
  else report := report || 'FAIL: suma k nákupu s bločkom -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  insert into public.shopping_lists (household_id, name) values (h, 'Suma bez bločku') returning id into te;
  perform public.add_item(te, 'Rohlíky');
  err := null; begin perform public.add_trip_expense(te, 12.5); exception when others then err := sqlerrm; end;
  if err = 'VALIDATION' then report := report || E'ok: sumu nemožno zadať k neukončenému nákupu\n';
  else report := report || 'FAIL: suma k otvorenému nákupu -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  s1 := public.start_shopping(te);
  update public.shopping_list_items set status = 'PURCHASED' where list_id = te;
  perform public.end_shopping(s1.id);
  rc2 := public.add_trip_expense(te, 12.5, 'Lidl');
  select count(*) into n from public.receipts r join public.shopping_lists x on x.receipt_id = r.id
   where x.id = te and x.receipt_state = 'ATTACHED' and r.id = rc2 and r.origin = 'MANUAL' and r.status = 'OK'
     and r.total = 12.5 and r.store_name = 'Lidl' and r.list_id is null;
  if n = 1 then report := report || E'ok: suma bez bločku je pri nákupe a počíta sa ako ručný výdavok\n';
  else report := report || E'FAIL: add_trip_expense\n'; fails := fails + 1; end if;
  rt := public.add_trip_expense(te, 13, 'Lidl');
  select total into num from public.receipts where id = rc2;
  if rt = rc2 and num = 13 then
    report := report || E'ok: oprava sumy nezaloží druhý výdavok\n';
  else report := report || E'FAIL: oprava sumy\n'; fails := fails + 1; end if;
  err := null; begin perform public.add_trip_expense(te, 0); exception when others then err := sqlerrm; end;
  if err = 'VALIDATION' then report := report || E'ok: nulová suma sa neuloží\n';
  else report := report || 'FAIL: nulová suma -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  err := null; begin perform public.add_trip_expense(te, 5); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzia domácnosť sumu nezadá\n';
  else report := report || 'FAIL: cudzia suma -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  -- bloček sa našiel: nahradí ručnú sumu, v súčtoch je len raz
  select receipt_id into rt from public.register_receipt(h, repeat('8', 64));
  perform public.attach_receipt_to_list(rt, te);
  select count(*) into n from public.receipts where id = rc2 and status = 'FAILED' and duplicate_of = rt;
  select count(*) into n2 from public.shopping_lists where id = te and receipt_id = rt and receipt_state = 'ATTACHED';
  if n = 1 and n2 = 1 then report := report || E'ok: skutočný bloček nahradí ručnú sumu (nič sa nezapočíta dvakrát)\n';
  else report := report || E'FAIL: nahradenie ručnej sumy\n'; fails := fails + 1; end if;
  execute 'reset role';
  update public.shopping_lists set receipt_id = null where id = te;  -- to isté spraví databáza pri zmazaní dokladu
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select receipt_state into txt from public.shopping_lists where id = te;
  if txt = 'LATER' then report := report || E'ok: po zmazaní dokladu nákup znova čaká na bloček\n';
  else report := report || 'FAIL: stav po zmazaní dokladu -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;

  perform public.add_item(ls, 'Zabudnuté mlieko');
  select completed_at into t from public.shopping_lists where id = ls;
  if t is null then report := report || E'ok: pridanie položky vráti nákup z histórie\n';
  else report := report || E'FAIL: ostal v histórii\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- Nemali, čas, koniec nákupu, kúpim inde
  update public.shopping_lists set planned_time = '17:30' where id = ls;
  select planned_time::text into txt from public.shopping_lists where id = ls;
  if txt = '17:30:00' then report := report || E'ok: čas nákupu sa dá uložiť\n';
  else report := report || 'FAIL: čas nákupu -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  perform public.add_item(ls, 'Chlieb');
  perform public.add_item(ls, 'Maslo');
  s1 := public.start_shopping(ls);
  update public.shopping_list_items set status = 'UNAVAILABLE' where list_id = ls and name = 'Chlieb';
  select count(*) into n from public.shopping_list_items where list_id = ls and name = 'Chlieb' and purchased_by = a and purchased_at is not null;
  if n = 1 then report := report || E'ok: „Nemali“ zapamätá, kto a kedy položku vybavil\n';
  else report := report || E'FAIL: Nemali bez záznamu\n'; fails := fails + 1; end if;
  update public.shopping_list_items set status = 'PURCHASED' where list_id = ls and name = 'Zabudnuté mlieko';
  nl := public.finish_shopping(s1.id, 'MOVE');
  select count(*) into n from public.shopping_list_items where list_id = nl and name = 'Maslo' and status = 'OPEN';
  select completed_at into t from public.shopping_lists where id = ls;
  if nl is not null and n = 1 and t is not null then report := report || E'ok: koniec nákupu presunie nekúpené na zajtra a nákup ide do histórie\n';
  else report := report || E'FAIL: finish_shopping MOVE\n'; fails := fails + 1; end if;
  select count(*) into n from public.shopping_list_items where list_id = ls and name = 'Chlieb' and status = 'UNAVAILABLE';
  if n = 1 then report := report || E'ok: položka „Nemali“ ostane v histórii nákupu\n';
  else report := report || E'FAIL: Nemali sa stratilo\n'; fails := fails + 1; end if;
  select count(*) into n from public.shopping_list_items where list_id = nl and name = 'Chlieb' and status = 'OPEN';
  if n = 1 then report := report || E'ok: „Nemali“ pokračuje aj v zozname na budúce (migrácia 32)\n';
  else report := report || E'FAIL: Nemali nie je v pokračujúcom zozname\n'; fails := fails + 1; end if;
  select id into it2 from public.shopping_list_items where list_id = nl and name = 'Maslo';
  nl2 := public.move_item(it2, null, 'Na neskôr');
  select count(*) into n from public.shopping_list_items where id = it2 and list_id = nl2;
  if nl2 is not null and nl2 <> nl and n = 1 then report := report || E'ok: kúpim inde presunie položku do nového zoznamu\n';
  else report := report || E'FAIL: move_item nový zoznam\n'; fails := fails + 1; end if;
  perform public.move_item(it2, nl);
  select count(*) into n from public.shopping_list_items where id = it2 and list_id = nl;
  if n = 1 then report := report || E'ok: kúpim inde presunie položku do existujúceho zoznamu\n';
  else report := report || E'FAIL: move_item existujúci zoznam\n'; fails := fails + 1; end if;
  err := null; begin perform public.finish_shopping(s1.id, 'DROP'); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: neznáma voľba pri konci nákupu sa odmietne\n';
  else report := report || 'FAIL: finish_shopping DROP -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  select id into lb from public.shopping_lists where household_id = hb limit 1;  -- zoznam Borisovej domácnosti
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.move_item(it2, lb); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nepresunie položku z cudzej domácnosti\n';
  else report := report || 'FAIL: cudzí move_item -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.move_item(it2, lb); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: položku nejde presunúť do cudzej domácnosti\n';
  else report := report || 'FAIL: move_item do cudzej -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- obchod zoznamu, spojenie zoznamov (migrácia 20261210120000)
  insert into public.shopping_lists (household_id, name, store_key, planned_for) values (h, 'Lidl', 'lidl', current_date) returning id into m1;
  insert into public.shopping_lists (household_id, name, planned_for) values (h, 'Víkend', current_date) returning id into m2;
  update public.shopping_lists set store_key = 'lidl' where id = m2;
  select store_key into txt from public.shopping_lists where id = m2;
  if txt = 'lidl' then report := report || E'ok: obchod zoznamu sa dá uložiť aj zmeniť\n';
  else report := report || 'FAIL: store_key -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  err := null; begin update public.shopping_lists set store_key = 'Lidl Bratislava' where id = m2; exception when others then err := sqlerrm; end;
  if err like '%check%' then report := report || E'ok: neplatný kľúč obchodu sa odmietne\n';
  else report := report || 'FAIL: neplatný store_key -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  perform public.add_item(m1, 'Cibuľa');
  perform public.add_item(m2, 'Hrozno');
  perform public.add_item(m2, 'Cesnak');
  update public.shopping_list_items set status = 'PURCHASED' where list_id = m2 and name = 'Cesnak';
  execute 'reset role';
  insert into public.recipe_plans (household_id, recipe_key, recipe_name, portions, list_id, created_by) values (h, 'pizza', 'Domáca pizza', 2, m2, a) returning id into pid;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  mres := public.merge_lists(m1, array[m2]);
  select count(*) into n from public.shopping_list_items where list_id = m1 and status = 'OPEN';
  select count(*) into n2 from public.shopping_list_items where list_id = m2 and name = 'Cesnak' and status = 'PURCHASED';
  if n = 2 and n2 = 1 and (select is_archived from public.shopping_lists where id = m2)
     and (select list_id from public.recipe_plans where id = pid) = m1 then
    report := report || E'ok: spojenie presunie otvorené položky a recepty, kúpené ostanú, zdroj sa archivuje\n';
  else report := report || 'FAIL: merge_lists -> ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;
  perform public.unmerge_lists(m1, mres);
  select count(*) into n from public.shopping_list_items where list_id = m2 and status = 'OPEN' and name = 'Hrozno';
  if n = 1 and not (select is_archived from public.shopping_lists where id = m2)
     and (select list_id from public.recipe_plans where id = pid) = m2
     and (select count(*) from public.shopping_list_items where list_id = m1) = 1 then
    report := report || E'ok: Vrátiť spojenie obnoví zoznam, položky aj recept\n';
  else report := report || E'FAIL: unmerge_lists\n'; fails := fails + 1; end if;
  err := null; begin perform public.merge_lists(m1, array[m1]); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: zoznam nejde spojiť sám so sebou\n';
  else report := report || 'FAIL: merge sám so sebou -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  insert into public.shopping_lists (household_id, name, is_private) values (h, 'Moje', true) returning id into m3;
  err := null; begin perform public.merge_lists(m1, array[m3]); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: súkromný zoznam sa nespojí so spoločným\n';
  else report := report || 'FAIL: merge súkromný -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  s2 := public.start_shopping(m2);
  err := null; begin perform public.merge_lists(m1, array[m2]); exception when others then err := sqlerrm; end;
  if err = 'LIST_IN_SHOPPING' then report := report || E'ok: zoznam, v ktorom sa práve nakupuje, sa nespojí\n';
  else report := report || 'FAIL: merge počas nákupu -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  nl := public.finish_shopping(s2.id, 'MOVE');
  select store_key into txt from public.shopping_lists where id = nl;
  if txt = 'lidl' then report := report || E'ok: zoznam na budúce si po nákupe nechá obchod\n';
  else report := report || 'FAIL: finish_shopping store_key -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.merge_lists(m1, array[nl]); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nespojí zoznamy cudzej domácnosti\n';
  else report := report || 'FAIL: cudzí merge_lists -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.merge_lists(lb, array[nl]); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí si nepripojí cudzí zoznam do svojho\n';
  else report := report || 'FAIL: cudzí merge do svojho -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.unmerge_lists(lb, jsonb_build_object('sources', jsonb_build_array(m2))); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nevráti spojenie cudzích zoznamov\n';
  else report := report || 'FAIL: cudzí unmerge -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.attach_receipt_to_list(rc1, ls); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nepriradí doklad k cudziemu nákupu\n';
  else report := report || 'FAIL: cudzí attach -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- párovanie dokladu s nákupom
  err := null; begin perform public.receipt_match_candidates(rc1); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nevidí kandidátov na párovanie\n';
  else report := report || 'FAIL: cudzí receipt_match_candidates -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.dismiss_receipt_match(rc1); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nezruší párovanie dokladu\n';
  else report := report || 'FAIL: cudzí dismiss_receipt_match -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.receipt_match_suggestions(h); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nevidí návrhy párovania\n';
  else report := report || 'FAIL: cudzí receipt_match_suggestions -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  res := public.receipt_match_candidates(rc1);
  if res @> jsonb_build_array(jsonb_build_object('list_id', ls, 'attached', true))
     and exists (select 1 from jsonb_array_elements(res) e where e->>'list_id' = ls::text and e->'hit' ? 'Banány' and e->'extra' @> '[{"name":"PIVO"}]')
  then report := report || E'ok: párovanie ukáže, čo sedí a čo je na doklade navyše\n';
  else report := report || 'FAIL: receipt_match_candidates -> ' || coalesce(res::text, 'null') || E'\n'; fails := fails + 1; end if;
  select * into rg from public.register_receipt(h, repeat('8', 64));
  rc2 := rg.receipt_id;
  perform public.dismiss_receipt_match(rc2);
  select count(*) into n from public.receipts where id = rc2 and match_score = 0;
  res := public.receipt_match_suggestions(h);
  if n = 1 and jsonb_typeof(res) = 'array' and not res @> jsonb_build_array(jsonb_build_object('receipt_id', rc2))
  then report := report || E'ok: „Bez nákupu“ doklad už nenavrhuje\n';
  else report := report || E'FAIL: dismiss_receipt_match\n'; fails := fails + 1; end if;
  perform public.dismiss_receipt_match(rc1);
  select list_id into nl from public.receipts where id = rc1;
  if nl = ls then report := report || E'ok: „Bez nákupu“ neodpojí už priradený doklad\n';
  else report := report || E'FAIL: dismiss odpojil doklad\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- balenia z obchodu (migrácia 20261215100000)
  insert into public.shopping_lists (household_id, name) values (h, 'Balenia test') returning id into pk;
  pa1 := (public.add_item(pk, 'Šunka')->>'id')::uuid;
  pa2 := (public.add_item(pk, 'Saláma')->>'id')::uuid;
  pa3 := (public.add_item(pk, 'Syr')->>'id')::uuid;
  pa4 := (public.add_item(pk, 'Jogurt')->>'id')::uuid;
  pa5 := (public.add_item(pk, 'Chorizo')->>'id')::uuid;
  pa6 := (public.add_item(pk, 'Tvaroh')->>'id')::uuid;
  s1 := public.start_shopping(pk);
  update public.shopping_list_items set status = 'PURCHASED' where list_id = pk and id <> pa5;
  err := null; begin perform public.answer_pack(pa1, 150, 'kg'); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: veľkosť balenia v zlej jednotke sa odmietne\n';
  else report := report || 'FAIL: answer_pack kg -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.answer_pack(pa1, 1.5, 'ks'); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: necelý počet kusov v balení sa odmietne\n';
  else report := report || 'FAIL: answer_pack 1,5 ks -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  perform public.answer_pack(pa1, 100, 'g');
  res := public.answer_pack(pa1, 150, 'g');
  select count(*) into n from public.pack_answers x where x.item_id = pa1 and size_value = 150 and size_unit = 'g' and state = 'pending';
  if res->>'state' = 'pending' and n = 1 then report := report || E'ok: odpoveď z obchodu sa uloží a druhá ju opraví (jedna na položku)\n';
  else report := report || 'FAIL: answer_pack ' || coalesce(res::text, 'null') || ' ' || n || E'\n'; fails := fails + 1; end if;
  perform public.answer_pack(pa2, 120, 'g');
  perform public.answer_pack(pa3, 200, 'g');
  perform public.answer_pack(pa4, 150, 'g');
  perform public.answer_pack(pa5, 100, 'g');
  perform public.answer_pack(pa6, 250, 'g');
  res := public.answer_pack(pa6, null, null);
  select state into txt from public.pack_answers x where x.item_id = pa6;
  if res->>'state' = 'dismissed' and txt = 'dismissed' then report := report || E'ok: „Vrátiť“ odpoveď z obchodu zruší\n';
  else report := report || 'FAIL: answer_pack vrátiť ' || coalesce(res::text, 'null') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin insert into public.pack_answers (household_id, list_id, name, size_value, size_unit) values (h, pk, 'X', 1, 'g');
  exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: odpovede z obchodu nemožno zapisovať priamo\n';
  else report := report || 'FAIL: priamy zápis pack_answers -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  -- jogurt už má veľkosť 180 g (zadanú človekom) → odpoveď 150 g pôjde na kontrolu
  select coalesce(p.merged_into, p.id) into pp2 from public.receipt_items ri join public.products p on p.id = ri.product_id
   where ri.household_id = h and ri.name_key = 'jogurt bio biely' limit 1;
  perform public.set_product_size(pp2, 180, 'g');
  select size_source into txt from public.products where id = pp2;
  if txt = 'user' then report := report || E'ok: veľkosť zadaná človekom sa označí ako jeho\n';
  else report := report || 'FAIL: size_source po set_product_size = ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.answer_pack(pa1, 200, 'g'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí neodpovie za položku inej domácnosti\n';
  else report := report || 'FAIL: cudzí answer_pack -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  select count(*) into n from public.pack_answers where list_id = pk;
  err := null; begin perform public.pack_review(h); exception when others then err := sqlerrm; end;
  if n = 0 and err = 'FORBIDDEN' then report := report || E'ok: cudzí nevidí odpovede z obchodu inej domácnosti\n';
  else report := report || 'FAIL: cudzí pack_review -> ' || coalesce(err, 'prešlo') || ' ' || n || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select * into rg from public.register_receipt(h, repeat('7', 64));
  prc := rg.receipt_id;
  perform public.attach_receipt_to_list(prc, pk);
  execute 'reset role';
  rrec := public.save_receipt_extraction(prc, jsonb_build_object(
    'store_name', 'Lidl', 'purchased_on', current_date::text, 'total', 11.76,
    'items', jsonb_build_array(
      jsonb_build_object('name', 'SUNKA BRAV VYB', 'line_total', 1.99, 'category_id', 'deli_chilled'),
      jsonb_build_object('name', 'SALAMA MILANO', 'line_total', 2.49, 'category_id', 'deli_chilled'),
      jsonb_build_object('name', 'SALAMA POLIC', 'line_total', 1.89, 'category_id', 'deli_chilled'),
      jsonb_build_object('name', 'SYR EIDAM', 'quantity', 0.214, 'unit', 'kg', 'line_total', 1.71, 'category_id', 'dairy_eggs'),
      jsonb_build_object('name', 'JOGURT BIO BIELY', 'line_total', 0.69, 'category_id', 'dairy_eggs'),
      jsonb_build_object('name', 'CHORIZO PIKANT', 'line_total', 2.99, 'category_id', 'deli_chilled'))));
  select product_id into pp1 from public.pack_answers x where x.item_id = pa1;
  select count(*) into n from public.pack_answers x where x.item_id = pa1 and state = 'applied' and prev_value is null;
  select count(*) into n2 from public.products where id = pp1 and size_value = 150 and size_unit = 'g' and size_source = 'trip';
  if rrec.list_id = pk and n = 1 and n2 = 1 then report := report || E'ok: po bločku sa veľkosť z obchodu zapíše k výrobku (bez veľkosti)\n';
  else report := report || 'FAIL: zápis odpovede ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;
  select string_agg(state, ',' order by name) into txt from public.pack_answers x where x.list_id = pk and x.item_id in (pa2, pa3, pa4, pa5);
  -- Chorizo (nekúpené), Jogurt (iná veľkosť), Saláma (dva rôzne riadky), Syr (vážený)
  if txt = 'dismissed,conflict,unmatched,dismissed' then
    report := report || E'ok: nekúpené a vážené sa nepoužije, iná veľkosť ide na kontrolu, dvojznačný riadok appka nehádá\n';
  else report := report || 'FAIL: stavy odpovedí = ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  select size_value into n from public.products where id = pp2;
  select count(*) into n2 from public.pack_answers x where x.item_id = pa4 and prev_value = 180 and product_id = pp2;
  if n = 180 and n2 = 1 then report := report || E'ok: pri rozpore sa veľkosť výrobku sama nezmení\n';
  else report := report || 'FAIL: rozpor zmenil veľkosť ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  res := public.pack_review(h);
  select count(*) into n from jsonb_array_elements(res->'answers') e where e->>'list_id' = pk::text;
  select jsonb_array_length(e->'lines') into n2 from jsonb_array_elements(res->'answers') e where e->>'name' = 'Saláma';
  select e->'lines'->0->>'raw' into txt from jsonb_array_elements(res->'answers') e where e->>'name' = 'Saláma';
  -- ponuka: obe salámy (zhoda slova) prvé, potom zvyšok bločka okrem použitých a váženého (chorizo)
  if n = 3 and res->'answers'->0->>'state' = 'conflict' and n2 = 3 and txt like 'SALAMA%' and (res->'coverage'->>'total')::int > 0 then
    report := report || E'ok: Spresniť výrobky ukáže rozpor prvý, pri nenájdenom riadku ponúkne riadky bločka (bez váženého)\n';
  else report := report || 'FAIL: pack_review ' || n || '/' || coalesce(n2, -1) || ' ' || left(res::text, 300) || E'\n'; fails := fails + 1; end if;
  select id into it2 from public.receipt_items where receipt_id = prc and raw_name = 'SALAMA MILANO';
  select id into rid from public.pack_answers x where x.item_id = pa2;
  txt := public.resolve_pack_answer(rid, 'apply', it2);
  select count(*) into n from public.products p join public.pack_answers a on a.product_id = p.id
   where a.id = rid and p.size_value = 120 and p.size_source = 'user';
  if txt = 'applied' and n = 1 then report := report || E'ok: vybraný riadok bločka dostane veľkosť z obchodu\n';
  else report := report || 'FAIL: resolve riadok ' || coalesce(txt, 'null') || ' ' || n || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.resolve_pack_answer(rid, 'apply', it2); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: už zapísanú odpoveď nemožno použiť znova\n';
  else report := report || 'FAIL: resolve znova -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  select id into rid from public.pack_answers x where x.item_id = pa4;
  txt := public.resolve_pack_answer(rid, 'apply');
  select count(*) into n from public.products where id = pp2 and size_value = 150 and size_source = 'user';
  if txt = 'applied' and n = 1 then report := report || E'ok: pri rozpore človek potvrdí veľkosť z obchodu\n';
  else report := report || 'FAIL: resolve rozpor ' || coalesce(txt, 'null') || ' ' || n || E'\n'; fails := fails + 1; end if;
  res := public.analytics_missing_sizes(h);
  if jsonb_typeof(res) = 'array' then report := report || E'ok: Chýba veľkosť sa načíta aj so surovinami z receptov\n';
  else report := report || E'FAIL: analytics_missing_sizes\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.resolve_pack_answer(rid, 'dismiss'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nerozhodne o odpovedi z obchodu\n';
  else report := report || 'FAIL: cudzí resolve_pack_answer -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- zjednotenie (AI): veľkosť od človeka ostane, veľkosť z obchodu prepíše len iná veľkosť z bločka (a ide na kontrolu)
  execute 'reset role';
  perform public.apply_product_normalization(h, jsonb_build_array(
    jsonb_build_object('product_id', pp1, 'name', 'Šunka bravčová výberová', 'size_value', 100, 'size_unit', 'g', 'category_id', 'deli_chilled'),
    jsonb_build_object('product_id', pp2, 'name', 'Jogurt biely bio', 'size_value', null, 'size_unit', null)));
  select count(*) into n from public.products where id = pp1 and size_value = 100 and size_source is null;
  select count(*) into n2 from public.products where id = pp2 and size_value = 150 and size_source = 'user';
  select state into txt from public.pack_answers x where x.item_id = pa1;
  if n = 1 and n2 = 1 and txt = 'conflict' then
    report := report || E'ok: AI neprepíše veľkosť od človeka; inú veľkosť z bločka zapíše a odpoveď z obchodu dá na kontrolu\n';
  else report := report || 'FAIL: normalizácia a veľkosti ' || n || '/' || n2 || ' ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  perform public.end_shopping(s1.id);

  -- ---------------------------------------------------------------- recepty (migrácia 27)
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  insert into public.recipes (household_id, name, ingredients, steps)
  values (h, 'Babkino kuracie', '[{"food":"kuracie_prsia","qty":700,"unit":"g"}]', '[{"text":"Opeč {kuracie_prsia}."}]') returning id into rid;
  insert into public.recipe_favorites (household_id, recipe_key) values (h, 'segedin');
  res := public.plan_recipes(h, null, jsonb_build_object('name', 'Lidl', 'planned_for', current_date::text, 'note', 'Segedínsky guláš'),
    '[{"name":"Bravčové pliecko","quantity":0.6,"unit":"kg","category_id":"meat_fish"},{"name":"Kyslá kapusta","quantity":1,"unit":"ks","note":"potrebné 500 g"}]',
    jsonb_build_array(jsonb_build_object('key', 'segedin', 'name', 'Segedínsky guláš', 'portions', 4), jsonb_build_object('key', rid::text, 'name', 'Babkino kuracie', 'portions', 2)));
  select count(*) into n from public.shopping_list_items where list_id = (res->>'list_id')::uuid;
  -- len plány z tohto volania (plán dňa z testu migrácie 33 vyššie ostáva PENDING)
  select count(*) into n2 from public.recipe_plans where household_id = h and status = 'PENDING' and recipe_key in ('segedin', rid::text);
  if (res->>'items')::int = 2 and n = 2 and n2 = 2 then report := report || E'ok: suroviny receptov idú do nového zoznamu a recepty čakajú na uvarenie\n';
  else report := report || 'FAIL: plan_recipes nový ' || res::text || ' ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;
  -- ten istý recept do toho istého zoznamu znova: rovnaké suroviny sa nepridajú druhýkrát, iné množstvo áno
  res := public.plan_recipes(h, (res->>'list_id')::uuid, null,
    '[{"name":"Bravčové pliecko","quantity":0.6,"unit":"kg","category_id":"meat_fish"},{"name":" kyslá kapusta","quantity":1,"unit":"ks","note":"potrebné 500 g "},{"name":"Bravčové pliecko","quantity":0.9,"unit":"kg"}]',
    jsonb_build_array(jsonb_build_object('key', 'segedin', 'name', 'Segedínsky guláš', 'portions', 6)));
  select count(*) into n from public.shopping_list_items where list_id = (res->>'list_id')::uuid;
  if (res->>'skipped')::int = 2 and (res->>'items')::int = 1 and n = 3 then report := report || E'ok: recept pridaný znova nezdvojí suroviny v zozname\n';
  else report := report || 'FAIL: plan_recipes znova ' || res::text || ' ' || n || E'\n'; fails := fails + 1; end if;
  -- iný recept s rovnakou surovinou: appka pošle merge_* → riadok sa prepíše na súčet, nový nevznikne
  select id into pid from public.shopping_list_items where list_id = (res->>'list_id')::uuid and name = 'Kyslá kapusta';
  res := public.plan_recipes(h, (res->>'list_id')::uuid, null, jsonb_build_array(jsonb_build_object('name', 'Kyslá kapusta', 'quantity', 1, 'unit', 'ks',
    'note', 'potrebné 300 g · na Bigos', 'merge_id', pid, 'merge_quantity', 2, 'merge_unit', 'ks', 'merge_note', 'potrebné 800 g · na Segedínsky guláš, Bigos')), '[]');
  select count(*) into n from public.shopping_list_items where list_id = (res->>'list_id')::uuid;
  select quantity into n2 from public.shopping_list_items where id = pid;
  if (res->>'merged')::int = 1 and n = 3 and n2 = 2 then report := report || E'ok: rovnaká surovina iného receptu sa zlúči do jedného riadku\n';
  else report := report || 'FAIL: plan_recipes zlúčenie ' || res::text || ' ' || n || E'\n'; fails := fails + 1; end if;
  res := public.plan_recipes(h, (res->>'list_id')::uuid, null, jsonb_build_array(jsonb_build_object('name', '', 'merge_id', gen_random_uuid(), 'merge_quantity', 9)), '[]');
  if (res->>'merged')::int = 0 and (res->>'skipped')::int = 1 then report := report || E'ok: zlúčenie do riadku mimo zoznamu sa nevykoná\n';
  else report := report || 'FAIL: plan_recipes cudzí merge ' || res::text || E'\n'; fails := fails + 1; end if;
  -- prepojenie položky s receptami (migrácia 20261213100000)
  rl := (res->>'list_id')::uuid;
  res := public.plan_recipes(h, rl, null, '[{"name":"Smotana na varenie","quantity":2,"unit":"ks","note":"potrebné 400 ml · na Segedínsky guláš","recipes":["segedin"," ",""]}]', '[]');
  select id, array_to_string(recipe_keys, ',') into pid, txt from public.shopping_list_items where list_id = rl and name = 'Smotana na varenie';
  if (res->>'items')::int = 1 and txt = 'segedin' then report := report || E'ok: položka z receptu si pamätá, pre ktoré recepty je\n';
  else report := report || 'FAIL: recipe_keys novej položky ' || res::text || ' ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin
    perform public.plan_recipes(h, rl, null, jsonb_build_array(jsonb_build_object('name', '', 'merge_id', pid, 'merge_quantity', 3, 'merge_unit', 'ks',
      'merge_note', 'x', 'merge_keys', '["segedin","bigos"]'::jsonb, 'merge_expect', '[]'::jsonb)), '[]');
  exception when others then err := sqlerrm; end;
  select quantity into n from public.shopping_list_items where id = pid;
  if err = 'STALE_LIST' and n = 2 then report := report || E'ok: zlúčenie zo zastaraného pohľadu na zoznam sa odmietne a nič nezmení\n';
  else report := report || 'FAIL: STALE_LIST -> ' || coalesce(err, 'prešlo') || ' ' || n || E'\n'; fails := fails + 1; end if;
  res := public.plan_recipes(h, rl, null, jsonb_build_array(jsonb_build_object('name', '', 'merge_id', pid, 'merge_quantity', 3, 'merge_unit', 'ks',
    'merge_note', 'potrebné 580 ml · na Segedínsky guláš, Bigos', 'merge_keys', '["segedin","bigos"]'::jsonb, 'merge_expect', '["segedin"]'::jsonb)), '[]');
  select quantity, array_to_string(recipe_keys, ',') into n, txt from public.shopping_list_items where id = pid and not qty_manual;
  if (res->>'merged')::int = 1 and n = 3 and txt = 'bigos,segedin' then report := report || E'ok: zlúčenie s ďalším receptom prepočíta množstvo a doplní recept\n';
  else report := report || 'FAIL: zlúčenie s kľúčmi ' || res::text || ' ' || coalesce(n, -1) || ' ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  update public.shopping_list_items set quantity = 1, unit = 'l' where id = pid;
  res := public.plan_recipes(h, rl, null, jsonb_build_array(jsonb_build_object('name', '', 'merge_id', pid, 'merge_quantity', 4, 'merge_unit', 'ks',
    'merge_note', 'potrebné 780 ml · na Segedínsky guláš, Bigos, Rizoto', 'merge_keys', '["segedin","bigos","rizoto"]'::jsonb, 'merge_expect', '["bigos","segedin"]'::jsonb)), '[]');
  select count(*) into n from public.shopping_list_items
   where id = pid and qty_manual and quantity = 1 and unit = 'l' and note like 'potrebné 780 ml%' and recipe_keys = array['bigos', 'rizoto', 'segedin'];
  if (res->>'merged')::int = 1 and n = 1 then report := report || E'ok: ručne zmenené množstvo recepty neprepíšu, zmenia len poznámku\n';
  else report := report || 'FAIL: qty_manual ' || res::text || E'\n'; fails := fails + 1; end if;
  err := null; begin update public.shopping_list_items set qty_manual = false, recipe_keys = null where id = pid; exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: prepojenie s receptami a ručný príznak nemožno meniť priamo\n';
  else report := report || 'FAIL: priama zmena recipe_keys -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  res := public.plan_recipes(h, rl, null, jsonb_build_array(jsonb_build_object('name', '', 'merge_id', pid, 'merge_quantity', 5, 'merge_unit', 'ks', 'merge_note', 'stará appka')), '[]');
  select count(*) into n from public.shopping_list_items where id = pid and note = 'stará appka' and recipe_keys = array['bigos', 'rizoto', 'segedin'];
  if (res->>'merged')::int = 1 and n = 1 then report := report || E'ok: staršia appka bez nových polí zlučuje ako doteraz, kľúče ostanú\n';
  else report := report || 'FAIL: starý klient ' || res::text || E'\n'; fails := fails + 1; end if;
  -- koľko chce ktorý recept (migrácia 20261214100000): needs pri položke, home pri recepte, odobratie receptu zo zoznamu
  res := public.plan_recipes(h, rl, null,
    jsonb_build_array(
      jsonb_build_object('name', 'Maslo', 'quantity', 1, 'unit', 'ks', 'category_id', 'dairy_eggs', 'note', 'potrebné 1 lyžica · na Pizza',
        'needs', jsonb_build_array(jsonb_build_object('r', 'pizza', 'n', 'Pizza', 'k', 'maslo', 'f', 'maslo', 'q', 1, 'u', 'lyzica'), jsonb_build_object('r', ' ', 'q', 'x'), 'zlé')),
      jsonb_build_object('name', 'Droždie', 'quantity', 1, 'unit', 'ks', 'note', 'potrebné 1 ks · na Pizza',
        'needs', jsonb_build_array(jsonb_build_object('r', 'pizza', 'n', 'Pizza', 'k', 'drozdie', 'q', 'veľa', 'u', 'ks')))),
    jsonb_build_array(jsonb_build_object('key', 'pizza', 'name', 'Pizza', 'portions', 2, 'home', jsonb_build_array(jsonb_build_object('k', 'sol', 'n', 'Soľ'), jsonb_build_object('k', 'x', 'n', ' ')))));
  select id, array_to_string(recipe_keys, ',') into pid, txt from public.shopping_list_items where list_id = rl and name = 'Maslo';
  select count(*) into n from public.shopping_list_items
   where id = pid and jsonb_array_length(needs) = 1 and needs->0->>'r' = 'pizza' and (needs->0->>'q')::numeric = 1 and needs->0->>'u' = 'lyzica';
  select count(*) into n2 from public.shopping_list_items where list_id = rl and name = 'Droždie' and (needs->0->>'q')::numeric = 0 and needs->0->>'f' is null;
  if (res->>'items')::int = 2 and n = 1 and n2 = 1 and txt = 'pizza' then report := report || E'ok: položka z receptu si pamätá, koľko chce recept (zlé záznamy sa vynechajú)\n';
  else report := report || 'FAIL: needs novej položky ' || res::text || ' ' || n || '/' || n2 || ' ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  select count(*) into n from public.recipe_plans where household_id = h and recipe_key = 'pizza' and status = 'PENDING' and home = '[{"k": "sol", "n": "Soľ"}]'::jsonb;
  if n = 1 then report := report || E'ok: recept si pamätá suroviny „mám doma“\n';
  else report := report || E'FAIL: home pri recepte\n'; fails := fails + 1; end if;
  -- druhý recept s maslom: appka pošle potreby oboch → jeden riadok, kľúče z potrieb
  res := public.plan_recipes(h, rl, null, jsonb_build_array(jsonb_build_object('name', '', 'merge_id', pid, 'merge_quantity', 1, 'merge_unit', 'ks',
    'merge_note', 'potrebné 1 lyžica + 150 g · na Pizza, Palacinky', 'merge_expect', '["pizza"]'::jsonb,
    'merge_needs', jsonb_build_array(jsonb_build_object('r', 'pizza', 'n', 'Pizza', 'k', 'maslo', 'f', 'maslo', 'q', 1, 'u', 'lyzica'), jsonb_build_object('r', 'pal', 'n', 'Palacinky', 'k', 'maslo', 'f', 'maslo', 'q', 150, 'u', 'g')))),
    '[{"key":"pal","name":"Palacinky","portions":4}]');
  select count(*) into n from public.shopping_list_items where id = pid and recipe_keys = array['pal', 'pizza'] and jsonb_array_length(needs) = 2;
  if (res->>'merged')::int = 1 and n = 1 then report := report || E'ok: ďalší recept pridá svoje potreby do toho istého riadku\n';
  else report := report || 'FAIL: merge_needs ' || res::text || E'\n'; fails := fails + 1; end if;
  -- Pizza preč zo zoznamu: droždie zmizne, maslo ostane len pre palacinky, recept bez dňa sa zruší
  select id into it2 from public.shopping_list_items where list_id = rl and name = 'Droždie';
  select id into item_id from public.shopping_list_items where list_id <> rl and household_id = h and status = 'OPEN' limit 1;
  res := public.remove_list_recipe(rl, 'pizza', array[it2, item_id], jsonb_build_array(jsonb_build_object('name', '', 'merge_id', pid, 'merge_quantity', 1, 'merge_unit', 'ks',
    'merge_note', 'potrebné 150 g · na Palacinky', 'merge_keys', '["pal"]'::jsonb, 'merge_expect', '["pal","pizza"]'::jsonb,
    'merge_needs', jsonb_build_array(jsonb_build_object('r', 'pal', 'n', 'Palacinky', 'k', 'maslo', 'f', 'maslo', 'q', 150, 'u', 'g')))));
  -- položka iného zoznamu (podstrčená v p_item_ids) sa nezmaže
  select count(*) into n from public.shopping_list_items where id = it2;
  if item_id is not null and not exists (select 1 from public.shopping_list_items where id = item_id) then n := n + 10; end if;
  select count(*) into n2 from public.shopping_list_items where id = pid and recipe_keys = array['pal'] and jsonb_array_length(needs) = 1 and note = 'potrebné 150 g · na Palacinky';
  select status::text into txt from public.recipe_plans where household_id = h and recipe_key = 'pizza' order by created_at desc limit 1;
  if jsonb_array_length(res->'removed') = 1 and res->'removed'->0->>'name' = 'Droždie' and res->'removed'->0->'needs' is not null
     and n = 0 and n2 = 1 and txt = 'DISMISSED' and jsonb_array_length(res->'dismissed') = 1 then
    report := report || E'ok: recept preč zo zoznamu – jeho suroviny zmiznú, spoločné sa prepočítajú, cudzia položka ostane\n';
  else report := report || 'FAIL: remove_list_recipe ' || res::text || ' ' || n || '/' || n2 || ' ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  -- recept s dňom ostane naplánovaný, len bez nákupu
  res := public.plan_recipes(h, rl, null, '[]', jsonb_build_array(jsonb_build_object('key', 'pal', 'name', 'Palacinky', 'portions', 4, 'day', (current_date + 5)::text)));
  res := public.remove_list_recipe(rl, 'pal', '{}', null);
  select count(*) into n from public.recipe_plans where household_id = h and recipe_key = 'pal' and status = 'PENDING' and list_id is null and planned_on = current_date + 5;
  if n = 1 and jsonb_array_length(res->'detached') = 1 then report := report || E'ok: recept s dňom ostane v pláne, len bez nákupu\n';
  else report := report || 'FAIL: remove_list_recipe s dňom ' || res::text || ' ' || n || E'\n'; fails := fails + 1; end if;
  -- zastaraný pohľad: nič sa nezmaže ani neprepíše
  select count(*) into n2 from public.shopping_list_items where list_id = rl;
  err := null;
  begin
    perform public.remove_list_recipe(rl, 'pal', array(select id from public.shopping_list_items where list_id = rl and status = 'OPEN' and id <> pid), jsonb_build_array(jsonb_build_object('name', '', 'merge_id', pid, 'merge_quantity', 9, 'merge_expect', '["iny"]'::jsonb)));
  exception when others then err := sqlerrm; end;
  select count(*) into n from public.shopping_list_items where list_id = rl;
  if err = 'STALE_LIST' and n = n2 then report := report || E'ok: odobratie receptu zo zastaraného pohľadu sa nevykoná vôbec\n';
  else report := report || 'FAIL: remove_list_recipe STALE -> ' || coalesce(err, 'prešlo') || ' ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;
  err := null; begin update public.shopping_list_items set needs = null where id = pid; exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: potreby receptov nemožno meniť priamo\n';
  else report := report || 'FAIL: priama zmena needs -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  -- „Mám doma“ priamo v zozname (migrácia 20261215090000)
  res := public.plan_recipes(h, rl, null,
    jsonb_build_array(jsonb_build_object('name', 'Kryštálový cukor', 'quantity', 1, 'unit', 'ks', 'category_id', 'pantry', 'note', 'potrebné 200 g · na Koláč',
      'needs', jsonb_build_array(jsonb_build_object('r', 'kolac', 'n', 'Koláč', 'k', 'krystalovy cukor', 'f', 'cukor', 'q', 200, 'u', 'g')))),
    '[{"key":"kolac","name":"Koláč","portions":2}]');
  select id into it2 from public.shopping_list_items where list_id = rl and name = 'Kryštálový cukor';
  res := public.set_item_home(it2);
  select count(*) into n from public.shopping_list_items where id = it2;
  select count(*) into n2 from public.recipe_plans where household_id = h and list_id = rl and recipe_key = 'kolac' and status = 'PENDING'
     and home @> '[{"k": "krystalovy cukor", "n": "Kryštálový cukor"}]'::jsonb;
  if n = 0 and n2 = 1 and res->>'k' = 'krystalovy cukor' and res->'needs' is not null then
    report := report || E'ok: „Mám doma“ v zozname odoberie surovinu a zapíše ju k receptu\n';
  else report := report || 'FAIL: set_item_home ' || coalesce(res::text, 'null') || ' ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;
  res2 := public.unset_item_home(rl, res);
  select count(*) into n from public.shopping_list_items where list_id = rl and name = 'Kryštálový cukor' and status = 'OPEN'
     and recipe_keys = array['kolac'] and (needs->0->>'q')::numeric = 200;
  select count(*) into n2 from public.recipe_plans where household_id = h and list_id = rl and recipe_key = 'kolac' and status = 'PENDING'
     and coalesce(home, '[]'::jsonb) @> '[{"k": "krystalovy cukor"}]'::jsonb;
  if n = 1 and n2 = 0 then report := report || E'ok: „Vrátiť“ vráti surovinu aj s potrebami a zruší „mám doma“\n';
  else report := report || 'FAIL: unset_item_home ' || coalesce(res2::text, 'null') || ' ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;
  select id into it2 from public.shopping_list_items where list_id = rl and status = 'OPEN' and needs is null limit 1;
  err := null; begin perform public.set_item_home(coalesce(it2, gen_random_uuid())); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' or (it2 is null and err = 'NOT_FOUND') then report := report || E'ok: „Mám doma“ len pri surovine z receptu\n';
  else report := report || 'FAIL: set_item_home vlastná položka -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.set_item_home(gen_random_uuid()); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: „Mám doma“ pri neexistujúcej položke sa odmietne\n';
  else report := report || 'FAIL: set_item_home náhodné id -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  select id into it2 from public.shopping_list_items where list_id = rl and name = 'Kryštálový cukor';
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.set_item_home(it2); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí neoznačí „mám doma“ v cudzom zozname\n';
  else report := report || 'FAIL: cudzí set_item_home -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.unset_item_home(rl, res); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nevráti surovinu do cudzieho zoznamu\n';
  else report := report || 'FAIL: cudzí unset_item_home -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  -- Čo mám doma: spoločné pre domácnosť
  select coalesce(array_to_string(pantry, ','), 'null') into txt from public.households where id = h;
  if txt = 'null' then report := report || E'ok: nová domácnosť nemá Čo mám doma nastavené (appka dá predvolené)\n';
  else report := report || 'FAIL: pantry novej domácnosti = ' || txt || E'\n'; fails := fails + 1; end if;
  perform public.set_pantry(h, array['sol', 'muka', 'sol', 'olej']);
  select array_to_string(pantry, ',') into txt from public.households where id = h;
  if txt = 'sol,muka,olej' then report := report || E'ok: Čo mám doma sa uloží bez duplikátov v poradí\n';
  else report := report || 'FAIL: set_pantry = ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.set_pantry(h, array['sol', 'Soľ; drop']); exception when others then err := sqlerrm; end;
  select array_to_string(pantry, ',') into txt from public.households where id = h;
  if err = 'VALIDATION' and txt = 'sol,muka,olej' then report := report || E'ok: zlý kľúč v Čo mám doma sa odmietne a nič sa nezmení\n';
  else report := report || 'FAIL: set_pantry zlý kľúč -> ' || coalesce(err, 'prešlo') || ' ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.set_pantry(hb, array['sol']); exception when others then err := sqlerrm; end;
  if err = 'FORBIDDEN' then report := report || E'ok: Čo mám doma cudzej domácnosti nemožno meniť\n';
  else report := report || 'FAIL: set_pantry cudzej domácnosti -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin update public.households set pantry = '{}' where id = h; exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: Čo mám doma nemožno meniť priamo\n';
  else report := report || 'FAIL: priama zmena pantry -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  s1 := public.start_shopping(l);

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.recipes where id = rid;
  if n = 1 then report := report || E'ok: vlastný recept vidí celá domácnosť\n';
  else report := report || E'FAIL: recept nevidí člen\n'; fails := fails + 1; end if;
  select count(*) into n from public.recipe_favorites;
  if n = 0 then report := report || E'ok: obľúbené recepty vidí iba ich majiteľ\n';
  else report := report || E'FAIL: cudzie obľúbené viditeľné\n'; fails := fails + 1; end if;
  err := null; begin update public.recipes set created_by = c where id = rid; exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: autora receptu nemožno prepísať\n';
  else report := report || 'FAIL: zmena autora -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  select coalesce(array_to_string(pantry, ','), 'null') into txt from public.households where id = h;
  if txt = 'sol,muka,olej' then report := report || E'ok: Čo mám doma nastavené Annou vidí aj Cyril\n';
  else report := report || 'FAIL: člen nevidí pantry ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  perform public.set_pantry(h, '{}');
  select array_to_string(pantry, ',') into txt from public.households where id = h;
  if txt = '' then report := report || E'ok: Čo mám doma vidí a mení každý člen domácnosti (aj na prázdne)\n';
  else report := report || 'FAIL: set_pantry člen = ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.remove_list_recipe(l, 'segedin', '{}', null); exception when others then err := sqlerrm; end;
  if err = 'SESSION_ALREADY_ACTIVE' then report := report || E'ok: recept nemožno odobrať zo zoznamu, v ktorom nakupuje niekto iný\n';
  else report := report || 'FAIL: remove_list_recipe počas cudzieho nákupu -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  res := public.plan_recipes(h, l, null, '[{"name":"Smotana","quantity":1,"unit":"ks"}]', '[{"key":"segedin","name":"Segedínsky guláš","portions":6}]');
  select count(*) into n from public.recipe_plans where household_id = h and recipe_key = 'segedin' and status = 'PENDING';
  select portions into n2 from public.recipe_plans where household_id = h and recipe_key = 'segedin' and status = 'PENDING';
  if (res->>'requests')::int = 1 and n = 1 and n2 = 6 then report := report || E'ok: počas nákupu idú suroviny ako žiadosť; ten istý recept nečaká dvakrát\n';
  else report := report || 'FAIL: plan_recipes existujúci ' || res::text || ' ' || n || '/' || coalesce(n2, -1) || E'\n'; fails := fails + 1; end if;
  pid := public.cook_recipe(h, 'segedin', 'Segedínsky guláš', 6, 5400);
  select count(*) into n from public.recipe_plans where id = pid and status = 'COOKED' and cooked_by = c and cook_seconds = 5400;
  if n = 1 then report := report || E'ok: uvarený recept zmizne z čakajúcich a zapamätá sa čas varenia\n';
  else report := report || E'FAIL: cook_recipe\n'; fails := fails + 1; end if;
  pid := public.cook_recipe(h, 'palacinky', 'Palacinky', 4, null);
  select count(*) into n from public.recipe_plans where id = pid and status = 'COOKED';
  if n = 1 then report := report || E'ok: uvarenie bez čakajúceho receptu sa zapíše\n';
  else report := report || E'FAIL: cook_recipe nový\n'; fails := fails + 1; end if;
  select id into pid from public.recipe_plans where household_id = h and recipe_key = rid::text and status = 'PENDING';
  perform public.set_recipe_plan_status(pid, 'DISMISSED');
  perform public.set_recipe_plan_status(pid, 'PENDING');
  select status::text into txt from public.recipe_plans where id = pid;
  if txt = 'PENDING' then report := report || E'ok: odobratie z čakajúcich sa dá vrátiť späť\n';
  else report := report || 'FAIL: set_recipe_plan_status -> ' || coalesce(txt, 'null') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.set_recipe_plan_status(pid, 'COOKED'); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: uvarené sa nedá nastaviť obídením funkcie\n';
  else report := report || 'FAIL: status COOKED -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin insert into public.recipe_plans (household_id, recipe_key, recipe_name, portions) values (h, 'x', 'x', 1); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: čakajúce recepty sa menia len cez funkcie\n';
  else report := report || 'FAIL: priamy insert plánu -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  perform public.end_shopping(s1.id);

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.recipes where household_id = h;
  select count(*) into n2 from public.recipe_plans where household_id = h;
  if n = 0 and n2 = 0 then report := report || E'ok: cudzí nevidí recepty ani čakajúce recepty inej domácnosti\n';
  else report := report || E'FAIL: cudzí vidí recepty\n'; fails := fails + 1; end if;
  err := null; begin perform public.plan_recipes(h, null, '{"name":"X"}', '[]', '[]'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nepridá suroviny do cudzej domácnosti\n';
  else report := report || 'FAIL: cudzí plan_recipes -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.plan_recipes(hb, l, null, '[]', '[]'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: suroviny nejdú do zoznamu inej domácnosti\n';
  else report := report || 'FAIL: plan_recipes cudzí zoznam -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.remove_list_recipe(rl, 'pal', '{}', null); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí neodoberie recept z cudzieho zoznamu\n';
  else report := report || 'FAIL: cudzí remove_list_recipe -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.set_recipe_plan_status(pid, 'DISMISSED'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí neodoberie cudzí čakajúci recept\n';
  else report := report || 'FAIL: cudzí set_recipe_plan_status -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin insert into public.recipes (household_id, name) values (h, 'Podvrh'); exception when others then err := sqlerrm; end;
  if err like 'new row violates row-level security%' then report := report || E'ok: cudzí neuloží recept do cudzej domácnosti\n';
  else report := report || 'FAIL: cudzí recept -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  update public.recipes set name = 'Ukradnuté' where id = rid;
  get diagnostics n = row_count;
  if n = 0 then report := report || E'ok: cudzí nezmení cudzí recept\n';
  else report := report || E'FAIL: cudzí zmenil recept\n'; fails := fails + 1; end if;
  select count(*) into n from public.staple_items(h, 20);
  if n = 0 then report := report || E'ok: cudzí nevidí istý nákup inej domácnosti\n';
  else report := report || E'FAIL: cudzí vidí staple_items\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- fronta čítania dokladov
  -- (Boris je stále prihlásený.) Cudzí nezaradí cudzí doklad ani si ho „nezoberie“.
  err := null; begin perform public.queue_receipt(rc1); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nezaradí cudzí doklad na čítanie\n';
  else report := report || 'FAIL: cudzí queue_receipt -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.claim_receipt(rc1); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: z prehliadača sa doklad nedá „zobrať“ na čítanie\n';
  else report := report || 'FAIL: claim_receipt z prehliadača -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.worker_secret(); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: tajný kľúč fronty nie je dostupný z prehliadača\n';
  else report := report || 'FAIL: worker_secret z prehliadača -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin insert into public.ai_usage (household_id, fn, model) values (hb, 'x', 'x'); exception when others then err := sqlerrm; end;
  if err is not null then report := report || E'ok: z prehliadača sa náklady na AI nedajú zapisovať\n';
  else report := report || E'FAIL: insert ai_usage z prehliadača\n'; fails := fails + 1; end if;

  execute 'reset role';
  insert into public.ai_usage (household_id, receipt_id, fn, model, cost_usd) values (h, rc1, 'extract-receipt', 'test', 0.004);
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.ai_usage where household_id = h;
  if n = 0 then report := report || E'ok: cudzí nevidí náklady na AI inej domácnosti\n';
  else report := report || E'FAIL: cudzí vidí ai_usage\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into n from public.ai_usage where household_id = h;
  if n = 1 then report := report || E'ok: člen vidí náklady na AI svojej domácnosti\n';
  else report := report || E'FAIL: člen nevidí ai_usage\n'; fails := fails + 1; end if;
  perform public.queue_receipt(rc1);
  select * into rrec from public.receipts where id = rc1;
  if rrec.status = 'PROCESSING' and rrec.queued_at is not null and rrec.read_attempts = 0 then
    report := report || E'ok: člen zaradí doklad na čítanie na pozadí\n';
  else report := report || E'FAIL: queue_receipt nezaradil doklad\n'; fails := fails + 1; end if;

  execute 'reset role';
  if public.claim_receipt(rc1) and not public.claim_receipt(rc1) then
    report := report || E'ok: doklad sa nikdy nečíta dvakrát naraz\n';
  else report := report || E'FAIL: claim_receipt dvakrát\n'; fails := fails + 1; end if;
  update public.receipts set read_started_at = now() - interval '5 minutes' where id = rc1;
  select count(*) into n from net.http_request_queue;
  perform public.dispatch_stuck_receipts();
  select count(*) into n2 from net.http_request_queue;
  if n2 > n then report := report || E'ok: zaseknuté čítanie plánovač pošle znova\n';
  else report := report || E'FAIL: plánovač neposlal zaseknutý doklad\n'; fails := fails + 1; end if;
  update public.receipts set read_attempts = 3, read_started_at = now() - interval '10 minutes' where id = rc1;
  perform public.dispatch_stuck_receipts();
  select * into rrec from public.receipts where id = rc1;
  if rrec.status = 'FAILED' and rrec.error_text = 'READ_TIMEOUT' then
    report := report || E'ok: po 3 neúspešných pokusoch sa doklad označí ako chyba\n';
  else report := report || 'FAIL: zaseknutý doklad -> ' || rrec.status || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- poistka AI (migrácia 30)
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.ai_allow(h, 'parse-voice'); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nepoužije AI na účet inej domácnosti\n';
  else report := report || 'FAIL: cudzí ai_allow -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public._receipt_list_score(rc1, ls); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: vnútorné skóre párovania nie je dostupné z prehliadača\n';
  else report := report || 'FAIL: _receipt_list_score z prehliadača -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public._auto_match_receipt(rc1); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: vnútorné párovanie nie je dostupné z prehliadača\n';
  else report := report || 'FAIL: _auto_match_receipt z prehliadača -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.ai_allow(h, 'parse-voice'); exception when others then err := sqlerrm; end;
  if err is null then report := report || E'ok: člen domácnosti môže použiť AI\n';
  else report := report || 'FAIL: člen ai_allow -> ' || err || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.ai_allow(h, 'iná-funkcia'); exception when others then err := sqlerrm; end;
  if err = 'INVALID_INPUT' then report := report || E'ok: neznáma AI funkcia sa nepovolí\n';
  else report := report || 'FAIL: ai_allow neznáma -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  insert into public.ai_usage (household_id, fn, model) select h, 'recipe-ai', 'test' from generate_series(1, 40);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.ai_allow(h, 'recipe-ai'); exception when others then err := sqlerrm; end;
  if err = 'AI_LIMIT' then report := report || E'ok: po 40 receptoch za hodinu AI počká (limit)\n';
  else report := report || 'FAIL: limit recipe-ai -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.ai_allow(h, 'parse-voice'); exception when others then err := sqlerrm; end;
  if err is null then report := report || E'ok: limit receptov neblokuje hlas\n';
  else report := report || 'FAIL: hlas po limite receptov -> ' || err || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- katalóg položiek (migrácia 31)
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; txt := null;
  begin txt := public.item_catalog(h)::text; exception when others then err := sqlerrm; end;
  if err is null and left(txt, 1) = '[' then report := report || E'ok: člen vidí katalóg položiek svojej domácnosti\n';
  else report := report || 'FAIL: item_catalog člen -> ' || coalesce(err, txt, 'null') || E'\n'; fails := fails + 1; end if;
  -- záloha za plechovku z riadku za nápojom (migrácia 20261213110000)
  select * into rg from public.register_receipt(h, repeat('e', 64));
  execute 'reset role';
  rrec := public.save_receipt_extraction(rg.receipt_id, jsonb_build_object(
    'store_name', 'Lidl', 'purchased_on', (current_date - 3)::text, 'total', 9.10,
    'items', jsonb_build_array(
      jsonb_build_object('name', 'Pivo Testovacie 0,5l plech', 'quantity', 6, 'unit', 'ks', 'line_total', 6.90, 'category_id', 'alcohol'),
      jsonb_build_object('name', 'Záloh. plechovka', 'quantity', 6, 'unit', 'ks', 'line_total', 0.90, 'category_id', 'deposit'),
      jsonb_build_object('name', 'Rožok testovací', 'quantity', 1, 'unit', 'ks', 'line_total', 0.80, 'category_id', 'bakery'),
      jsonb_build_object('name', 'Záloha za fľaše', 'quantity', 1, 'unit', 'ks', 'line_total', 0.50, 'category_id', 'deposit'))));
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) filter (where e->>'name' ilike '%pivo testov%' and y->>'z' = '0.15' and (y->>'p')::numeric = 1.15),
         count(*) filter (where e->>'name' ilike '%rožok testov%' and y->>'z' is not null)
    into n, n2
    from jsonb_array_elements(public.item_catalog(h)) e, jsonb_array_elements(e->'buys') y;
  if n = 1 and n2 = 0 then report := report || E'ok: cenník pozná zálohu za plechovku z riadku za nápojom, cudziu zálohu nepriradí\n';
  else report := report || 'FAIL: záloha v item_catalog ' || rrec.status::text || ' ' || n || '/' || n2 || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.item_catalog(h); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: cudzí nevidí katalóg a ceny inej domácnosti\n';
  else report := report || 'FAIL: cudzí item_catalog -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- limity AI a bločkov (etapa 2, 3. 11. 2026)
  execute 'reset role';
  insert into public.ai_usage (household_id, fn, model, cost_usd) select h, 'parse-voice', 'gemini-3.6-flash', 0 from generate_series(1, 120);
  -- 40 volaní receptov z testu limitu recipe-ai vyššie posunieme mimo 24 h, aby nezablokovali kontrolu „limit hlasu nezastaví recepty“
  update public.ai_usage set created_at = created_at - interval '2 days' where household_id = h and fn = 'recipe-ai' and model = 'test';
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.ai_allow(h, 'parse-voice'); exception when others then err := sqlerrm; end;
  if err = 'AI_LIMIT' then report := report || E'ok: 120 hlasových viet za hodinu = limit\n';
  else report := report || 'FAIL: limit hlasu -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.ai_allow(h, 'recipe-ai'); exception when others then err := sqlerrm; end;
  if err is null then report := report || E'ok: limit hlasu nezastaví recepty\n';
  else report := report || 'FAIL: recepty po limite hlasu -> ' || err || E'\n'; fails := fails + 1; end if;
  execute 'reset role';
  insert into public.ai_usage (household_id, fn, model, cost_usd) values (h, 'extract-receipt', 'gemini-3.8-flash', 5);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.ai_allow(h, 'recipe-ai'); exception when others then err := sqlerrm; end;
  -- mesačný rozpočet domácnosti je od 1. 12. 2026 zrušený (BACKEND-002): 5 $ za deň domácnosť nezastaví
  if err is null then report := report || E'ok: bez mesačného rozpočtu domácnosti – 5 $ AI za deň nezastaví recepty\n';
  else report := report || 'FAIL: rozpočet domácnosti stále blokuje -> ' || err || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.register_receipt(h, repeat('b', 64), 'jpg', 'APP'); exception when others then err := sqlerrm; end;
  if err is null then report := report || E'ok: bez mesačného rozpočtu sa bloček nahrá\n';
  else report := report || 'FAIL: bloček po 5 $ AI -> ' || err || E'\n'; fails := fails + 1; end if;
  -- denný strop celej appky (10 $) ostáva ako poistka proti zneužitiu
  execute 'reset role';
  insert into public.ai_usage (household_id, fn, model, cost_usd) values (null, 'extract-receipt', 'gemini-3.8-flash', 6);
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  err := null; begin perform public.ai_allow(h, 'recipe-ai'); exception when others then err := sqlerrm; end;
  if err = 'AI_GLOBAL_LIMIT' then report := report || E'ok: denný strop celej appky (10 $) zastaví AI\n';
  else report := report || 'FAIL: globálny strop AI -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public.register_receipt(h, repeat('c', 64), 'jpg', 'APP'); exception when others then err := sqlerrm; end;
  if err = 'RECEIPT_LIMIT' then report := report || E'ok: denný strop celej appky zastaví aj nové bločky\n';
  else report := report || 'FAIL: globálny strop bločkov -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null; begin perform public._ai_global_day_exceeded(); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: vnútorný súčet nákladov AI nie je verejný\n';
  else report := report || 'FAIL: _ai_global_day_exceeded -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ------------------------------------------------- zdravé nákupy (health_data, 31. 12. 2026)
  insert into public.shopping_lists (household_id, name) values (h, 'Zdravie') returning id into nl;
  perform public.add_item(nl, 'Zdravé jablká', 1, 'kg', null, null, 'produce');
  perform public.add_item(nl, 'Nekúpený chlieb', 1, 'ks', null, null, 'bakery');
  insert into public.shopping_lists (household_id, name, is_private) values (h, 'Zdravie tajné', true) returning id into nl2;
  perform public.add_item(nl2, 'Tajná čokoláda', 1, 'ks', null, null, 'snacks_sweets');
  perform public.cook_recipe(h, 'zdravie-rizoto', 'Rizoto', 4, 60);
  execute 'reset role';
  update public.shopping_list_items set status = 'PURCHASED' where (list_id = nl and name = 'Zdravé jablká') or list_id = nl2;
  update public.shopping_lists set completed_at = now() where id in (nl, nl2);
  execute 'set local role authenticated';
  txt := public.health_data(h)::text;
  if txt like '%["Zdravé jablká", "produce"]%' and txt not like '%Nekúpený chlieb%' and txt like '%zdravie-rizoto%' then report := report || E'ok: zdravé nákupy – kúpené a uvarené áno, nekúpené nie\n';
  else report := report || 'FAIL: health_data -> ' || left(coalesce(txt, 'null'), 400) || E'\n'; fails := fails + 1; end if;
  if txt not like '%Tajná čokoláda%' then report := report || E'ok: zdravé nákupy neukážu súkromný zoznam\n';
  else report := report || E'FAIL: health_data prezradí súkromný zoznam\n'; fails := fails + 1; end if;
  -- s prečítaným bločkom sa nákup berie z bločku, nie z oboch; zľavy nie sú potraviny
  execute 'reset role';
  insert into public.receipts (household_id, uploaded_by, status, store_name, store_key, purchased_on, total, items_sum, image_path, image_checksum, source, origin, list_id)
    values (h, a, 'OK', 'Lidl', 'lidl', current_date, 5, 5, 'x', encode(sha256('zdravie'), 'hex'), 'APP', 'RECEIPT', nl) returning id into rid;
  insert into public.receipt_items (receipt_id, household_id, position, raw_name, name_key, quantity, line_total, category_id) values
    (rid, h, 1, 'Jablká gala z bločku', 'jablka gala z blocku', 1, 2, 'produce'), (rid, h, 2, 'Zľava z bločku', 'zlava z blocku', 1, -0.5, 'produce');
  execute 'set local role authenticated';
  txt := public.health_data(h)::text;
  if txt like '%Jablká gala z bločku%' and txt not like '%Zdravé jablká%' and txt not like '%Zľava z bločku%' then report := report || E'ok: zdravé nákupy – nákup s bločkom sa počíta raz a bez zliav\n';
  else report := report || 'FAIL: health_data s bločkom -> ' || left(coalesce(txt, 'null'), 400) || E'\n'; fails := fails + 1; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  err := null; begin perform public.health_data(h); exception when others then err := sqlerrm; end;
  if err = 'NOT_FOUND' then report := report || E'ok: zdravé nákupy cudzej domácnosti sa nedajú čítať\n';
  else report := report || 'FAIL: health_data cudzej -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  -- ---------------------------------------------------------------- anonym
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  -- cenník e-shopu: prihlásený ho číta len cez funkciu, tabuľky ani sťahovanie mu nepatria
  execute 'set local role authenticated';
  err := null;
  begin
    if jsonb_typeof(public.shop_catalog()) = 'array' then report := report || E'ok: cenník e-shopu pre prihláseného\n';
    else report := report || E'FAIL: shop_catalog\n'; fails := fails + 1; end if;
  exception when others then report := report || 'FAIL: shop_catalog -> ' || sqlerrm || E'\n'; fails := fails + 1; end;
  begin select count(*) into n from public.shop_products; exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: tabuľka výrobkov e-shopu je zamknutá\n';
  else report := report || 'FAIL: shop_products -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.dispatch_shop_prices(1); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: používateľ nespustí sťahovanie cien\n';
  else report := report || 'FAIL: dispatch_shop_prices -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  execute 'set local role anon';
  err := null;
  begin select count(*) into n from public.households; exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: neprihlásený nevidí nič\n';
  else report := report || 'FAIL: anonym -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.create_household('x'); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: neprihlásený nevolá funkcie\n';
  else report := report || 'FAIL: anonym funkcia -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.ai_allow(h, 'parse-voice'); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: neprihlásený nepoužije AI\n';
  else report := report || 'FAIL: anonym ai_allow -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.health_data(h); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: neprihlásený nevidí zdravé nákupy\n';
  else report := report || 'FAIL: anonym health_data -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.item_catalog(h); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: neprihlásený nevidí katalóg položiek\n';
  else report := report || 'FAIL: anonym item_catalog -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.shop_catalog(); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: neprihlásený nevidí cenník e-shopu\n';
  else report := report || 'FAIL: anonym shop_catalog -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;
  err := null;
  begin perform public.prepare_account_deletion(); exception when others then err := sqlerrm; end;
  if err like 'permission denied%' then report := report || E'ok: neprihlásený nespustí zmazanie účtu\n';
  else report := report || 'FAIL: anonym prepare_account_deletion -> ' || coalesce(err, 'prešlo') || E'\n'; fails := fails + 1; end if;

  execute 'reset role';
  raise exception E'TEST_REPORT fails=%\n%', fails, report;
end
$test$;
