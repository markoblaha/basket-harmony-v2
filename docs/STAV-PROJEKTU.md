# Stav projektu (odovzdanie pre ďalšiu reláciu)

Aktualizované 1. 1. 2027 (štartovacie ceny z e-shopu v zoznamoch a receptoch); 1. 1. 2027 („Týždeň“ namiesto Zdravého košíka); 31. 12. 2026 (plán s viacerými jedlami na deň a rozdelenie do nákupov); 30. 12. 2026 (oblúk vejára, plynulosť vejára a okien; tlačidlo Pridať namiesto mikrofónu; nový vzhľad celej appky „dotiahnuté sklo“); 17. 12. 2026 (plynulé zmiznutie odškrtnutej položky v nákupe; bod 11 – posun na „Položky navyše“; body 3, 5, 6, 12/14, 15 – karta nákupu, okno balenia, pridanie receptu, riadky s cenou, bubliny); 16. 12. 2026 (hľadanie a filter receptov – bod 13); 15. 12. 2026 (nadpis „Nákup na 2 recepty + položky navyše“, nová karta odhadu bez „Iný nákup“, výber zoznamu s receptami; vlastné položky sa zlučujú v DB, súčet v riadku nákupu, nová lišta nákupu; zoznam „Na recepty“ + „Moje položky“ s presným súčtom z receptov – návrh 2; spresňovanie balení v obchode a Spresniť výrobky – fáza 2); 14. 12. 2026 (zoznam s receptami – panely A+; úprava zoznamu počas nákupu, Domov bez zdvojeného nákupu; recepty v zozname po receptoch, aktívny nákup spolu; jedna surovina = jeden riadok nákupu); 13. 12. 2026 (odhad ceny nákupu – etapy 1–4, pozri nižšie a `docs/ODHAD-CIEN.md`); predtým 10. 12. 2026 (zoznam z receptov – množstvá, duplicity, názov; Nákupy – karty variant A, obchod v zozname, spájanie zoznamov; navigácia medzi záložkami; nový Domov – skupiny v paneloch, testovacia; audit dizajnu – etapa 1 a schválené návrhy v testovacej; nasadenie do ostrej 1. 12.). Pred prácou si prečítaj celé – je to krátke.

**Štartovacie ceny z e-shopu (1. 1. 2027, testovacia; do `main` a ostrej DB nič):**
- Čo domácnosť ešte nemá na bločku, má cenu z Košík.sk; po prvom bločku ju nahradí skutočná. Vďaka tomu má cenu 95 % receptov (predtým takmer žiadny).
  Pravidlá, meranie a slabiny: `docs/ODHAD-CIEN.md`, kapitola 11. Mapa druhov: `tools/ceny/druhy.txt`.
- **Pred zlúčením do `main`:** v ostrej DB spustiť `20270101180000_shop_prices.sql`, `20270101181000_shop_kinds_data.sql`, `20270101190000_shop_kinds_recipes.sql`,
  nasadiť funkciu `shop-prices` (bez overenia JWT, kontroluje tajný kľúč) a na prvé naplnenie dočasne pustiť `dispatch_shop_prices(4)` každú minútu (asi 2 hodiny).
- *Neoverené:* celý `core_test.sql` (spustené len nové kontroly cenníka); skutočný iPhone.

**Týždeň (1. 1. 2027, testovacia; do `main` a ostrej DB nič):**
- *Prečo:* majiteľ odmietol skóre, body, odznaky, úrovne aj kartu odmien („zbieram body na pumpe“) a chcel jeden prepojený systém, dotiahnutý v appke.
  Odmena je preto sám týždeň, ktorý sa zapĺňa fotkami uvarených jedál, a pravdivé užitočné vety. **Body, odznaky, skóre ani výzvy sa nevracajú.**
- *Kruh:* návrh jedál → rozdelenie do nákupov → nákup → varenie → pohľad späť. Stav jedla (uvarené · všetko máš · v nákupe · treba nakúpiť) sa neukladá,
  počíta ho `src/features/week/week.ts` z plánov a zoznamov; všetky obrazovky berú údaje z `useWeek` (`week/api.ts`).
- *Domov:* skupina „Tento týždeň“ hneď za najbližším nákupom (pás dní `WeekRail` + pás fotiek najbližších jedál). Nahradila Recepty, riadok Zdravý košík
  a Rýchlo (to isté je v „Pridať“). Keď nie je čo variť, ponúkne návrh jedál; od piatka na budúci týždeň.
- *Recepty → Týždeň* (`WeekPlan.tsx`, `?t=plan&w=-26…1`): jedlá a nákupy po dňoch, dozadu denník so sumami z bločkov, dopredu budúci týždeň.
- *Navrhnúť jedlá* (`suggest.ts`, `SuggestSheet.tsx`): voľné dni z knihy a vlastných receptov; rozhodujú obľúbené a už varené, ryba a strukoviny, spoločné čerstvé
  suroviny, čas cez pracovný týždeň; neopakuje 3 týždne. Zápis naraz cez `plan_recipes`, Vrátiť, potom sa samo otvorí Rozdeliť do nákupov.
- *Z čoho sú nákupy* (`WeekMix.tsx`): štyri riadky oproti zvyčajnému týždňu domácnosti (8 týždňov) a jeden recept na to, čo chýba. Od 8 potravín za týždeň.
  Vypínač je v Nastaveniach (`health`). Hranice sú zjednodušenie appky podľa smeru odporúčaní WHO, nie zdravotnícky nástroj. Skupiny potravín: `groups.ts`.
- *Koniec nákupu:* „Máš nakúpené na N jedál“ s fotkami a dňom varenia a najviac jedna veta o košíku, len keď platí (`TripEnd.tsx`). *Koniec varenia:* `CookDone.tsx`.
- *Porovnanie s ostatnými* nie je: pri pár domácnostiach by anonymné nebolo. Až od asi 20 domácností, so súhlasom a výpočtom v DB.
- `/health` presmeruje do Týždňa. Triedu `ok` na prvky v `.bhm` nedávať (všeobecný štýl z nej urobí zelený kruh), preto `done` a `yes`.
- *DB:* nová migrácia nie je. Platí `20261231160000_health_and_meals.sql` (`meal`, `plan_recipes`, `health_data`): **pred zlúčením do `main` spustiť v ostrej DB**, a to skôr ako appku.
- *Plán a rozdelenie:* viac jedál na deň (`recipe_plans.meal`); rozdelenie (`recipes/split.ts`, `SplitSheet.tsx`) = najmenej nákupov, aby bolo všetko čerstvé; recept sa nikdy
  nerozdelí na dva nákupy, raňajky sa kupujú najneskôr deň vopred. Dni so zatvorenými obchodmi: `shopsClosed`. Trvanlivosť `keepDays` je opatrný odhad.
- *Testy:* `week.test.ts`, `suggest.test.ts`, `groups.test.ts`, `split.test.ts`, `testy/tyzden.cjs` (celý kruh aj s DB; nespúšťať naraz s `nakup.cjs` a `recepty*.cjs` – rovnaký účet).
- **Neoverené:** skutočný iPhone; či návrhy jedál sedia chuti domácnosti; zaradenie potravín na väčšej vzorke názvov (pravidlo doplniť v `groups.ts`).
- *Staršie nálezy (neopravené):* `core_test.sql` má 3 zastarané kontroly (`dismiss_receipt_match`, `plan_recipes znova`, `plan_recipes zlúčenie`) a lokálne ho treba púšťať
  so `SKIP="ziadna"`; `testy/nakup.cjs` (krok 7), `testy/recepty-zoznam.cjs` (krok 6) a `testy/nadpis-odhad.cjs` sú spred nového vzhľadu z 30. 12.

**Oblúk vejára (30. 12., pokyn majiteľa „viditeľná grafika oblúka, ktorý prepojí bubliny“, testovacia; bez zmeny DB):**
- Bubliny všetkých úrovní ležia na jednej polkružnici, v `menu.ts` majú len uhol `a` (krajné vždy −90 a 90 – stoja na koncoch oblúka, stráži to test).
  Graficky je to jeden čistý pás s tenkým okrajom (`FanArc.tsx`), bez bodiek a žiary.
- **Všetky bubliny aj karty „Kam to nadiktuješ?“ sú v pokoji rovnaké** (majiteľ 30. 12.: trvalo zafarbená „odporúčaná“ bublina rušila vyskočenie).
  Farba znamená jediné: toto si práve vybral, alebo sa to vykoná pri pustení prsta. Na páse je farba len v pohybe: stopa za letiacimi
  bublinami, záblesk z ťuknutej bubliny, svetlo pod prstom pri ťahu.
- **Ponuka vyrastie na aktuálnej karte** (majiteľ 30. 12.): dole za oblúkom je husté matné sklo, smerom nahor sa rozmazanie aj farba plynule stratia
  a vrch obrazovky ostane ostrý. Vrstvy `.fog` v `plus.css`: `a` (4 px, vysoká), `b` (20 px, nižšia), `tint` (farba), `high` (len pri troch nákupoch
  v „Kam to nadiktuješ?“). Nehýbu sa, mení sa len krytie, a to každej zvlášť (krytie na spoločnom obale rozmazanie vypne); zatvorené sú skryté.
  V skúšobnom prehliadači bez grafického čipu je pri otváraní asi 20 snímok, bez skla asi 31 (tretia vrstva: 16). Na iPhone majiteľa je ponuka plynulá (potvrdil 31. 12.);
  ak by niekde sekala, prvá ide preč vrstva `a`. Ostrý pás pri pravom okraji snímok z Playwrightu pri dvojnásobnej hustote je chyba prehliadača, nie appky.
- **Podržanie tlačidla samo nič nespustí** (majiteľ 30. 12., predtým hneď diktovalo): prejsť na bublinu a pustiť = vybrať, pustiť inde = ponuka
  zmizne. Ťukanie je bez zmeny. Výnimky, aby ponuka nezmizla omylom: pustenie do 480 ms bez pohybu je pomalšie ťuknutie (ostane otvorená);
  po otvorení druhého výberu pod prstom sa v ňom nič nevyberie, kým sa prst nepohne o 18 px, a pustenie na mieste ho nechá otvorený.
- *Pohyb:* `.plus-wheel` vyrastie z tlačidla a bubliny aj obe polovice pásu sa roztvoria otáčaním okolo jedného stredu rovnakou krivkou `--plus-open`,
  bubliny pri tom postupne od stredu vyskočia (`--plus-pop`);
  druhý výber sa rozbehne po dráhe z bubliny, na ktorú človek ťukol. Kto mení krivku alebo dĺžku, mení ju len v `--plus-open`, inak sa pás od bublín odpojí.
- Farby pásu sú kryté (zmiešané s podkladom), aby v strede nebolo vidieť švík.

**Plynulosť vejára a všetkých spodných okien (30. 12., hlásenie majiteľa „okno po ťuknutí na bublinu seká“, testovacia; bez zmeny DB):**
- *Príčiny:* (1) pružinu bublín cez `linear(…)` a rast diktovania cez `clip-path` Safari grafickému čipu neodovzdá (overené v zdrojovom kóde
  WebKitu, `KeyframeEffect::canBeAccelerated`) – kreslí ich hlavné vlákno, ktoré v tej chvíli stavia okno; (2) hýbuce sa okno malo
  `backdrop-filter: blur(44px)`; (3) `inert` a `overflow: hidden` pri otvorení prepočítali celú stránku; (4) časti kódu sa sťahovali až pri otvorení vejára.
- *Pravidlá pre ďalšie animácie:* len `transform`/`translate`/`opacity`, len `cubic-bezier`, žiadne rozmazanie na niečom, čo sa hýbe.
- *Kód:* okná majú nepriehľadný podklad `--gl-sheet` a krivku `--sheet-ease` (`glass.css`, oddiel Pohyb); `components/cover.ts` zapne `inert` až po animácii;
  `lib/lazyPage.ts` (`lazyPart`) sťahuje obrazovky aj okná potichu po štarte; `afterFrame` v `AddHub.tsx` – najprv zareaguje bublina, okno sa stavia v ďalšom
  snímku; po výbere sa bubliny rozplynú na mieste (`.bye`); pri klávesnici sa okno dokĺže (`Sheet.tsx`).
- *Overené:* v prehliadači (4× spomalený procesor) prvý pohyb okna po ťuknutí 160 → 111 ms, vejára 203 → 115 ms; testy pridat, hlas, panely, navigacia.
  **Neoverené:** pocit na skutočnom iPhone.

**Tlačidlo Pridať – vejár namiesto mikrofónu (30. 12., schválené majiteľom aj s 5 doladeniami, testovacia; bez zmeny DB):**
- *Logika:* prvý ťuk = ČO (nadiktovať nákup, nový zoznam, bloček, recept), druhý = AKO alebo KAM. Podržanie a pustenie = hneď
  diktovanie do najbližšieho nákupu; dá sa aj jedným ťahom cez bubliny. Tlačidlo len pridáva, obrazovku neprepína. Bubliny a poradie
  sú rovnaké na každej záložke (rozhodnutie majiteľa – ďalšie nepridávať). Slovo „Pridať“ je v tlačidle, nie pod ním; celé je v lište.
- *Kód:* `src/features/plus/` – `menu.ts` (mapa bublín a mierenie prstom), `AddFan.tsx` (vejár, gestá), `AddHub.tsx` (čo ktorá bublina
  spustí), `SumSheet.tsx`; štýly `src/styles/plus.css`. Z iného miesta sa otvára `openAdd("receipt")` („+“ vo Výdavkoch).
  iPhone pustí mikrofón a výber súboru len priamo z dotyku – akcia po ťahu preto beží v `touchend`, nie v časovači.
- *Diktovanie:* `VoiceHost.tsx` (otvára `openVoice()`), hlavička = jeden riadok „Lidl · sobota 2. 1.“; deň sa berie z reči (`splitDay`),
  nový zoznam má to isté okno ako v Nákupoch (`NewListSheet`), predvolený deň je všade zajtra. „Hotovo“ počká na poslednú vetu. Po uložení
  človek ostane, kde bol, a hláška má Vrátiť + Otvoriť; po Vrátiť sa položky dajú poslať inam. Žiadosť nakupujúcemu sa vrátiť nedá.
- *Bloček:* pri fotení aj kontrole fotiek je vidieť „Nákup: nájde sa sám ▾“ a dá sa vybrať; po prečítaní upozornenie povie, pri ktorom
  nákupe skončil, s tlačidlom Zmeniť. *Suma:* ponúkne posledné nákupy bez bločku, inak za čo/kedy/kategória; Vrátiť ju zmaže.
  Starý „Ručný výdavok“ (`AddFlow.tsx`) je zrušený, všade je `SumSheet`.
- *Popri tom:* Recepty → Moje → „Nadiktovať“ otváralo vloženie odkazu; teraz je tam „Text“.
- *Testy:* `testy/pridat.cjs` (nový) a `testy/hlas.cjs` (upravený na nový postup). **Neoverené:** skutočný iPhone (podržanie, ťah,
  mikrofón, ponuka Nahrať bloček) a upozornenie po prečítaní bločku (stojí volanie AI). Ukážka v Pomoci má ešte starý vzhľad s mikrofónom.

**Nový vzhľad celej appky (30. 12., návrh schválený majiteľom, testovacia; do `main` a ostrej DB nič):**
- *Základ:* stavba a funkcie z V2, na ne vizuálna nadstavba `src/styles/glass.css` (načíta sa posledná v `main.tsx`; triedy `gl-*`,
  premenné `--gl-*`/`--g-*`, farby cez rolu témy). Ďalšie úpravy vzhľadu patria sem, nie do generovaného `mockup.css`.
- *Lišta a hlavička:* spodná lišta je plný pás s čiarkou nad aktívnou záložkou, v strede tlačidlo Pridať (nižšie).
  Záložky majú veľký názov vľavo, akcie a avatar (otvorí Viac) vpravo (`MkHeader sub`); otáznik je len na vnútorných obrazovkách,
  nápovedy záložiek zapína `useHelpFor`. Skupiny kariet: `Tray` (`solo` = jedna karta).
- *Domov:* najbližší nákup, najviac 2 ďalšie + „Všetky (n)“; nákup bez bločku do 3 dní má kartu navrchu (Odfotiť / Zadať sumu / Nemám).
  „Zadať sumu“ = `add_trip_expense` (migrácia `20261230150000_trip_expense.sql`); odfotený bloček sumu nahradí.
- *Zoznam, obchod:* pod surovinou cena z regálu len z bločkov (`ShelfLine`, bez známeho balenia nič); „položiek“ za každým „X z/zo Y“
  (`ofWord`); v lište nákupu je odhad a „bez ceny“ na dvoch riadkoch.
- *Recepty, varenie:* „mám doma“ stmavne; pri varení sa zvýrazní len to, čo je v texte receptu, „podľa chuti“ sa nedopĺňa; surovina je
  pri kroku, kde sa pridáva. Nový krok začína vždy hore (predtým sa začiatok textu schoval).
- *Výdavky:* pod sumou nízky graf (`MonthBars`), karta „Mesiace“ zrušená; potraviny sú jeden rozbaľovací riadok „Jedlo a pitie“
  (`moneyRows` v `areas.ts`; alkohol a „Jedlo von“ zvlášť) s rozdielom oproti minulému obdobiu; obchody ako riadky s čiarou; plus otvorí
  Odfotiť bloček / Pridať výdavok ručne. Cena výrobku `.gl-price`: veta o lacnejšom obchode len z cien na bločkoch.
- *Viac:* Treba vybaviť → Domácnosť → Farba a vzhľad → Pri zozname a nákupe → Nastavenia → Pomoc.
- *Opravené popri tom:* nečitateľné farby legendy v grafoch, otočená fajka v krúžku dokončeného nákupu, ikonky (soľ, chilli, masť…).
- *Overené:* typy, 652 testov, build; ťuknutia a kontrast textov v 5 farbách × svetlý/tmavý v prehliadači s testovacími údajmi, šírka 320 px,
  angličtina. **Neoverené:** iPhone; celý `core_test.sql` (spustený len blok k `add_trip_expense`).
- **Pred zlúčením do `main` spustiť v ostrej DB** migráciu `20261230150000_trip_expense.sql` (TESTOVACIA ju už má).

**Záložka otvárala nastavenia (17. 12., hlásenie majiteľa, testovacia):** Recepty → ikona profilu (nastavenia, `/more`)
→ iná záložka → Recepty otvorilo znova nastavenia. Príčina: lišta vracia záložku „tam, kde si ju opustil“ a nastavenia
otvorené z Receptov sa zapísali do radu Receptov (nesúviselo s tmavou témou – tú majiteľ prepínal práve v nastaveniach).
Oprava (`restoreChain` v `navStack.ts`): po návrate lištou sa obnovia len obrazovky vlastnej časti záložky; nastavenia
(`/more…`) a obrazovky inej časti (bloček z Domova, výdavky z Nákupov) nie. Platí pre všetky 4 záložky; testy v `navStack.test.ts`.

**Hľadanie a filter receptov (16. 12., bod 13, pokyn majiteľa z komentára v návrhovom dokumente, testovacia):**
- *Kde:* hlavná stránka Receptov (Kniha receptov) aj každá kategória / rýchly výber / zdroj (`CollectionPage`). Pod veľkým
  nadpisom pole „Hľadať v kategórii Polievky“ (hľadá len v nej) a vedľa tlačidlo filtra s odznakom počtu zapnutých volieb;
  pole s podkategóriami sa pri posúvaní prilepí pod hornú lištu (`RecipeSearchBar` v `recipes/RecipeFilter.tsx`, `.bhm.rfb`
  v `mockup/adapt.css`). Zapnuté voľby sú bubliny s × nad výsledkami (neprilepujú sa – lišta by mala 3 riadky).
- *Filter* (okno, `filter.ts`): zoradenie **Z toho, čo mám / Najrýchlejšie / Najlacnejšie** (tlačidlá sa presunuli sem
  z kategórie), čas do 30 min / 1 h / 2 h, náročnosť, mäso, bez alergénu (6 hlavných + „Ďalšie“). Tlačidlo ukáže počet
  („Ukázať 97 receptov“). Jeden filter pre celú knihu, platí do zatvorenia appky (sessionStorage `bh.recipeFilter`).
  Na hlavnej stránke zapnutý filter ukáže výsledky namiesto knihy; „Späť na knihu“ filter zruší.
- *Len skutočné údaje:* čas a náročnosť receptu z knihy len zo stránky zdroja (`book.pageMax/pageMin` z `verification.page.time`;
  „< 45 min“ = najviac 45, „> 60 min“ = horná hranica neznáma); recept bez nich filtrom času/náročnosti neprejde
  (náročnosť uvádza len ~500 z 1 430 receptov – okno to hovorí). „Bez alergénu“ vyradí aj recept so surovinou bez údaja.
  „Najrýchlejšie“ triedi podľa času zo stránky (recepty bez času na koniec).
- Počas písania do hľadania sa skryje spodná lišta (`kb-typing`) – časť pôvodnej sťažnosti bodu 13.

**Zápražka sa nekupuje, jej suroviny áno (17.–19. 12., pokyn majiteľa, testovacia):** potravina s `made: true` (`foods.ts`,
zatiaľ len `zaprazka`) sa do nákupu neprenáša. Jej suroviny sú v dátach receptu `ingredients[].how.items` (riadky ako surovina,
množstvo zo zdroja, neprepočítava sa) – recept ich ukáže ako skupinu „Zápražka“ na „mám doma“ a čo doma nie je, ide do nákupu
(`prepItems` v `logic.ts`, použité v `mergeIngredients` a `BookIngredients`). Masť sa spojí s masťou receptu, múka je zásoba
(predvolene „mám doma“). Pri zápražke „pripravíš doma“ (`kb.made`), bez „skontroluj obal“. Návod „Ako pripraviť“ (`PrepBox`)
na celú šírku pod surovinou: Suroviny, Postup (kroky v krúžkoch), odkaz na zdroj alebo „Zdroj: …“ (`how.src`, keď adresa nie je).
Prechod receptov: zápražka je v 31 receptoch, samostatnou surovinou len v 2 (`hovadzi_gulas`, `zajac_na_sipkovej_omacke`);
v ostatných je len v postupe a múka aj tuk sú v surovinách (nič sa nepridáva).
Množstvo (19. 12., majiteľ: „hľadať menšie množstvo“): pôvodný Toprecepty „Jíška do zásoby“ (250 g + 250–300 g) nahradený
zápražkou na jedno jedlo z receptu knihy **Držková polievka (Kuchyňa Lidla, Roman Paulus, 4 porcie)**: 2 lyžice bravčovej masti
+ 2 lyžice hladkej múky, kroky doslovne (2. veta skrátená na „Necháme vychladnúť.“ – pokračovanie hovorí o polievke). Na webe
sa samostatný hodnotený recept v lyžiciach nenašiel. Zdroj neuvádza maslo ako náhradu, preto ho tam nie je.
**Pred zlúčením do `main` spustiť v ostrej DB** (TESTOVACIA už má):
`with h as (select '{"title":"Zápražka","src":"Kuchyňa Lidla – Roman Paulus (Držková polievka)","orig":"Držková polievka (Kuchyňa Lidla,
Roman Paulus): 2 lyžice bravčovej masti, 2 lyžice hladkej múky. V malom hrnci zohrejeme 2 lyžice bravčovej masti, prisypeme múku a
pripravíme tmavšiu zápražku. Necháme vychladnúť a za stáleho miešania prelejeme do vriacej polievky.","ingredients":["2 lyžice bravčovej
masti","2 lyžice hladkej múky"],"steps":["V malom hrnci zohrejeme 2 lyžice bravčovej masti, prisypeme múku a pripravíme tmavšiu zápražku.",
"Necháme vychladnúť."],"items":[{"food":"mast","qty":2,"unit":"lyzica","label":"bravčová masť","orig":"2 lyžice bravčovej masti"},
{"food":"muka","qty":2,"unit":"lyzica","label":"hladká múka","orig":"2 lyžice hladkej múky"}]}'::jsonb as how)
update book_recipes z set ingredients = (select jsonb_agg(case when e->>'food'='zaprazka' then jsonb_set(e,'{how}',(select how from h))
else e end order by o) from jsonb_array_elements(z.ingredients) with ordinality t(e,o)), updated_at = now()
where id in ('hovadzi_gulas','zajac_na_sipkovej_omacke');` (zalomenia riadkov v texte JSON pri kopírovaní spojiť).
Tekvicové a rebarborové pyré sa prenášajú ďalej. Už vytvorené zoznamy sa nemenia.

**Plynulé zmiznutie odškrtnutej položky v nákupe (17. 12., pokyn majiteľa, testovacia):** (`ShopScreen.tsx` `foldOut`)
- Príčina skoku: zbalenie riadku (`.row.ckout` → `ckcollapse`) používalo neplatnú `var(--ease-out)`, takže sa nespustilo
  a riadok zmizol naraz – všetko pod ním poskočilo o jeho výšku. Navyše zbaľovalo od pevných 110 px a nadpis oddelenia
  pri poslednej položke zmizol bez animácie.
- Doladenie (17. 12., druhé hlásenie majiteľa – „skáče pri prvej položke pod kartou“), merané po snímkach:
  medzera 16 px medzi oddeleniami ostávala okolo zbaleného nadpisu aj karty a zmizla naraz (skok 32 px) → `fold` ju
  „zje“ záporným okrajom; zmenšenie karty malo krivku „rýchlo na začiatku“ (29 px za snímku) → rovnomerná
  `cubic-bezier(.4,0,.2,1)` 0,5 s; na konci zoznamu prehliadačové ukotvenie posunu skočilo o 66 px → `overflow-anchor: none`
  na `.scr.shop > .sc`. Teraz najväčší posun 12 px za snímku vo všetkých prípadoch; test krok 15 stráži max 16 px.
- Teraz: riadok sa zbalí zo svojej skutočnej výšky (aj min-height, okraje) za 360 ms; posledná položka oddelenia zbalí
  aj nadpis a kartu oddelenia. Riadok ostane zbalený („gone“), kým ho údaje neodstránia (inak by na snímku vyskočil);
  pri chybe zápisu sa vráti. Riadok vrátený z košíka (aj celé oddelenie) sa plynulo rozbalí.
- Zoznamy to už mali (WAAPI v `SwipeRow`: `collapseRow` / `enter`, bez `var(--ease-*)`), tam sa nič nemenilo.
- Test: krok 15 meria posun prvku pod riadkom po snímkach (predtým 1 skok o 72 px, teraz ~30 krokov).

**Bod 11 – pridávanie položiek navyše (17. 12., pokyn majiteľa, testovacia):** (`ListView.tsx`)
- Ťuk na bublinu „Často kupuješ“ alebo pridanie vlastnej položky v zozname s receptami: obrazovka sa hneď plynulo
  posunie, hlavička „Položky navyše“ je 10 px pod lištou (ak tam už je, nehýbe sa), nová položka navrchu sekcie zasvieti.
  Sekcia je na konci zoznamu – pod zoznam sa doplní len chýbajúce voľné miesto. Surovina, ktorá patrí receptu, posun nespustí.
- S klávesnicou (okno písania) je „Položky navyše“ navrchu okna; po pridaní sa okno vráti hore.
- Zasvietenie (`.row.flash`) predtým nebežalo kvôli neplatnej `var(--ease-out)` – nové `bh-added` má krivku priamo.
- Otázka „Mlieko – to z receptov?“ je teraz nad bublinami (prop `ask` v `Composer`), hore by zakryla hlavičku.
- Test: `testy/nakup-moje.cjs` krok 17.

**ČAKÁ NA MAJITEĽA – body 12/14 finálny návrh na schválenie (17. 12.):** https://claude.ai/artifact/8h5t7oA7RkkT1FxCi314HH
(snímky z testovacej appky, 4 pravidlá cien, 3 rozhodnutia A–C). Majiteľ chcel finálny návrh pred schválením a požiadal
o pripomenutie, ak zabudne. Pri tom opravené: rámček pri surovine receptu s počtom balení („1 bal · ~2,39 €“, `sumLabel`),
detail položky „Bežná cena 0,99 € za 1 l“ + sivo €/l (predtým „/ ks“). Po schválení: bodka „1 bal.“, ikonky čedar/droždie/majonéza.

**Body 3, 5, 6, 12/14, 15 z návrhového dokumentu (17. 12., pokyn majiteľa, testovacia):**
- *Bod 3 – karta aktívneho nákupu* (`ShopBar.tsx`, `src/styles/shopbar.css`, stav v `ShopScreen.tsx`): veľká karta (kruh
  N z M, „Zostáva“, riadok „ešte ~X € · N položiek bez ceny“, suma v košíku, lišta po úsekoch – 1 úsek = 1 výrobok, nad
  24 výrobkov súvislá lišta) a pod lištou recepty, ktoré sa pri nedostatku miesta plynulo posúvajú sprava doľava.
  Malá karta: kruh so sumou v košíku, vedľa lišta + čas v jednom riadku, pod tým recepty. Správanie: začína veľká;
  ťuk na položku alebo scroll → malá; ťuk na malú → veľká, späť malá po ďalšom ťuku/scrolle alebo po 5 s. Posun obsahu
  spôsobený samotným zväčšením (prehliadač drží pozíciu) sa 0,7 s neberie ako scroll.
- *Bod 15:* „Často kupuješ“ = 10 bublín v jednom posuvnom rade, v bubline balenie a cena („1 l · ~0,99 €“).
- *Body 12/14* (`ListParts.tsx` `RowInfo`/`RowSum`, `generalName.ts`): riadok ostáva, cena v jemnom rámčeku pod
  množstvom, jeden súčet na riadok; štítok bločku + obchod; €/kg či €/l len pri tovare na váhu/objem (nikdy €/ks);
  balený tovar (`countPacked`) v baleniach („1 bal. · ~2,39 €“). Hlavička „Položky navyše“ s ikonou košíka.
  Otázka pri všeobecnom názve („Šunka – to z receptov?“ → „Áno, to isté“ / „Nie, iný výrobok“; rodovo neutrálne).
  **Predvoľba `rowPrices` je teraz zapnutá** (14. 12. bola vypnutá podľa návrhu 2; majiteľ 17. 12.: ceny v riadkoch sú to, čo sa mu páči najviac).
- *Bod 5 – otázka na balenie* (`PackQuestion.tsx`, `packAsk.ts`): okno v strede s rozmazaným pozadím, koliesko
  s rozsahom podľa výrobku (štvrtina až 4× bežných balení), rýchle voľby z bločkov, „Predáva sa na kusy“,
  „Potvrdiť 500 g“, „Preskočiť“. Plienky, obrúsky, tablety a pod. sa pýtajú v ks (30 vs. 60 ks mení cenu za kus).
  Otázky sú stále za nastavením „Spresňovať balenia“ (predvolene vypnuté).
- *Bod 6 – pridanie receptu do zoznamu* (`AddRecipeSheet` v `features/recipes/sheets.tsx`): „Nový zoznam“ zvýraznený
  s „Predvolené“; existujúce zoznamy ako karty 6B (krúžky receptov, počet položiek, deň); po výbere zoznamu „+ recept“,
  pole názvu zmizne, tlačidlo „Pridať do „…““.
- *Test:* `testy/nakup-moje.cjs` krok 13 (malá/veľká karta, úseky musia mať výšku) – 16/16 na nasadenej testovacej appke.

**Odškrtnutie v nákupe (bod 16) a tlmené krúžky receptov (návrh 4A) (16. 12., pokyn majiteľa, testovacia):**
- *Košík* (`ShopScreen.tsx`, štýly `.cart-hint`/`.cart-lst` v `prototyp/css/polish.css`): kúpená položka ide do „V košíku“
  na konci zoznamu; sekcia je predvolene otvorená, pod nadpisom veta „Ťuknutím položku vrátiš do zoznamu“, riadky
  stlmené (opacity .72) s jemným preškrtnutím (1,5 px, tlmená farba). Ťuk vráti položku do aktívneho zoznamu.
- *Ťuknutie na položku:* fajka + jemné preškrtnutie cez stred názvu (animované, 1,5 px).
- *Krúžky receptov* (`.rmk` v `src/styles/shopbar.css`, všade): tenký obrys v tlmenej farbe receptu, písmeno vo farbe
  textu (predtým plný sýty krúžok s bielym písmenom). Na fotke receptu (`.rp-thm`) nepriehľadné pozadie kvôli čitateľnosti.
- **Nájdená chyba (neopravená celoplošne, čaká na majiteľa):** od 2. 11. (commit `1106257`) sú `--ease-out`, `--ease-in`,
  `--ease-spring` definované samy na seba (`--ease-out: var(--ease-out)` v `src/styles.css` a `prototyp/css/polish.css`)
  → neplatné → každá animácia/prechod s `var(--ease-*)` sa vôbec nespustí (napr. pôvodné preškrtnutie pri ťuknutí).
  Pôvodné hodnoty: out `cubic-bezier(.2,.8,.2,1)`, in `cubic-bezier(.4,0,1,1)`, spring `cubic-bezier(.34,1.3,.64,1)`.
  Nové preškrtnutie používa krivku priamo. Celoplošná oprava zapne veľa animácií naraz → treba preklikať appku.
- *Test:* `testy/nakup-moje.cjs` krok 16 (košík na konci, veta, preškrtnutie 1,5 px, stlmenie, vrátenie, animácia pri
  ťuknutí, tlmený krúžok) – 16/16 na nasadenej testovacej appke.

**Výmena zemiakového šalátu (20. 12., pokyn majiteľa, `davka35`, batch 63, len testovacia DB):** šalát z fajnrecepty.sk
bol nezrozumiteľný (majonéza v krokoch 7–9 bez nadpisu, majonéza chýbala v surovinách) → nahradený receptom
**Zemiakový šalát** (Apetit, redakcia, Apetit 2014/12, „Sezona: Vánoce“, 5 porcií, < 90 min, veľmi ľahké) so skupinou
surovín **Na majonézu** (žĺtok, horčica, soľ, vínny ocot, 150 ml oleja) a vlastnými krokmi na domácu majonézu. Recept
nemá vajcia ani hrášok (tak je na stránke); alternatíva s kupovanou majonézou 250 ml a vajcami = Apetit „Tradiční
bramborový salát“. Starý recept `zemiakovy_salat_s_majonezou` je v DB `quarantine` (nezmazaný), jeho súbor a fotky
z repozitára odstránené. Fotka je zo stránky receptu (šalát v pozadí pri kaprovi). linka/overit/presne = 0 chýb.

**Vianočné recepty a zemiakový šalát s majonézou (15. 12., pokyn majiteľa, `davka34`, batch 62, len testovacia DB):**
- *Kontrola, čo už kniha má:* šošovicová (5×), fazuľová (4×), kapustová (Apetit), vianočná kapustnica, vianočná rybacia
  polievka z kapra, vianočný kapor, bobáľky, vianočka, medovník, makovník, orechový závin, šúľance, cukrovie – áno.
- *Pridané (6, značka `sviatocne`):* **Zemiakový šalát s majonézou** (fajnrecepty.sk – odkaz od majiteľa; blog autorky
  „Kuchárka“ s vlastnou fotkou a 38 hodnoteniami, nie redakcia – výnimka na pokyn majiteľa; fotka 800 px = `male_fotky`),
  Vyprážaný kapor so zemiakovým šalátom, Kapor na čierno so slivkovou omáčkou, Štedrák, Biskupský chlebík (všetko Kuchyňa
  Lidla), Hubový kuba (Apetit, redakcia; Ryža a obilniny). Nové potraviny `praclik`, `vegeta` (s alergénmi, `check`).
- *Vyradené:* polievka zo sušených hríbov Lidl (stránka „18 porcií“ z 2 l vývaru), vianočná štóla Lidl („0 porcií“),
  kapor s kyslou kapustou a šunkou (nie tradičný), „Kuba“ Apetit 2017 (vybraný vianočný „Hubový kuba“).
- *Kontroly:* linka, overit, presne = 0 chýb. `presne` nevie čítať fajnrecepty.sk (0 riadkov) → šalát porovnaný ručne
  riadok po riadku (rozdiel len „ČL“ → „lyžička“, „1/4“ → „¼“; „Kúpiť zeleninu“ je reklamný odkaz). `overit.py` pozná
  pravidlo „v robote“ → „v kuchynskom robote“, slovník `trhan`→`laman`. Biskupský chlebík: „Čas odležania ovocia:
  12 hodín“ je tip pri 1. kroku (stĺpec `wait` appka neukazuje). Do ostrej DB pri zlúčení do `main`.

**Nadpis s počtom receptov, karta odhadu, výber zoznamu pri recepte (15. 12. večer, pokyn majiteľa, testovacia):**
- *Nadpis* (`recipeTrip.ts`, `TripTitle.tsx`): zoznam z receptu (v DB sa volá ako prvý recept) sa ukazuje ako „Nákup na
  jeden recept / na 2 recepty / na 5 receptov“ – aj pri jednom recepte, recepty sú pod ním. Keď sú v ňom aj vlastné
  položky (to, čo zoznam ukazuje v „Moje položky“), pribudne „+ položky navyše“ (v zozname pod nadpisom, na Domove
  a v Nákupoch menším za nadpisom). Vlastný názov („Lidl“, „Víkend“) ostáva vždy, bez „+ položky navyše“. V hláškach,
  výbere zoznamu a tlačidlách je krátky názov („Nákup na 2 recepty“). Bez zmeny DB.
- *Karta odhadu* (`ListView.tsx`, štýly `.est-*` v `prototyp/css/polish.css`): „Odhad nákupu · 7 položiek“, veľká suma
  a vedľa rozpätie, „3 položky bez ceny“ (keď odhad nezahŕňa všetko), pod tým **Nakupovať cez celú šírku**
  (Pokračovať v nákupe / Sledovať). Prázdny zoznam tlačidlo nemá. **„Iný nákup“ zrušené:** databáza aj Domov dovoľujú
  nakupovať naraz v dvoch zoznamoch, len táto obrazovka to blokovala – teraz je Nakupovať aj tu a pod ním riadok
  „● Nakupuješ aj: Nákup na jeden recept ›“, ktorý vedie do toho nákupu.
- *Kam pridať recept* (`AddRecipeSheet` v `recipes/sheets.tsx`, štýly `.lpick`/`.lp-*`): namiesto čipov riadky – fotky
  receptov, názov zoznamu, pod ním jeho recepty bez zátvoriek („Americké pancakes, Palacinky“), vpravo deň, fajka pri
  vybranom. V košíku receptov (`CartPage`) má riadok zoznamu tiež jeho recepty.
- *Test:* `testy/nadpis-odhad.cjs` (8 krokov: nadpis 1 → 2 recepty → + položky navyše, výber zoznamu sa zmestí na
  obrazovku, karta odhadu, nakupuješ aj inde, Domov a Nákupy, svetlý 360 px). `testy/recepty.cjs` upravený (12/12).
  `testy/recepty-zoznam.cjs` krok 6 hľadá staré panely receptov (`.rsec-t`) spred „Na recepty“ (15. 12.) – zlyháva už
  pred touto zmenou, treba ho prepísať na nový panel.

**„Pre mňa“ = jedno množstvo v jednej jednotke (15. 12. večer, oprava podľa majiteľa – platí namiesto bodu nižšie):**
- *Pravidlo majiteľa:* „500 g na recept + 1 ks pre mňa, ALEBO namiesto kusu 200 g → spolu 700 g. Nie recept + 200 g +
  1 ks.“ Vlastná položka výrobku je jedna: rovnaký druh jednotky sa sčíta, **iný druh nahradí** doterajšiu
  (DB `add_item`, migrácia **`20261215160000_add_item_own_single.sql`**, vracia `replaced`, `prev_quantity`, `prev_unit`;
  len testovacia DB). Pri písaní sa nahradenie vždy oznámi („pre teba teraz 1 kg · namiesto 2 ks“ + Vrátiť).
- *„Aj pre mňa“* (`ForMe.tsx`) **nastaví** množstvo, nepridáva navrch: prepínač ks | g/ml (podľa receptu), − číslo +
  (krok podľa receptu: 10/50/100/250), náhľad „Spolu na nákup: 700 g“ tým istým výpočtom ako nákup (`buyParts`
  v `recipeSections.ts`), Uložiť. Keď už niečo pre teba je, tlačidlo je „Pre mňa: 200 g“ a výber začne od toho;
  staršie duplikáty toho výrobku Uložiť zlúči do jedného (Vrátiť ich vráti).

**Gramy/ml pre mňa sa sčítajú s receptom, kus ostane kus; jednotné počty (15. 12. popoludní, pokyn majiteľa, testovacia):**
- *Pravidlo (rovnaké v DB aj v appke):* vlastná položka sa pripočíta k vlastnej rovnakého výrobku (`public.item_key` =
  `itemKey` v `qty.ts` – „rožky“ = „Rožok“; parita overená testom) v **rovnakom druhu jednotky** (g/dkg/kg, ml/dl/l,
  ks, bal) v jednotke riadku (500 g + 1 kg = 1500 g); kusy a gramy sa nesčítajú (nevieme, koľko váži kus – žiadne
  odhady). Nové pridanie s poznámkou ostane samostatné. Migrácia **`20261215140000_add_item_merge_units.sql`**
  (nahrádza pravidlo z `…120000`; obe len v testovacej DB, do ostrej pri zlúčení do `main`, v tomto poradí).
  `add_item` vracia pri spojení `added` + `unit` (Vrátiť odpočíta presne pridané). `accept_request` sa nemenil
  (schválená žiadosť je riadok iného člena; v nákupe sa aj tak ukáže v súčte).
- *(nahradené vyššie)* „Aj pre mňa“ s ponukou „+ 1 ks“ / „+ množstvo receptu“. V zozname pri surovine riadok „✎ 500 ml + 1 ks pre teba“.
- *Nákup:* rovnaký výrobok podľa `itemKey` (aj iný tvar slova); vpravo súčet po jednotkách pod sebou („750 ml“ /
  „+ 1 ks“), kusy vždy na konci; ⋮ zarovnané. Tlačidlo „ešte N“, „V košíku (N)“ a obrazovka sledovania nákupu
  počítajú **výrobky** ako lišta (predtým riadky – „Zostáva 11“ vs. „ešte 16“). Košík tiež po výrobkoch.
- *Čiara postupu:* malá žiariaca bodka (10 px) namiesto veľkého kruhu.
- *Testy:* `qty.test.ts`, `recipeSections.test.ts`, `core_test.sql` (+3), simulácia `testy/nakup-moje.cjs` 15 krokov.

**Vlastné položky bez duplikátov, súčet v nákupe, lišta nákupu (15. 12., pokyn majiteľa „Pomaranč 2-krát, +1 +1“, testovacia):**
- *Príčina duplikátov:* spájanie robil len frontend podľa načítaných dát; dvojité ťuknutie na „Aj pre mňa“ (alebo dve
  rýchle pridania) prišlo do DB skôr, než sa zoznam obnovil → dva riadky. *Oprava v DB:* migrácia
  **`20261215120000_add_item_merge_own.sql`** – `add_item` zamkne zoznam a vlastnú položku v ks/bal **bez poznámky**
  pripočíta k existujúcemu otvorenému vlastnému riadku (rovnaký `name_key`, bez `needs`/`recipe_keys`); vráti
  `merged: true` a nové množstvo (Vrátiť v `useSmartAdd` potom len odpočíta). Položky v kg/g/l, s poznámkou a z receptov
  sa nespájajú. Žiadosti iného člena počas nákupu bez zmeny. **Len testovacia DB; do ostrej pri zlúčení do `main`.**
- *Riadok aktívneho nákupu* (`shopGroups` v `recipeSections.ts`): vpravo **jeden súčet** recept + moje po jednotkách
  (ks/bal spolu, kg→g, l→ml; „podľa potreby“ sa nepripočíta) – napr. „6 ks“, „500 g + 1 ks“, „1,5 kg“; pod názvom rozpis
  raz: „P 2 ks · ✎ 4 ks pre teba“. Zrušené „+1 +1“. Staré duplicitné riadky v zozname sa zobrazia ako súčet (v DB ostali).
- *Lišta nákupu* (`ShopBar.tsx`, `shopbar.css`): 1. riadok obchod + Pomoc/Upraviť/Ukončiť; 2. kruh, „Zostáva N“ +
  čas, vpravo suma „v košíku“; 3. čiara priebehu + čip receptov; recepty sa rozbalia 10 px pod čiarou.
- *Testy:* `core_test.sql` (rožok 6+2=8 v jednom riadku, kg/poznámka zvlášť, recept sa nespája), `recipeSections.test.ts`
  (+4), nová simulácia **`testy/nakup-moje.cjs`** (12 krokov: dvojité „Aj pre mňa“, písané „vajcia“, rýchle 2× Pomaranč
  + „Pomaranč 1 kg“, kontrola DB, súčty v nákupe, zlomy slov, pretekanie, lišta v tmavom/svetlom vzhľade 360 px,
  odškrtnutie kúpi všetky riadky; `KEEP=1` nechá dáta).

**Zoznam „Na recepty“ + „Moje položky“, presné množstvá z receptov (návrh 2, pokyn majiteľa 14. 12. – „zrušiť
automatický prepočet na balenia, presný súčet z receptov a oddelene moje položky“, testovacia):**
- *Jeden výpočet množstva* pre zoznam, detail, nákup aj odhad ceny: `src/features/lists/amounts.ts` (`recipeAmount` =
  presný súčet z `needs` – „750 g“, „1 lyžica + 150 g“ –, rozpis po receptoch; `priceQty` = s čím počíta odhad ceny).
  Balenia sa v zozname už nepočítajú; odhad ceny si ich prepočíta sám (potreba v g/ml → celé balenia).
- *Zoznam:* panel **Na recepty** (`RecipePanel.tsx`): karty receptov s fotkou a farebným písmenom (P, A, S…), ťuk na
  kartu = len suroviny toho receptu („Všetky recepty“ vráti), suroviny po oddeleniach v poradí obchodu, vpravo presný
  súčet, pod názvom písmená receptov s množstvami. Ťuk na riadok rozbalí rozpis po receptoch, „Spolu na recepty“,
  odhad ceny s vysvetlením a tlačidlá **Mám doma** / **Aj pre mňa** / ⋯ (detail). Množstvo z receptov sa ručne nemení
  (mení sa porciami); „Aj pre mňa“ pridá vlastnú položku. Panel **Moje položky** = vlastné položky ako napísané (stepper).
- *Ceny:* v riadkoch len so zapnutým Nastavenia → „Ceny pri položkách“ (`rowPrices`, predvolene vypnuté); inak v súčte
  a v detaile položky.
- *Aktívny nákup:* jeden riadok na výrobok, vpravo „200 g + 1 ks“, pod názvom „P 200 g · ✎ 1 ks pre teba“; písmená
  receptov rovnaké ako v zozname (`listRecipeMarks`).
- *Pridanie vlastnej položky, ktorú už chcú recepty:* hlásenie „… · recepty už chcú 750 g“ s Vrátiť (`useSmartAdd`).
- *Mám doma v zozname:* `set_item_home` odoberie surovinu (len tú jednu položku, ako potiahnutie) a zapíše ju do „Doma
  máte“ jej receptov; Vrátiť = `unset_item_home`. Migrácia **`20261215090000_item_home.sql`**.

**Spresňovanie balení v obchode, Spresniť výrobky (fáza 2, pokyn majiteľa 14. 12., testovacia):**
- *Prečo:* odhad receptu potrebuje vedieť, koľko gramov je v balení (šunka, chorizo); bloček to často nepíše.
- *Nastavenia → „Spresňovať balenia v obchode“* (`packAsk`, v zariadení, predvolene vypnuté). V nákupe appka vyberie
  najviac 4 veci (`packAsk.ts`): balený tovar z bločkov bez známej veľkosti; poradie suroviny receptu s potrebou v g/ml →
  kupované opakovane → ostatné. Nie vážený tovar, nie výrobok so známou veľkosťou, nie to, čo sa bežne predáva na kusy
  či váhu (zelenina, ovocie, pečivo bez balenia v g/ml). Výber sa uloží v zariadení pre ten nákup (`bh.pack.<nákup>`).
- Riadok má značku „g?“. Ťuk ho odškrtne ako vždy a nad tlačidlom konca nákupu sa ukáže neblokujúca otázka
  (`PackQuestion.tsx`): návrhy (veľkosti iných výrobkov druhu, inak bežné balenia), Iné… (g/ml/ks), Predáva sa na kusy,
  Preskočiť, „Otázka 1 z 3“; nezvyčajná veľkosť → „Naozaj 1 kg?“. Odpoveď → hlásenie s Vrátiť; v košíku „150 g v balení“.
- *Databáza* (migrácia **`20261215100000_pack_sizes.sql`**): odpoveď sa uloží pri položke (`pack_answers`, `answer_pack`)
  a k výrobku sa zapíše až **po spárovaní s bločkom** (spúšťač na bločkoch): riadok bločka podľa výrobku z odhadu pri
  začatí nákupu, inak zhoda slov; dva rôzne rovnako dobré riadky → appka nehádá („Nenašli sme na bločku“). Výrobok bez
  veľkosti ju dostane (`products.size_source = 'trip'`), iná veľkosť → „Skontrolovať“, vážený riadok alebo nekúpená
  položka → nič. AI zjednotenie výrobkov veľkosť od človeka (`'user'`) neprepíše; z obchodu prepíše len inou veľkosťou
  z bločka (odpoveď ide na kontrolu).
- *Výdavky → Spresniť výrobky* (`SizesPage.tsx`, predtým „Doplniť veľkosť“): „Balenie poznáme pri X % nákupov“,
  Skontrolovať (Platí 150 g / Nechať 100 g), Nenašli sme na bločku (vyber riadok bločka), Z nákupu (zapísané / čaká na
  bloček), Chýba veľkosť (suroviny z receptov prvé, aj keď sa druh inak sleduje za kus). Karta vo Výdavkoch ukáže
  „Skontroluj N balení z nákupu“ pred „Doplň veľkosť“.
- *Detail položky:* pri odhade s bežným (nie známym) balením tlačidlo **Spresniť veľkosť balenia** – zapíše veľkosť
  priamo k výrobku, s ktorým odhad počíta (`set_product_size`, platí pre všetky jeho nákupy).
- Nespravené (zámerne, malý prínos): riadok „spresnené z nákupu“ v detaile bločka; zdieľanie veľkostí medzi domácnosťami.

**Stav nasadenia (15. 12.):** obe migrácie (`20261215090000_item_home`, `20261215100000_pack_sizes`) sú v **testovacej**
DB (na lokálnej kópii schémy predtým `core_test.sql`: 226 kontrol, `fails=0`, z toho 29 nových). Overené na testovacej
adrese: „Mám doma“ + Vrátiť (položka sa vráti s rovnakými potrebami), otázka v nákupe (Chorizo → 80 g → záznam
`pending` v `pack_answers`), Spresniť výrobky (pokrytie 57 %, Z nákupu, Chýba veľkosť), Výdavky bez chýb, oba vzhľady.
Do ostrej DB pri zlúčení do `main`, **pred** appkou.

**Zoznam s receptami – panely „A+“ (14. 12. 2026, výber majiteľa z variantov https://claude.ai/artifact/Whegjkictaa1GJ88vYQUE3, testovacia; panely receptov 15. 12. nahradil panel „Na recepty“ – vyššie):**
- Vlastné položky a každý recept sú panel ako skupiny na Domove (`.rgrp`, `list-recipes.css`): svetlo z rohu vo farbe
  témy, tenký okraj, karta surovín so zaoblením 22 v paneli 28. Hlavička: fotka 52 px, celý názov (až 3 riadky),
  „porcie · suroviny“ a cena ako štítok, „…“ ako okrúhle tlačidlo. Vlastné položky = sivý panel s ceruzkou, počtom
  a súčtom. „Doma máte“ je päta panelu receptu. Bez receptov je zoznam len karta položiek (ako doteraz).
- Riadok suroviny v recepte: štítok „potrebné 250 ml“ (`.rneed`) a pod ním „aj na: …“ (`.ralso`, názvy receptov bez
  zátvoriek cez `splitDish`). Údaje idú zo štruktúry (`SectionRow.need/extra/also` v `recipeSections.ts`, `RecipeNeed`
  v `ListParts.tsx`), nie z rozdelenia textu poznámky. Okno pridávania (pri písaní) ostalo po starom.
- Databáza bez zmeny. Kontrola UI ↔ DB na zozname s 3 receptami: položky každého panelu, potreba receptu, „aj na“
  a „Doma máte“ zodpovedajú `shopping_list_items.needs` a `recipe_plans.home`; súčet panelov 16,33 € = odhad ~16 €
  (spoločná položka sa delí medzi recepty). „0,5 ks“ ľadového šalátu pri potrebe 0,25 je zámerné (`roundQty`: kusy
  po polovičkách).
Overené: `npm run check`, `testy/recepty-zoznam.cjs` 10/10 (upravený na nové štítky), `testy/recepty.cjs` 12/12,
`testy/nakup.cjs` 13/13, snímky tmavý aj svetlý režim (svetlý: tmavšia dlaždica ceruzky kvôli kontrastu). Neoverené na iPhone.

**Úprava zoznamu počas nákupu, Domov bez zdvojeného nákupu (14. 12. 2026, snímky majiteľa, testovacia):**
- *Domov:* zoznam, v ktorom sa práve nakupuje, je len v „Aktívne nákupy“. Skupina Nákupy ho nepočíta („1 otvorený“)
  a keď iný otvorený zoznam nie je, počas nákupu sa vôbec neukáže (`waiting` v `HomePage.tsx`). Nákupy (záložka) to už robili.
- *Počas nákupu sa dalo len odškrtávať* – doplniť položku, zmeniť množstvo či nájsť vrátenie z košíka nešlo. Teraz
  „Upraviť zoznam“ (ceruzka v lište nákupu aj odkaz na koncovej obrazovke vedľa „Späť k nákupu“) ukáže bežný zoznam
  s pruhom „Nákup beží…“: pridávanie, množstvá, „Vrátiť do zoznamu“ pri kúpenej položke; nákup beží ďalej (čas, košík)
  a tlačidlo Pokračovať vráti nákup (`editing` v `ShoppingPage.tsx`). Nič sa neukladá navyše, databáza bez zmeny
  (pridanie vlastnému nákupu už `add_item` povoľoval). „Späť k nákupu“ z koncovej obrazovky rozbalí košík, aby sa omylom
  odškrtnutá položka dala hneď vrátiť.
- *Hlavička zoznamu:* pri posúvaní sa medzi Späť a ikony už nezobrazuje zmenšený názov (dlhý sa nezmestil, pokyn
  majiteľa 14. 12.). Ostatné obrazovky (recept, bloček, obchod, oddelenie) ho zatiaľ majú.
Overené: `npm run check`, `testy/nakup.cjs` 13/13 proti testovacej DB (nové kroky: Domov počas nákupu, Upraviť zoznam
z koncovej obrazovky – doplnenie banánov a vrátenie chleba, Upraviť zoznam z lišty, rozbalený košík). Neoverené na iPhone.

**Recepty v zozname po receptoch, v aktívnom nákupe spolu (14. 12. 2026, pokyn majiteľa – „pri nákupe chcem vedieť,
do ktorého receptu čo ide“, testovacia):**
- *Zoznam:* „Vlastné položky“ (len keď sú v zozname aj recepty) a pod nadpisom každého receptu (fotka, porcie, počet
  surovín, ~cena) presne to, čo chce ten recept: „Maslo · potrebné 2 lyžice · aj na: Smash burger“ pod pancakes,
  „potrebné 50 g · aj na: Americké pancakes“ pod burgrom. Výrobok pre viac receptov je v DB **jedna položka** (kupuje sa
  raz – história, bločky aj odhad ostávajú správne), zobrazí sa pod každým svojím receptom. Pod receptom aj
  „Doma máte: Soľ, Hladká múka“ – čo sa pri pridaní vynechalo ako „mám doma“ (`recipe_plans.home`).
- *Aktívny nákup:* rovnaký výrobok (oddelenie + názov) je jeden riadok: súčet na kúpu („2 ks“) a pod ním rozpis
  („Americké pancakes: 2 lyžice“, „Smash burger: 50 g“, „vlastná: 1 ks“); ťuk odškrtne všetky jeho položky, „Nemali“
  tiež. Počty v hlavičke a pri oddeleniach sú výrobky. Pomocné funkcie `src/features/lists/recipeSections.ts`.
- *Odstránenie receptu zo zoznamu:* ťuk na nadpis receptu → Odstrániť recept zo zoznamu. Okno ukáže, čo zmizne, čo
  ostane pre iné recepty (s menším množstvom) a čo je už v košíku; jedným krokom v DB (`remove_list_recipe`), „Vrátiť“
  všetko vráti. Recept s dňom v pláne ostane naplánovaný, len bez nákupu. Zmazanie (potiahnutie) suroviny pod receptom,
  ktorá je aj pre iný recept, odoberie len potrebu tohto receptu. Domov → Odstrániť z plánu používa to isté (`p_dismiss`).
- *Ako sa to počíta:* položka si v `shopping_list_items.needs` pamätá každý riadok receptu (recept, výrobok, potravina,
  množstvo, jednotka); množstvo na kúpu sa vždy spočíta z nich (`needsRow`/`needsEntry` v logic.ts) – pri pridaní aj
  odobratí receptu, bez knihy receptov. Staršie položky bez `needs` fungujú ako doteraz (pri prvom prepočte ich dostanú).
- *Vlastná položka* (napísaná, hlasom) sa už nenavyšuje do receptovej („maslo“ k maslu z receptu = samostatná položka;
  pri odobratí receptu nezmizne, v nákupe sú spolu v jednom riadku).
- *Migrácia* `20261214100000_recipes_in_list` (stĺpce `needs`, `home`, funkcia `remove_list_recipe`, `plan_recipes`
  ukladá potreby, `households.pantry` + `set_pantry`) – testovacia DB, **ostrá pri zlúčení do `main` (pred nasadením
  appky – appka číta `home` a `pantry`)**.
- *„Mám doma“ (rozhodnutie majiteľa 14. 12.): dve vrstvy.*
  1. **Čo mám doma – spoločné pre domácnosť:** `households.pantry text[]` (null = predvolené `STAPLE_KEYS`), mení sa cez
     `set_pantry(p_household_id, p_keys)` (len člen – inak FORBIDDEN; kľúče `^[a-z0-9_]{1,40}$`, max 200 – inak VALIDATION;
     duplicity odstráni). Viac → Nastavenia → Čo mám doma, vidí a mení každý člen. Staré `bh.pantry` z telefónu sa raz
     presunie do domácnosti, ak tam ešte nič nie je a líši sa od predvoleného. Platí aj pre hlasový recept.
  2. **V recepte „len teraz“:** ťuk na surovinu (obrazovka receptu alebo okno „Pridať“ – čipy „Máte doma – nekúpi sa“)
     prepne mám doma ↔ kúpiť **len pre najbližšie pridanie tohto receptu** (aj keď je v Nastaveniach „mám doma“). Zmena
     má štítok „len teraz“ a lištu „N zmeny … Zrušiť zmeny“; uloží sa v telefóne (`bh.recipeOnce` {recept: {riadok: bool}})
     a po úspešnom pridaní do zoznamu sa zmaže (`clearOnce`) – recept sa potom vráti podľa Nastavení. Staré `bh.recipeHave`
     (natrvalo) sa zahadzuje.
  Stránka košíka (`/recipes/cart`) berie len predvolené suroviny – nedá sa na ňu dostať, neriešené.
- *Drobnosti:* karta odhadu v zozname ukazuje len „~12 €“ (rozpätie a „z 18 položiek s cenou“ pod ním – predtým text
  prekrýval tlačidlo Nakupovať); rozpis po receptoch v aktívnom nákupe sa zalomí, množstvá tučne a nikdy sa neorežú.
Overené 14. 12.: `npm run check` (598 testov); DB – časť `core_test.sql` pre recepty, potreby, `remove_list_recipe`,
`set_pantry` a RLS v testovacej DB `fails=0`; prehliadač – `testy/recepty-zoznam.cjs` proti nasadenej testovacej appke
10/10 krokov (Nastavenia v DB, palacinky bez múky, „len teraz“ v recepte aj v okne Pridať a ich zmazanie po pridaní,
maslo „2 lyžice + 50 g“, vlastná položka zvlášť, nákup jeden riadok s rozpisom, odstránenie receptu 18 → 7 a Vrátiť).
Vysvetľujúca stránka so snímkami pre majiteľa: artefakt „Recepty, Mám doma a nákup – ako to funguje“.

**Rovnaká surovina z viacerých častí receptu = jeden riadok nákupu (14. 12. 2026, screenshoty majiteľa – Domáca pizza, testovacia):**
- *Chyba:* pizza má olivový olej v omáčke (1 lyžica), v ceste (1 lyžica) a na pizzu bez množstva → zoznam mal „Olivový olej“
  dvakrát (riadky sa delili podľa jednotky, keď sa nedali sčítať). Teraz `combine` v logic.ts: surovina je v nákupe vždy
  jeden riadok; na nákup sa sčíta, čo sa dá prepočítať na gramy, v poznámke ostanú časti po jednotkách ako v recepte
  („potrebné 2 lyžice + podľa potreby“, „1 lyžica + 150 g“, „1 ks + 400 g“). Audit celej knihy (1 417 receptov): 361 takých
  surovín, žiadny recept už nemá v nákupe dvakrát rovnaký názov. Platí aj pre košík a pre zlúčenie receptov v zozname.
- *Chyba z 13. 12.:* cherry paradajky a čerstvý tymian (samostatný výrobok) mali na obrazovke receptu „netreba kupovať“ –
  riadok receptu hľadal riadok nákupu iným kľúčom. Spoločný kľúč `shopKey` (logic.ts) pre nákup aj recept.
- *Chyby v údajoch knihy (neopravené, treba dávku podľa `tools/kniha/POSTUP.md`):* 10 riadkov vrecúškového cukru
  („2 balíčky trstinového cukru s rumovou arómou“, „1 vanilínový cukor“) má potravinu `cukor` (1 kg) → nákup 3 × 1 kg;
  smash burger „1 vajce na potretie žemlí“ a „20 g masla na opekanie žemlí“ majú potravinu `zemla`; ďalšie podozrivé
  priradenia (poľníček → ľadový šalát, tequila → brandy, kačací výpek → kačica) – hrubá kontrola našla ~190 kandidátov,
  väčšina sú len tvary slov („5 vajec“).
- Staré zoznamy so zdvojenými riadkami (napr. „Domáca pizza“ majiteľa v testovacej DB) sa samé nezlúčia.
Overené: testy logiky (nové: olej z 3 častí, lyžica + gramy, hrsť + gramy, žiadny názov 2×, kľúč cherry), `npm run check`.

**Odhad ceny nákupu – presnejší výpočet, recepty, záloha, meranie presnosti (13. 12. 2026, pokyn majiteľa, vetva
`claude/shopping-list-pricing-logic-m1xfev`, PR #4):** celý popis, pravidlá, čísla z ostrých dát a škálovanie je
v **`docs/ODHAD-CIEN.md`** – pri otázkach na odhad cien čítaj ten.
- *Výpočet:* celé balenia (50 g masla = 1 balenie), kusy cez databázu potravín (cibuľa 2 × 120 g, 10 vajec = 1 balenie),
  záloha za obal z bločku, strážca nezmyselných cien, súčet s pokrytím „~31 € za 9 z 23“; bez jasného obľúbeného
  výrobku druhu sa berie prostredná cena (ostré bločky: 84 % chyby „Párky/Pivo/Klobása“ bol iný výrobok).
- *Recepty:* položka si v DB pamätá recepty (`recipe_keys`), ručne zmenené množstvo ostane (`qty_manual`), súčasné
  pridávanie chráni `STALE_LIST`; cherry paradajky a čerstvý tymian sú samostatné výrobky.
- *Meranie:* pri začatí nákupu sa uloží odhad (`list_estimates`), Výdavky → „Presnosť odhadu“ ho porovnajú s bločkom.
- *Migrácie* `20261213100000_list_item_recipe_keys`, `…110000_item_catalog_deposit_history`, `…120000_price_facts_since`,
  `…130000_list_estimates`: testovacia DB nasadená, **ostrá pri zlúčení do `main` (pred nasadením appky)**.
Overené: testovacia appka (zoznam → Nakupovať → uložený odhad = zobrazený súčet; karta presnosti; `testy/recepty.cjs`
12/12), `npm run check` (581 testov), `core_test.sql` na testovacej DB (všetko ok okrem kontroly, ktorú pokazilo vynechanie
`delete`), spätný test na ostrých bločkoch (iba čítanie): známy výrobok stredná odchýlka 1,8 %, napísaný druh 14,7 %
(predtým 17,6 %). Cieľ „80 % nákupov v ±15 %“ splnený pre známy výrobok, pre všeobecný druh nie (53 %) – vysvetlenie
v dokumente.

**Zoznam z receptov: jeden názov všade, zlúčenie rovnakej suroviny (10. 12. 2026, pokyn majiteľa, testovacia):**
- *Názov:* zoznam založený z receptu sa v DB volá podľa prvého receptu (AddRecipeSheet ho tak pomenuje a názov sa potom
  nemení). Pri 2+ čakajúcich receptoch ho appka teraz všade ukáže ako „Nákup na recepty“ – nielen Domov a Nákupy, ale aj
  detail, výber zoznamu pri pridávaní receptu (s dňom, napr. „Nákup na recepty · Dnes“), košík, presun položky, menu,
  hlasové zadávanie (`lists/useListTitle.ts`). Uložený názov sa nemení; keď ostane jeden recept, ukáže sa opäť jeho meno.
- *Zlúčenie:* recept pridaný do zoznamu, kde už je rovnaká surovina z iného receptu (nekúpená, s poznámkou „na <recept>“),
  už nepridá druhý riadok. Appka prepočíta spolu všetky recepty zoznamu (`listEntries`/`mergedEntry` v logic.ts,
  `useListEntries.ts`) a existujúci riadok prepíše na súčet („Mlieko 1 ks · potrebné 300 ml · na Palacinky, Smash
  burger“). Odstránenie receptu (PlanActions) spoločné riadky prepočíta späť pre zvyšné recepty, Vrátiť obnoví.
  Migrácia `20261210170000_plan_recipes_merge.sql` (testovacia nasadená, **ostrá pri zlúčení**): `plan_recipes` prijme
  `merge_id` + nové množstvo, prepíše len nekúpený riadok toho istého zoznamu; počas nákupu iného člena pošle žiadosť
  a riadok nemení; nič nemaže. Hranice: staré zdvojené riadky v existujúcich zoznamoch sa samé nezlúčia; ručne pridaná
  položka bez poznámky receptu sa nezlučuje; ručne zmenené množstvo spoločného riadku sa pri ďalšom recepte prepočíta.
Overené: `core_test.sql` (časti bez `delete`, 103 kontrol, fails=0, nové: zlúčenie, cudzí riadok), `npm run check`,
e2e `testy/recepty.cjs` (Palacinky + Smash burger: mlieko a vajcia jeden riadok; odstránenie vráti zoznam do pôvodného stavu).

**Zoznam z receptov: zlé množstvá, zdvojené suroviny, iný názov (10. 12. 2026, screenshoty majiteľa, testovacia):**
Zoznam „Nákup na recepty“ (3 recepty) ukazoval 35 položiek za ~45 €. Príčiny a opravy:
- *Množstvá na nákup:* kniha ukladá „4 vetvičky tymianu“, „20 lístkov bazalky“, „8 – 10 guľôčok zmrzliny“, „5 cm zázvoru“,
  „16 cherry paradajok“ ako kusy → nákup z toho robil 4 balenia tymianu, 8 zmrzlín, 16 paradajok (cenník ich ocenil ako
  16 vaničiek cherry ≈ 38 € – hlavná časť tých ~45 €). `shopUnit` (logic.ts) podľa slova za číslom zvolí jednotku
  vetvička/stonka/list/guľôčka/cm/cherry: kúpi sa 1 zväzok/balenie/hlávka, cherry na váhu (~15 g/ks → 0,25 kg);
  v poznámke ostane, koľko chce recept („potrebné 8 guľôčok“). Text receptov sa nemenil. Dotknutých 303 riadkov knihy,
  všetky prezreté (porovnanie starého a nového nákupu). Údajová chyba v knihe: tom kha kai má „3 cm galangalu“ s qty 1.
- *Zdvojené suroviny:* `plan_recipes` pri opakovanom pridaní receptu (Orechové slimáky 2× za 15 s) pridal všetko znova.
  Migrácia `20261210150000_plan_recipes_no_duplicates.sql` (testovacia DB nasadená, **ostrá pri zlúčení**): rovnakú
  nekúpenú položku (názov, množstvo, jednotka, poznámka) alebo čakajúcu žiadosť preskočí, vráti `skipped`; nič nemaže.
  Hlásenie v appke: „… ostatné už v ňom boli“ / „Všetky suroviny už v zozname … sú“. Zdvojené riadky v zozname majiteľa
  v testovacej DB ostali (mazanie len so súhlasom).
- *Názov:* detail zoznamu sa volá rovnako ako karta na Domove a v Nákupoch („Nákup na recepty“ pri 2+ receptoch).
Overené: DB test plan_recipes (6 prípadov, fails=0, blok v `core_test.sql`), `npm run check`, e2e `testy/recepty.cjs`
12/12 (nový krok: recept znova do toho istého zoznamu nezdvojí suroviny, nadpis zoznamu).

**Test backendu s frontendom – Domov, Recepty, Nákupy (10. 12. 2026, pokyn majiteľa, testovacia):**
DB: časti `core_test.sql` pre domácnosť, zoznamy, nákup, žiadosti, súkromné zoznamy, spájanie, recepty a plán týždňa
+ neprihlásený – 99 kontrol, 0 chýb (bez časti bločkov, ktorá ako jediná obsahuje `delete`). API cez účet e2e (ako appka):
11/11 – cudzí zoznam, položky, plány nevidno, cudzie add_item/merge_lists/plan_recipes → NOT_FOUND, neplatný obchod
a prepis autora odmietnuté, bez prihlásenia nič. Prehliadač na testovacej adrese: navigácia 10/10, nákup 10/10, panely 0,
preklikanie 10 vzhľadov × 36 obrazoviek 0 nálezov. **Nový test `testy/recepty.cjs`** (11/11): recept → nový zoznam na
dnes → Domov (hlavná karta, recept „Dnes“) a Nákupy s počtom ako v DB → druhý recept do toho istého zoznamu („Nákup na
recepty“ s oboma) → odstránenie receptu aj so surovinami → uvarené → plán na zajtra bez surovín → odstránenie.
**Nájdená a opravená chyba:** 3 rýchle ťuky na bublinu – appka ukázala 3 ks, v DB ostali 2 (úpravy množstva išli na
server súbežne a „2“ mohla doraziť po „3“). Úpravy a mazanie položiek jedného zoznamu teraz idú na server po jednej
v poradí (`scope` v `useUpdateItem`/`useDeleteItem`, `lists/api.ts`); pridávanie 7/7 behov. Raz (stará verzia) zmazaná
položka nebola v DB ani po 1,5 s – príčina nepotvrdená, ďalej sa neopakovala; test teraz čaká na server až 10 s a meria čas
(bežne ~0,5 s).

**Nákupy – karty „variant A“, obchod ako údaj zoznamu, spájanie zoznamov (10. 12. 2026, pokyn majiteľa, testovacia):**
z obrázkových variantov (https://claude.ai/artifact/PiiEaH3u8JSM2J64drs8cK) si majiteľ vybral A. Karta (`ShoppingHub.tsx`,
štýly `src/styles/hub.css`): kalendárik dňa (`DayTile.tsx`, zdieľaný s Domovom), názov (recept alebo zoznam bez obchodu),
riadok s prvými 3 položkami „+N“, riadok obchod (logo + názov) · avatary ľudí (kto zoznam založil + kto doň pridal; súkromný
= zámok) · čas · počet · odhad €; všetky recepty zoznamu ako čipy (2, 3 aj viac). Skupiny majú hlavičku „N nákupov · ~€“.
Zmeškané zoznamy: „Mešká N dní“ v riadku položiek a tlačidlo „Na dnes“ (s Vrátiť). Zoznamy s rovnakým obchodom, dňom
a súkromím → pruh „Spojiť ich do jedného?“ (Spojiť / Nespájať; nespájanie sa pamätá v zariadení `bh.mergeSkip`),
po spojení hláška s Vrátiť. **Databáza:** migrácia `20261210120000_list_store_merge.sql` – stĺpec `shopping_lists.store_key`
(obchod už nie je len v názve; staré zoznamy ho zisťujú z názvu cez `listStoreKey()`), `finish_shopping` ho prenáša
do zoznamu so zvyškom, funkcie `merge_lists` (presunie nenakúpené položky a čakajúce recepty, zdroj archivuje, nie počas
nákupu → `LIST_IN_SHOPPING`) a `unmerge_lists` (Vrátiť). Položky sa pri spájaní nezlučujú do jednej – ostáva, kto ich pridal.
Pri položke od iného člena je jeho avatar aj v režime nakupovania (`ShopScreen`). Zmena obchodu v menu zoznamu (dlhé
podržanie) mení `store_key`, názov len ak obchodom začínal. Oprava: hlavička po návrate na záložku s posunutým obsahom
nemala pozadie (`useScrolled` v `ui.tsx` sa vyhodnotí hneď). Overené: `npm run check` (522 testov), testy v `core_test.sql`
(nový blok 11 testov, fails=0 – spustený blok s prípravou, nie celý súbor), prehliadač proti testovacej DB (spojenie, Vrátiť,
Nespájať po obnovení, Na dnes, nový zoznam s obchodom, zmena obchodu v menu), navigácia 10/10, nákup 10/10, panely 0 nálezov,
preklikanie 10 vzhľadov × 3 obrazovky 0 nálezov. Doplnené po snímkach majiteľa: Domov radí zoznamy ako Nákupy (dnes · týždeň · zmeškané · neskôr), takže „Najbližší nákup“ už nie je 5 dní starý zoznam a dnešné nevypadnú; keď je hlavná karta zmeškaná, volá sa „Zmeškaný nákup“. Poradie aj skupiny podľa dňa sú jedna funkcia pre Domov aj Nákupy (`lists/tripOrder.ts`) – predtým mali obrazovky každá vlastné radenie a dva zoznamy „Lidl“ na ten istý deň boli prehodené (ceny ~4 € a ~7 € na Domove opačne ako v Nákupoch). Na zmeškaných kartách vypadlo „Mešká N dní“ (hovorí to hlavička skupiny a dlaždica dňa; ostalo pre čítačku) – na iPhone sa vedľa „Na dnes“ zmestila len jedna položka. **Neoverené:** avatary pri dvoch členoch domácnosti (obe domácnosti majú
1 člena), iPhone s VoiceOver. **Pri zlúčení do `main` nasadiť migráciu do ostrej DB.**

**Profesionálne doladenie frontendu (9. 12. 2026, pokyn majiteľa „sprav všetko okrem bodu 3“, testovacia):**
(1) **Jeden spodný panel** – `src/mockup/Sheet.tsx`; `BottomSheet` (kit) a `Sheet` (ui) sú len obaly. Staršie panely majú
rovnaký rám, úchyt, veľký nadpis (`SheetHeader` = `.sh-head`, bez krížika) a pohyb; ich obsah je v režime `app` (obal
`.app-ovl` bez `.bhm`), lebo staré triedy (btn, card, row, seg, stack…) sa volajú rovnako ako triedy mockupu a obsah by sa
rozsypal. Prístupnosť: fokus do panela, `inert` na appke pod ním, skryté tlačidlo „Zavrieť“, Escape len pre vrchný panel,
návrat fokusu. Hlášky (`toast.tsx`) sú preto vo vlastnej vrstve v `<body>` (portál). (2) **Jedna sada ikon** – lucide-react
odstránená, `src/components/icons.tsx` = Phosphor bold s rovnakými menami a vlastnosťami (25 súborov zmenilo len import).
(4) **Jeden rytmus pohybu** – prechody v ručných štýloch na `--dur-1..4` (100/180/280/420 ms) a `--ease-out/in/spring`;
bez zmeny ostali choreografia dokončenia nákupu (`shopdone/shopbar.css`), sprievodca, gestá a animácie, na ktoré čaká kód.
(5) **Upratanie štýlov** – zmazaná mŕtva téma `.w` (generátor `do-appky.py` ju preskakuje), nepoužité triedy a animácie
(~400 riadkov), bez zmeny vzhľadu: `testy/snimky.cjs` + `testy/porovnaj.py` (72 snímok, 2 vzhľady, pixel po pixeli;
recepty a ochutnávač sa líšia vždy – náhodný obsah). **Bod 3 (hlavičky) čaká na rozhodnutie** – vysvetlenie s náhľadmi
variantov: https://claude.ai/artifact/NX4DDpiHLmdJJrxKVeq8Vk (6 obrazoviek so starou hlavičkou `ScreenHeader`: hľadanie
receptov, hľadať produkt, párovanie, čo máš doma, košík receptov, detail bločku pri načítaní/výpise; návrh: hľadania
kompaktne „C“, ostatné veľký nadpis „B“, na produkte vyhodiť z cesty slovo, ktoré opakuje Späť). Overené: `npm run check`,
navigácia 10/10, nákup 10/10, panely 10/10 (pribudli úprava a menu bločku), pridávanie 15/15 (1. beh raz zlyhal na
časovaní troch rýchlych ťukov, ďalšie dva behy celé), preklikanie 2 vzhľady 0 nálezov. **Neoverené na iPhone s VoiceOver.**

**Navigácia medzi záložkami ako v appkách iPhonu (9. 12. 2026, pokyn majiteľa, testovacia):** každá záložka lišty má
vlastný rad obrazoviek (`src/components/navStack.ts`, poloha v rade je v stave histórie `bh = {tab, depth, parent,
parentTitle}`, zapisuje ju obal histórie v `navMotion.tsx`). Pravidlá: (1) obrazovka otvorená z inej patrí do záložky,
v ktorej si bol – zoznam/recept otvorený z Domova je v Domove (svieti Domov, Späť „‹ Domov“ vedie na Domov), z Nákupov
späť do Nákupov, z Receptov do Receptov; (2) Späť = vždy krok na predchádzajúcu obrazovku s jej názvom (zoznam a recept
ohlasujú názov cez `useScreenTitle`, dlhý názov → „Späť“), bez predchádzajúcej (odkaz z upozornenia) na začiatok záložky;
tlačidlá Späť cez `useBack()` / `<BackBtn>`; (3) „Všetky“ a „Plán týždňa“ na Domove otvoria Nákupy / Plán týždňa
v rade Domova so Späť „‹ Domov“ (`MkHeader` pridá Späť sám, keď hlavná záložka nie je na začiatku radu); „Plán týždňa“
predtým otváral Knihu receptov – teraz `/recipes?t=plan`; (4) ťuk na inú záložku ju otvorí tam, kde bola opustená
(aj s polohou posúvania; obrazovky bez lišty – zoznam, recept, varenie – sa neobnovujú), ťuk na aktívnu záložku hlbšie
v rade → jej začiatok, na začiatku → navrch; (5) Domov (/) vždy začína nový rad; hotový krok, ktorý vedie inam
(uloženie hlasom, suroviny z košíka receptov → Nákupy), začína rad cieľovej záložky (`tabState()`); (6) Viac svieti
v záložke, z ktorej bolo otvorené; potiahnutie z okraja len tam, kde je kam ísť späť; (7) Nový zoznam z Domova sa otvorí
nad Domovom (`NewListSheet` v HomePage), nie cez Nákupy. Overené: `testy/navigacia.cjs` 10/10 (2×, nič nezapisuje),
preklikanie, `testy/nakup.cjs`, `npm run check`. **Neoverené na skutočnom iPhone** (gesto z okraja, Safari).

**Domov – tlmená karta najbližšieho nákupu a kalendár namiesto písmena obchodu (9. 12. 2026, pokyn majiteľa, testovacia):**
z obrázkových návrhov (A tónovaná / B hlboký tón / C žiara) si majiteľ vybral A s „trochu silnejším“ podfarbením a jemnejším
tlačidlom. `.hhero` (home.css) má farbu ostatných kariet + nádych témy `rgb(var(--pal-t) / .28 → .13)`, okraj `/.34` a žiaru
v rohu; text vo farbe písma, štítok „Najbližší nákup“ vo farbe `--acc`. Tlačidlo Nakupovať už nie je biele: prechod `--pal-a1/a2`
stiahnutý 16 % do tmavého neutrálneho tónu, menší tieň (v Grafite tmavom svetlosivé s tmavým textom). Písmeno obchodu
(„L“) nahradila dlaždica dňa `DayTile` (HomePage.tsx, `.hday`): hore „dnes“ alebo skratka dňa („zajtra“ by sa nezmestilo,
je v texte riadku), dole číslo dňa; „dnes“ podfarbené, minulé dni so sivým štítkom, bez dňa košík; pre čítačku skrytá.
Popri tom oprava staršieho kontrastu: červené počítadlo chýbajúcich bločkov malo v tmavých témach biely text na svetlej
červenej (2,8) – tmavší odtieň v `mockup/adapt.css`. Overené: snímky 10 vzhľadov, „dnes“ s podvrhnutými dátumami
(page.route), preklikanie domov 10 vzhľadov 0, audit 11 šírok + axe (jantar svetlá, indigo/grafit/jantar tmavá,
smaragd/ocean/grafit svetlá) 0, `npm run check`.

**Kompaktné − počet + v riadku zoznamu (8. 12. 2026, pokyn majiteľa, testovacia):** po ťuknutí na množstvo sa ukazovali
dve tlačidlá 44 × 44 px s čiernym pozadím (pravidlo `.step button` 44 px pre dotyk platilo všade), spolu ≈ 160 px – stláčali
názov a cenu. Teraz `Stepper cls="qs"` (`mockup/ui.tsx`, štýly na konci `src/styles/swipe.css`): kapsula 112 × 44 px vo farbe
štítku množstva, z ktorého sa roztiahne doľava (clip-path), tlačidlá 32 px bez pozadia, dotyková plocha cez `::after` ≥ 44 px;
pri minime je namiesto nefunkčného mínusu červený kôš (zmaže položku, hláška Vrátiť). Iné miesta so Stepperom (recept) bez zmeny.
Overené snímkami Oceán tmavá a Jantár svetlá, preklikanie zoznamu 10 vzhľadov 0 nálezov, `npm run check`.

**Riadok položky v zozname – potiahnutie, pridanie, zmiznutie (8. 12. 2026, pokyn majiteľa, testovacia):** majiteľ poslal
snímky: pri potiahnutí ostávali na okrajoch zelené/oranžové pásiky (vnútorné odsadenie farebných plôch malo prednosť,
plocha nemala nikdy nulovú šírku), text „Ťahať ďalej“ bol odrezaný a farby skákali. Teraz (`SwipeRow` v `mockup/ui.tsx`,
štýly `src/styles/swipe.css`): jedna registrovaná premenná `--dx` posúva riadok aj farebnú plochu naraz (návrat jednou
krivkou bez prekmitu), `--p` je postup k hranici; pred hranicou je plocha neutrálne sivá, po prekročení plná farba akcie
(+1 zelená, −1 medová, zmazanie červená), ikona poskočí a telefón ťukne; za hranicou sa ťahá s odporom. Ikona ide s okrajom
riadku. Zmazanie: riadok odíde doľava, červená zaplní šírku s „Zmazať“, riadok sa zbalí na nulovú výšku a ostatné sa
plynulo posunú (hláška Vrátiť príde hneď). Nová položka (aj od iného člena) sa rozbalí z nulovej výšky a krátko podsvieti;
položka zmazaná inde sa zbalí (`useWithLeaving` v `ListView.tsx` drží zmiznutý riadok 360 ms, kľúč riadku
`client_op_id ?? id`). Množstvo po +1/−1 sa prevalí a štítok pulzne. Text „Ťahať ďalej“ (`li.swFurther`) zrušený,
`li.swDelete` = „Zmazať“. Overené: video snímky (posun, návrat, zmazanie, pridanie) Oceán tmavá a Jantár svetlá,
`testy/pridavanie.cjs` 15/15, preklikanie zoznam+nákupy 10 vzhľadov 0 nálezov, `npm run check`. Testovacie položky
z overovania zmazané. **Neoverené na skutočnom iPhone.**

**Domov – podržanie prsta na nákupe (8. 12. 2026, pokyn majiteľa, testovacia):** podržanie (500 ms) veľkej karty
najbližšieho nákupu aj riadku ďalšieho nákupu otvorí rovnaké možnosti zoznamu ako na karte Nákupy (`ListMenuSheet`:
premenovať, obchod, kopírovať, zmazať); `useHold` v `components/kit.tsx` pohltí klik po pustení prsta a na vnorenom
tlačidle (Nakupovať) menu neotvára. **Zmazanie zoznamu je hneď, bez potvrdzovacieho kroku** (všade, aj v detaile zoznamu):
zoznam sa len archivuje a hláška má Vrátiť. Overené v prehliadači proti testovacej DB (podržanie riadku aj karty, zmazanie,
Vrátiť, krátky ťuk otvorí zoznam), `npm run check`. **Neoverené na skutočnom iPhone.**

**Domov – skupiny v paneloch (8. 12. 2026, pokyn majiteľa, testovacia):** majiteľovi Domov pôsobil ako „jeden veľký mix
bublín“ (medzera medzi skupinami ≈ medzera medzi kartami, nadpis zapadol). Zo 4 obrázkových návrhov si vybral fúziu 1 + 2 + 3:
(a) chýbajúce bločky = pásik s upozornením **bez nadpisu „Treba vybaviť“** (`HRow cls="hmiss"`, ťuk = `MissingSheet`),
(b) každá skupina je jemne orámovaný panel vo farbe témy (`HGroup`, `.hgrp` – podfarbenie a okraj z `--pal-t`, hlavička
vnútri: ikona v prechode `--pri`, názov, počet „29 otvorených“ / „1 naplánovaný“, odkaz ako kapsula), (c) najbližší nákup
s položkami = veľká karta `NextHero` (`.hhero`, prechod hlavných tlačidiel témy, štítok „Najbližší nákup · deň“, údaje ako
štítky, biele tlačidlo Nakupovať), ďalšie nákupy a recepty sú riadky v jednej karte s tenkými čiarami (`HList`, `.hlist`).
Skupina receptov sa volá „Recepty“ (nadpis „Naplánované recepty“ sa vedľa „Plán týždňa“ zalamoval). Keď niekto nakupuje,
hlavná je karta aktívneho nákupu a nákupy sú len riadky. Štýly `src/styles/home.css`, len premenné tém. **Farby skupín
zámerne nie sú rôzne** (návrh 2 mal oranžovú/modrú/zelenú) – v 5 témach by vznikla dúha a oranžová by splývala s Jantárom;
skupiny rozlišuje panel, ikona a tvar obsahu. Popri tom oprava staršej chyby: v paneli Chýbajúce bločky sa zoznam
zmršťoval na výšku panela – riadky sa prekrývali a za ~8. nákupom sa nedalo posunúť (`.sh-body > .lst` v `mockup/adapt.css`,
platí pre všetky panely so zoznamom). Overené lokálne proti testovacej DB: snímky 10 vzhľadov, preklikanie domov+uvítanie
10 vzhľadov aj 360 px 0 nálezov, audit 390/320 px + axe 0, panely 8/8, `testy/nakup.cjs` 10/10, `npm run check`.
**Neoverené na skutočnom iPhone.**
Doplnené v ten istý deň: (d) naplánované recepty ako **fotky vedľa seba** (`.hrc-strip`, posúvanie do strany, štítok dňa,
Variť pri recepte na dnes, na konci karta „Naplánovať jedlo“, najviac 10 receptov; fotka = veľká `a.big`, vrstva `.hrc-ph`
sa jemne objaví), (e) **bez preblikávania**: Domov čaká na zoznamy, počty položiek aj plán receptov (`recipe-plans` je nový
kľúč v `lib/offlineCache.ts` KEEP, takže pri bežnom otvorení je všetko hneď z pamäte telefónu) – predtým na chvíľu ukázal
„0 položiek“, nákupy sa preusporiadali a názov nákupu z receptov sa po sekunde prepísal; (f) riadok v zoskupenej karte sa pri
ťuknutí len podsvieti (štandard iOS), nezmenší sa; (g) pri prvom otvorení bez údajov v telefóne kostra v tvare Domova
(`Skeleton kind="home"`, štýly `.sk-home` v home.css) a skupiny sa potom objavia postupne zhora (`.home-a.hin`, 380 ms,
odstup 50 ms; pri návrate na Domov z inej záložky nie), karta receptu počas načítania knihy jemne lesklá (`.hrc-wait`).
Majiteľ (g) najprv odmietol („to je otrasné“ – reagoval na snímky kostry pri umelo spomalenom internete), potom názor zmenil
a chcel celé profesionálne doladenie vrátane animácií. Hlášky na Domove (chyba pri Nakupovať, Nemám s Vrátiť) prezreté
v 2 vzhľadoch bez zápisu do DB (`page.route`) – bez zmeny. Overené: preklikanie domov 10 vzhľadov, audit 390/320 + axe,
`testy/nakup.cjs` 10/10, `npm run check`.

**Bubliny „Často kupuješ“ sa po ťuknutí nezväčšia (2. 12. 2026, pokyn majiteľa, testovacia):** bublina si pri prvom
ťuknutí zamkne šírku (`Composer` v `features/lists/ListParts.tsx`, `Burst.w`), počet kusov je odznak v rohu ikony (`.bb-ic .bb-n`),
namiesto ceny „pridané“ (pri cudzom nákupe „poprosené“), pásik 1,5 s beží vnútri bubliny, potom ✓ a na jej miesto príde ďalšia
najčastejšie kupovaná vec (susedné bubliny sa nepohnú). **Mínus v bubline je preč** – on ju rozširoval a pri druhom ťuknutí na
ikonu ju pod prstom nahradil (ťuk = −1); uberá sa v zozname (ťuk na množstvo, potiahnutie doľava). Keď sa častá vec zo zoznamu zmaže (omylom ťuknutá bublina), vráti sa do
radu „Často kupuješ“ **na koniec** (pokyn majiteľa: nezavadzia novým veciam) – platí pre ten zoznam, kým je appka spustená
(`demotedByList` v pamäti), nový zoznam začína pôvodným poradím; počas ťukania sa doplní až po dobehnutí pásika; test krok 14.
**Rad sa pri výmene nehýbe a názvy sú vždy celé (pokyn majiteľa):** náhrada odídenej bubliny preberá jej miesto aj šírku
(`Chip.w`); na miesto ide najčastejšia vec, ktorej celý názov a cena sa doň zmestia (`chipWidth` – meranie cez canvas
písmom z radu). Najčastejšia vec, ktorá sa nezmestila, príde na koniec radu (pred vrátené zmazané veci); keď sa nezmestí
nič, ostane neviditeľné miesto (`kind: "gap"`, vrátená vec ho zaplní, ak sa zmestí). Časté veci majú
najmenšiu šírku 120 px (`.bb.fq` v pick.css), aby sa do miesta po krátkej veci zmestil bežný názov; test kroky 6 a 13. Okraj ťuknutej bubliny
v 5 témach znovu viditeľný (palettes.css ho prepisovalo). Rovnako upravený prototyp (`prototyp/src/lists.jsx`, `public/prototyp`
pregenerovaný – nesie aj staršie zmeny CSS z polish.css). Overené: `testy/pridavanie.cjs` 13/13 (šírka 116 → 116 px, sused
o 0 px), snímky Oceán tmavá a Jantár svetlá, preklikanie zoznamu 10 vzhľadov 0 nálezov. **Neoverené na skutočnom iPhone.**

**Zámeny pri písaní položky – jahody ≠ jahody sušené mrazom (2. 12. 2026, testovacia):** všeobecné slovo sa spojí len
s druhom (`products.kind`), ktorý sa presne tak volá („mlieko“ = druh Mlieko, nie Kokosové/Sójové/Dojčenské mlieko).
Druh s ďalšími slovami je iný výrobok – appka ho sama nepriradí ani nepoužije jeho cenu, len ho ponúkne ako bublinu
za napísaným slovom (`resolveName` v `itemCatalog.ts`, `computeChips`). Dôsledok: „smotana“ už nespája kyslú smotanu
so smotanou na šľahanie (bez ceny, obe na výber). Bez druhu sa v detaile ukáže kategória zo slovníka (Jahody → Ovocie
a zelenina) a ikona jahody. Overené: unit testy (jahody, mlieko, smotana), v appke jahody/mlieko/smotana, pridávanie
15/15, hlas 13/13. Ceny sa naďalej berú z najčastejšie kupovaného výrobku daného druhu (nie priemer).

**Detail receptu – fotka prechádza do nadpisu (2. 12. 2026, testovacia):** spodných 96 px fotky sa rozplynie do pozadia
témy (maska s krivkou, `src/mockup/adapt.css` `.bhm-recipe .rhero2`), nadpis je o 30 px vyššie; zdroj fotky, počítadlo
a bodky sú nad prechodom. Majiteľ si vybral túto prvú verziu: dlhší prechod s rozmazaním (150 px, backdrop-filter) a nižší
štítok (maska len na `.phs-s`) označil za horšie a dal ich vrátiť – neskúšať znova bez jeho pokynu. Potom chcel len
štítok nižšie: pri recepte z knihy je tá istá maska na pási fotiek (`.phs-s`) namiesto celej hlavičky, štítok a počítadlo
44 px od spodku, bodky 80 px; porovnanie snímok pred/po mimo štítku = 0 rozdielnych pixelov (3 vzhľady).

**Audit dizajnu frontendu (2. 12. 2026):** `docs/product-audit/UI_UX_AUDIT.md` – appka je pekná, rozloženie bez chýb,
ale na „veľké štúdio“ chýba jeden dizajnový systém (hlášky v starom štýle, 3 druhy panelov, 5 druhov hlavičiek, 2 sady ikon,
žiadne kostry pri načítaní, panely bez presunu zamerania pre VoiceOver). Postup v 5 etapách, stav v kap. 4 „Stav realizácie“.
Porovnanie Pred/Po so snímkami: https://claude.ai/artifact/Fe6xP4xwwH7cY4rtW8khky. Všetko nižšie je v testovacej appke
(`design/v2-mobile-redesign`), do `main` čaká na pokyn majiteľa.
- **Etapa 1** (`97833af`): UX-010 bez pomlčiek „–“, UX-011 chybová obrazovka a „Recept sa nenašiel“, UX-013 dialóg
  namiesto `window.confirm`, A11Y-008 hviezdy obchodov, A11Y-009 axe 37× → 0, 320 px lišta, „Späť“ z Nastavení.
  UX-009 **inak** než v audite: prepínače upozornení sa nestlmia (ovládajú aj oznámenia v appke), vysvetľuje to text pod nimi.
- **Oprava varenia** (`c7f1d80`, FUNCTIONAL-003): čip „0 undefined“ a čipy pri kroku z inej časti receptu (stepFoods
  rešpektuje `ingGroup` ako množstvá v texte; 476 krokov v 282 receptoch). Zvyšok – krok bez skupiny ukazuje celé množstvo
  pri ďalšej zmienke (voda na varenie = voda do cesta) – je FUNCTIONAL-004, čaká na rozhodnutie.
- **Schválené návrhy (majiteľ 2. 12.: „všetky okrem čísla 3“):** hláška so sklom a ikonou + rad hlášok + bez hlášky po
  vytvorení zoznamu (`d3b42e9`, `components/toast.tsx`, štýl `.toast` v `design.css`), chýbajúce bločky – jedno pravidlo
  `isMissing()` (30 dní), odznak len 7 dní, sivý text v Histórii (`762840f`), koniec nákupu ~1,5 s (`568138c`), písmo
  varenia 26/500/1,32 (`5957945`), kostry pri načítaní – komponent `Skeleton` v `components/ui.tsx`, štýly `.bh-skel`
  v `mockup/adapt.css` (`3ba09ea`). **Veľké nadpisy hlavných záložiek (UI-021) majiteľ zamietol** – v náhľadovej vetve
  vrátené (`3b682cc`). Vetva `claude/quirky-ride-fzrike` je zlúčená s testovacou. Overené na testovacej adrese:
  všetky kontroly návrhov, preklikanie 10 vzhľadov, audit 11 veľkostí aj axe, panely, nákup, pridávanie – 0 nálezov.

**Treba vybaviť a fotenie bločku nanovo (1. 12. 2026 večer, zatiaľ len testovacia – do `main` čaká na pokyn majiteľa):**
(1) Domov: karta „Treba vybaviť“ je jedno tlačidlo (žiadne vnorené) → panel `MissingSheet` (`features/lists/missing.tsx`)
so všetkými nákupmi bez bločku za 30 dní; riadok = ťuk na detail nákupu, vpravo „Nemám“ (set_receipt_later false,
hláška Vrátiť) a fotoaparát; dole „Nemám žiadny z týchto bločkov“ s potvrdením (hromadne, tiež s Vrátiť). Výdavky
používajú rovnaký riadok (`MissingRow`). Detail nákupu: „Odfotiť bloček“ + „Nemám bloček“; pri stave NONE „Pridať bloček“.
(2) Fotenie (`features/lists/ReceiptCapture.tsx`, ScanScreen len nahráva): živý obraz zadného fotoaparátu v appke
(getUserMedia, až 4K, snímka v plnom rozlíšení kamery), spúšť, svetlo len ak ho telefón cez web dovolí (iPhone zatiaľ nie –
tlačidlo sa neukáže), viac častí so záchytným pásikom z konca predchádzajúcej fotky, pravý dolný roh = náhľad + počet +
Hotovo → kontrola fotiek (listovanie, Prefotiť, Odstrániť, Ďalšia časť, „Prečítať bloček (N fotky)“); galéria ide tiež
cez kontrolu; zatvorenie s fotkami sa pýta „Zahodiť?“. Bez povolenej kamery (alebo počítač bez kamery) obrazovka
ponúkne fotoaparát telefónu – spúšť ho otvorí tiež. Po ukončení nákupu (`/scan?nakup=…&po=1`) zatvorenie bez fotky
nastaví „bloček neskôr“ (LATER), aby nákup nezmizol z Treba vybaviť. Overené na testovacej: `testy/blocek.cjs`
7/7 v troch režimoch – `LIVE=1` (živá falošná kamera v Chromiu, AI prečítala snímku z videa), `MULTI=1` (fotoaparát
telefónu, 2 časti) aj galéria; panel: Nemám 49→48 a Vrátiť →49; 0 chýb JS. **Neoverené na skutočnom iPhone** –
iOS sa môže na povolenie kamery v appke z plochy pýtať pri každom spustení; keď ho majiteľ zamietne, funguje záložný
fotoaparát telefónu. **Krok späť (pokyn majiteľa):** panel je v adrese `/?bloky=1`; nákup a fotenie otvorené zo
zoznamu dostanú `state.back = "missing"` → detail nákupu má späť „‹ Chýbajúce bločky“ (`navigate(-1)`), gesto späť
tiež vráti do otvoreného panelu (overené na testovacej 7/7).

**Dlhé názvy receptov (1. 12. 2026, testovacia):** `src/lib/dishName.ts` rozdelí názov pri zobrazení na jedlo
a prílohu (prvé „s/so“, zátvorka, pomlčka; jedno slovo pred „s“ sa nedelí – „Rizoto so špargľou“ ostane celé;
nákup z viacerých receptov = len jedlá „Vyprážaný rezeň, Segedínsky guláš“). Hlavička (`DishTitle` v MkHeader,
zoznam, recept): jedlo veľkým písmom (dlhé sa zmenší na 28/24 px), príloha pod ním menším tenším písmom; karty
a riadky (Domov, Nákupy, História, chýbajúce bločky) len jedlo, najviac 2 riadky. Dáta ani názvy v DB sa nemenia.
V knihe má 807 z 1 422 receptov viac ako 28 znakov; test `dishName.test.ts` na skutočných názvoch. **Doplniť
veľkosť:** voľba „Na kusy“ (1 ks) a v „Iná…“ prepínač g/ml ↔ ks (set_product_size s jednotkou ks).

**Koniec nákupu – jedna obrazovka „Taška“ (2. 12. 2026, testovacia; majiteľ vybral návrh D z `prototyp/koniec-nakupu-navrh.html`):**
namiesto oslavy v pozadí + panelu navrchu je jedna obrazovka `features/lists/FinishScreen.tsx` (štýly `styles/shopdone.css`).
Zoznam za ňou sa rozostrie, pozadie témy ostáva. Po poslednej fajke (o 0,3 s): ikony kúpených položiek (najviac 6 + „+N“)
padnú do tašky, tá sa plní farbou témy, odznak s fajkou → „Všetko je v taške“, obchod · deň · čas, súhrn (kúpené, minúty
v obchode, odhad €), recepty (máš všetko / chýba), čakajúce žiadosti, prepínač „Nechať v zozname na budúce“ pri nekúpených
či „nemali“, dole Odfotiť bloček / Bloček neskôr / Späť k nákupu. Ťuk kamkoľvek animáciu preskočí; „Obmedziť pohyb“ = hneď
konečný stav. „Dokončiť nákup · ešte N“ ukáže pokojnú verziu s krúžkom postupu („Ukončiť nákup?“). Volania DB sa nezmenili
(finish_shopping MOVE/KEEP, bloček neskôr). Overené: `testy/nakup.cjs` 10/10 proti testovacej DB, vizuálne Jantár svetlá,
Smaragd tmavá, Indigo svetlá na malom displeji 375×667 (bez pretečenia). **Neoverené na skutočnom iPhone.**
„Bloček neskôr“ (aj Odfotiť bloček → zavrieť bez fotky) vedie na Domov so stavom `fresh.missing` – karta Treba vybaviť
sa rozsvieti medovým prstencom (::after, lebo rámček karty má !important) so štítkom „Nové“; hlášky sp.savedLater
a sc.laterSaved sú preč (karta povie to isté).

**Rýchly štart a bloček po častiach (1. 12. 2026 večer, ostrá aj testovacia):** (1) štýly appky (430 kB) už neblokujú
prvé vykreslenie (`vite.config.ts` asyncCss → preload; úvod v index.html zmizne až po udalosti `bh-css`) – úvod sa pri
mobilnom pripojení ukáže za ~0,25 s namiesto ~2,2 s; (2) úvodné obrázky iPhonu `public/splash/*.png` (12 veľkostí × svetlý/
tmavý, téma Jantár, `tools/splash/generuj.cjs`) namiesto čiernej obrazovky – **iPhone ich načíta len pri pridaní na plochu,
appku treba z plochy odstrániť a pridať znova**; (3) bloček: fotoaparát po častiach („Odfotiť ďalšiu časť“, náhľady,
„Prečítať bloček (N fotky)“ = jeden doklad z viac strán), po nahratí sa obrazovka hneď zavrie („Bloček sa číta na pozadí“;
späť v appke, inak Bločky); (4) extract-receipt: ak 3.8 Flash neodpovie do 15 s, súbežne beží 3.6 Flash a platí prvý
výsledok (čítanie za 30 dní: medián 10 s, p90 54 s). Overené: `testy/blocek.cjs` 7/7 aj `MULTI=1` (2 časti) 7/7, `npm run check`.

**NASADENÉ DO OSTREJ (1. 12. 2026, pokyn majiteľa „kompletne celé nasadiť do ostrej verzie aj všetky recepty a databázy“):**
`main` = testovacia vetva `design/v2-mobile-redesign` (rýchle zlúčenie). Pôvodný `main` (commit `9aba9fb`, appka pred
prestavbou) je zachovaný vo vetve **`zaloha/main-pred-v2-2026-12-01`**. Ostrá DB `kjadeylctafnmgembgev`:
záloha všetkých tabuliek pred zmenou v schéme **`zaloha_20261201`** (21 tabuliek vrátane plánovača, definícií funkcií
a pravidiel; počty riadkov overené; z appky neprístupná) → 33 migrácií z repozitára (bez `042_auto_size`) → odtlačok
ostrej = testovacej 98/99 (jediný rozdiel: starší názov cudzieho kľúča `favorite_tiles_*_fk`, definícia rovnaká) →
trezor `vapid_public` + `vapid_private_jwk` (rovnaký pár ako v testovacej) → 8 edge funkcií z repozitára (najprv do
testovacej a overené: bloček 7/7, hlas `REAL=1` 13/13, priame volania AI 5/5; v ostrej rovnaký odtlačok balíka
`ezbr_sha256` ako v testovacej) → kniha receptov (1 525 jedál, 1 417 zverejnených receptov, 1 417 zdrojov; obsah
zhodný s testovacou, čísla v JSON len bez koncových núl `1.0` → `1`) cez dočasnú funkciu `book-import` (už vypnutá,
vracia 410 – môže sa zmazať v Supabase → Edge Functions) → druhy 585 výrobkov doplnené cez normalize-products
(dočasná úloha plánovača `bh-doplnit-druhy`, sama sa zmaže; náklad ~15 c preúčtovaný ako systémový –
`ai_usage.household_id = null`, aby neubral rozpočet rodiny). Ostrá appka overená: nový `index-*.js` len s ostrou DB,
prihlasovacia obrazovka bez chýb JS; funkcie appky v mene člena Blahovcov (katalóg, Výdavky rok/mesiac, párovanie,
kniha 1 417) fungujú. **BACKEND-002 (opravené v ten istý deň):** ranný import ~30 bločkov (34 c) prekročil denný podiel
rozpočtu AI 1. dňa mesiaca (32 c) a vypol rodine hlas a recepty. Na pokyn majiteľa (kredit Gemini dopĺňa ručne) je
**mesačný rozpočet AI domácnosti zrušený** (migrácia `20261201130000_remove_ai_month_budget`, testovacia aj ostrá DB).
Ostali len poistky proti zneužitiu: počty volaní za hodinu/deň na domácnosť (hlas 120/h a 400/deň, recepty 20/60,
živý prepis 30/120, výpis 10/30), 40 nových bločkov a 80 čítaní za 24 h a denný strop celej appky 10 $ (AI_GLOBAL_LIMIT,
v appke hláška „AI je na dnes vyťažená“). Popis rozpočtu domácnosti nižšie (15. 11.) je už len história.
Stará funkcia `ai-eval` (410) v ostrej ostala – zmazať sa dá v Supabase (MCP to nevie). 5 receptov v karanténe a
`book_runs` ostali len v testovacej DB (appka ich nepoužíva). Návrat späť: Cloudflare → Workers → basket-harmony-v2 →
Deployments (predchádzajúca verzia) + dáta zo schémy `zaloha_20261201`.

**Kontrola backendu pred zlúčením (1. 12. 2026):** verdikt PODMIENEČNE ÁNO – podmienky, presný postup nasadenia do ostrej
DB, návrat späť a zoznam pre fyzický test sú v `docs/product-audit/RELEASE_READINESS_REPORT.md` (ten nahrádza starý zoznam
nižšie). Overené: napojenie appky na DB (všetko existuje), všetky AI funkcie naživo, bloček od fotky cez obrazovku
(`testy/blocek.cjs`, `BIG=1` = 26 nových produktov), nákup/pridávanie/hlas, `core_test.sql` celý 158/0 (prvýkrát),
skúška migrácií nanečisto (`supabase/tests/skuska_migracii.sh` – lokálny PostgreSQL s náhradami Supabase, bez zápisu do DB;
`supabase/tests/odtlacok.sql` porovná schémy): migrácie z repozitára na schéme ostrej DB = presne testovacia DB.
Opravené: normalize-products po bločku spracuje všetky dávky (predtým 20 produktov, zvyšok dokončovali zrušené Prehľady),
nasadené v testovacej DB v5. Čaká na majiteľa: migrácia `20261113000042_auto_size` nie je v žiadnej DB (rozpracovaná 13. 11.)
– odporúčanie vynechať; kredit Gemini 30. 11. došiel (zlyhali bločky aj v ostrej) – zapnúť automatické dobíjanie.
Ostatné edge funkcie v testovacej DB majú staršie `_shared` (guard bez AI_GLOBAL_LIMIT, recipe-ai bez „zveriny“) –
nasadiť z repozitára na začiatku zlúčenia (najprv test, potom ostrá).

**Vzhľad (rozhodnutie majiteľa 30. 11. 2026):** appka má jednu kostru (sklenené panely, trieda `g`) a 5 farebných tém –
Jantár (predvolená, pôvodná oranžová), Oceán, Smaragd, Indigo, Grafit – každú svetlú aj tmavú (Viac → Vzhľad).
Farby, prechody tlačidiel, tiene a pozadia sú v `src/styles/palettes.css` (téma = `data-pal` na `<html>`), pozadia
`public/bg/<téma>-<dark|light>.webp` (navrhnuté, nie fotky), farba lišty iPhonu v `src/theme/statusBar.ts` a `index.html`.
Výkon (30. 11.): prihlásenie sa pri štarte berie z pamäte (AuthProvider storedSession), úvodná obrazovka značky je v index.html (#splash, zmizne pri prvom obsahu), rozmazanie (backdrop-filter) len na lište, hlavičke a poli pridávania – nové karty nerozmazávať; nekonečné animácie len cez transform/opacity.
iPhone farbu lišty v appke z plochy prečíta len pri spustení – po zmene témy/režimu sa appka sama načíta znova (`refreshStatusBarAfterThemeChange`).
Pôvodné témy Teplá kuchyňa, Fotky a sklo a Bistro sú odstránené (uložená voľba sa zmení na Jantár), náhľad `/dizajn` tiež.
Štýly `.w` v `src/mockup/mockup.css` ostali len kvôli prototypu (ukážky v Pomocníkovi) – appka ich už nepoužije.

**Audit appky (od 28. 11. 2026):** zadanie, plán, register zistení a checkpoint sú v `docs/product-audit/`
(začni `AUDIT_PROGRESS.md`). Práca vo vetve `claude/elegant-faraday-o3dy12`. Pred zlúčením do `main` navyše:
práca z vetvy `claude/focused-dijkstra-j60n2h` (13.–15. 11.: hlas, rozpočet AI, zmena hesla – v testovacej DB bežala,
do testovacej appky sa nezlúčila; zlúčená do auditnej vetvy 28. 11. na pokyn majiteľa) a v ostrej DB
oprava SECURITY-001 (vnútorné funkcie párovania bločkov spustiteľné každým prihláseným), migrácie `20261128125237_ai_global_cap_household_limit` (strop AI 10 $/deň, 3 domácnosti na účet)
a `20261128125441_client_errors` + `20261128131722_client_errors_retention` (hlásenie chýb, mazanie po 30 dňoch) a edge funkcie s novým `_shared/guard.ts` (AI_GLOBAL_LIMIT). `.env.development` už ukazuje
na testovaciu DB.

## Kde čo beží

| Čo | Kde |
|---|---|
| Ostrá appka | vetva `main` → Cloudflare Worker `basket-harmony-v2`, DB `kjadeylctafnmgembgev` (od 1. 12. 2026 nová appka v2) |
| Pôvodná appka (záloha) | vetva `zaloha/main-pred-v2-2026-12-01` (commit `9aba9fb`), záloha dát ostrej DB v schéme `zaloha_20261201` |
| Testovacia appka | vetva `design/v2-mobile-redesign` → https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev, DB `esftqxrdrlldvpmwirrx` (režim „staging“, `.env.staging`) |
| Nasadenie | každý `push` – Cloudflare postaví vetvu sám (1–3 min). Overenie: zmení sa `assets/index-*.js` v HTML testovacej adresy. |
| Prototyp v telefóne | https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev/prototyp/ – súbor `public/prototyp/` (vytvorí `python3 prototyp/build.py && python3 prototyp/web.py`). Od Fázy 9 je to aj **ukážka v appke** (`/prototyp/?ukazka=…`), takže musí ísť aj do `main`. |
| Starý repozitár | `markoblaha/basket-harmony` (pôvodná appka z Lovable) – s v2 nesúvisí |

Majiteľ nechce: push do `main` ani Pull Request bez výslovného pokynu. Do ostrej DB len pri zlúčení.

Testovacia DB má kópiu dokladov domácnosti Blahovci z ostrej DB (23. 10. 2026: 66 dokladov, 523 položiek,
416 produktov + aliasy; všetky doklady pripísané Markovi). Fotky dokladov ani `receipt_pages` sa nekopírovali.

**Testovací účet (len testovacia DB, 2. 11. 2026, so súhlasom majiteľa):** `e2e-test@basket-harmony.invalid`, heslo je v trezore
testovacej DB (`select decrypted_secret from vault.decrypted_secrets where name in ('e2e_test_email','e2e_test_password')`),
nie v repozitári. Má vlastnú domácnosť „Testovacia domácnosť (kópia)“ s kópiou údajov Blahovcov (doklady, položky, produkty,
aliasy, zoznamy, rozpočty) + jeden skúšobný bloček „Lidl 5,01 €“ z overenia čítania na pozadí. Blahovci ani Marko ho nevidia.
Starší účet `claude-test-recepty@example.com` (heslo neznáme) ostal nepoužitý.

**Automatické preklikanie appky:** `testy/preklikanie.cjs` – prihlási testovací účet cez obrazovku, prejde 32 obrazoviek
v telefónovej veľkosti v 10 vzhľadoch (5 tém, svetlý aj tmavý) a hľadá chyby JS, neúspešné volania
servera, chybové hlásenia, pretekanie, text mimo obrazovky a prekrytia. Fotky + `report.json` do `testy/vysledky/` (mimo gitu).
`E2E_EMAIL=… E2E_PASSWORD=… node testy/preklikanie.cjs [adresa]` – bez adresy ide na nasadenú testovaciu appku; `ONLY=nakupy,parovanie` preklikne len vybrané obrazovky.
**Test pridávania:** `testy/pridavanie.cjs` (rovnaké premenné) – nový zoznam → okno pridávania → 3 rýchle ťuky na bublinu
= 1 riadok s 3 ks (kontrola aj v DB), pole prázdne, bublina rovnako široká → po dokončení časté veci → ťuk na častú vec
(rovnako veľká, sused sa nepohne) ju nahradí ďalšou → (koniec) zmazanie ťuknutej častej veci ju vráti do bublín →
„rozky 2“ + Enter → posúvanie nechá klávesnicu → ťuk do zoznamu okno zavrie; testovací zoznam na konci archivuje.
**Test toku nákupu:** `testy/nakup.cjs` (rovnaké premenné) – nový zoznam → 3 položky písaním → Nakupovať → všetko do košíka →
Dokončiť nákup → Teraz nie → zoznam je v Histórii. Zapisuje do testovacej DB (zoznam „Tok nákupu …“); rozbehnutý nákup
z prerušeného behu na začiatku ukončí (`end_shopping`).
**Test hlasu:** `testy/hlas.cjs` (rovnaké premenné) – falošný mikrofón (zvukové úseky) + falošný živý prepis „povie“ vety:
rozhovor → nič a „Nepridané · Pridať aj tak“ (ťuk pridá), nákup → položky, „hm“ → bez volania AI, „bol som v Bille“ → obchod
sa nezmení, 4 vety rozhovoru za sebou → mikrofón sa sám pozastaví, známe položky a „nie, tri“ bez AI, nové otvorenie =
prázdny zoznam + „Obnoviť“, Hotovo → „Kam uložiť“ → Nákupy so zvýraznením (kontrola v DB, zoznam „Hlas test …“ sa na
konci archivuje). Rozbor viet je podvrhnutý; `REAL=1` volá skutočnú parse-voice v testovacej DB (~8 volaní AI).
**Test viet hlasu:** `node testy/hlas-vety.mjs` (rovnaké premenné) – 58 viet z `testy/hlas-vety.json` cez parse-voice:
presnosť (nákup / povel / rozhovor), čas odpovede; ~5 centov. Spustiť po každej zmene pokynov pre AI.

## Pred zlúčením testovacej vetvy do `main` – HOTOVÉ 1. 12. 2026 (pozri začiatok súboru)

**Postup bol podľa `docs/product-audit/RELEASE_READINESS_REPORT.md` (1. 12. 2026).** Zoznam nižšie je história – pozor,
nie všetky „súčtové“ migrácie v ňom sú v repozitári presne tak, ako sa púšťali po krokoch; skúška nanečisto 1. 12. potvrdila,
že súbory z repozitára dajú rovnakú schému ako testovacia DB.

1. ~~`main` má 1 zmenu navyše (`9aba9fb`)~~ – HOTOVO 2. 11.: zlúčená do testovacej vetvy, migrácie `receipt_queue`
   a `worker_secret` nasadené v testovacej DB, v trezore testovacej DB je `project_url`. Čítanie bločku na pozadí overené
   (nahratie → databáza → extract-receipt → zjednotenie produktov za ~10 s, náklady v `ai_usage`).
2. Do ostrej DB chýbajú migrácie testovacej vetvy (aj `20261128000051_remove_recipe_plan` z 28. 11.): `20261021000024_item_unavailable`,
   `…025_shopping_time_finish`, `…026_receipt_match`, `…027_recipes`, `20261022000028_staple_items`,
   `20261030000029_product_kinds` (v testovacej DB nasadená ako 3 kroky: product_kinds, product_kinds_units,
   product_kinds_by_name – súbor v repozitári je ich súčet). Funkciu `normalize-products` v3 (druh) nasadiť aj do ostrej.
   Históriu migrácií oboch DB porovnaj (`list_migrations`) – ostrá má niektoré pod inými menami.
   Ďalej `20261102000030_ai_guard` (poistka AI + zamknuté vnútorné funkcie párovania) a `20261102000031_item_catalog`
   (katalóg položiek pre rozpoznanie a odhad ceny v zozname) a `20261102000032_finish_keep_unavailable` (koniec nákupu:
   „nemali“ pokračuje v zozname, pokračujúci zoznam si nechá pôvodný deň), `…033_recipe_week_plan` (deň v pláne
   týždňa, plánovanie bez zoznamu) a `…034_recipe_likes` (Ochutnávač – „Chcem“ za každého člena).
   Výdavky 2.0 a model cien (13. 11.): `20261112000038_price_model` (v testovacej DB ako 2 kroky), `…039_analytics_daily`,
   `20261113000040_price_store_count`, `…041_price_comparable` (v testovacej DB ako 3 kroky: price_comparable,
   price_comparable_kind, price_comparable_sizes – súbor je ich súčet). Po nasadení spustiť `supabase/tests/price_model_test.sql`
   (vráti všetko späť, hľadaj `fails=0`; v ostrej DB treba upraviť názov testovacej domácnosti v 1. riadku bloku).
   Kniha receptov: `20261117000043_recipe_book`, `20261120000044_book_recipe_lang` (jazyk receptu `lang`, cs/sk) a
   `20261120000045_book_recipe_images` (počet fotiek, stav 'source') a `20261120000046_book_recipe_subcategory_yield`,
   `20261126000047_recipe_taxonomy` (nové kategórie receptov – pozri „Nová štruktúra kategórií“; staré „hlavne“ sa preradí
   podľa mäsa, aj vo vlastných receptoch domácností).
   Rozpočet AI domácnosti (15. 11.): `20261114000043_ai_household_budget` (v testovacej DB ako `ai_household_budget`)
   a `20261115000044_ai_daily_refill` (ako `ai_daily_refill`), kontrola backendu `20261115000045_ai_cost_guards`
   (ako `ai_cost_guards`).
3. Edge funkcie: pri zlúčení nasadiť do ostrej všetky z repozitára aj so spoločnými súbormi `_shared/` (gemini, receipt, guard).
   Nasadzujú sa s cestami `<funkcia>/index.ts` + `_shared/*.ts` (vstup `<funkcia>/index.ts`). V testovacej DB: parse-voice v13 (krátke pokyny, 15. 11.) a voice-live-token v9 (účtuje 15 s, 15. 11.),
   recipe-ai v8 (nové kategórie), read-statement v4 (všetky s `guard.ts` – vyžadujú `household_id`, inak NOT_FOUND; AI_MONTH_LIMIT), extract-receipt v3, normalize-products v4.
   Funkciu `proto-images` (vypnutá, 410) možno zmazať.
4. `supabase/tests/core_test.sql` celý nebežal (obsahuje `delete` testovacích riadkov vo vnútri bloku, ktorý sa celý vráti
   späť → treba súhlas majiteľa). Nové časti (fronta dokladov, poistka AI, katalóg položiek) overené samostatným blokom:
   všetko ok (katalóg: člen vidí, cudzí NOT_FOUND, neprihlásený nemá prístup; koniec nákupu MOVE: nákup v histórii,
   nekúpené aj „nemali“ v pokračujúcom zozname, deň zachovaný).

## Čo je hotové v testovacej vetve (oproti `main`)

- **Analytika – druh produktu (30. 10.):** Kategória → Druh (Pivo, Kuracie prsia) → výrobok (značka + balenie).
  `products.kind` (+ `kind_manual`), detail druhu `analytics_kind` (množstvo, priemer €/kg·l·ks, výrobky, obchody od
  najlacnejšieho, nákupy), druhy v `analytics_category`, úprava druhu pri produkte (`set_product_kind`). AI dopĺňa druh pri
  zjednotení; v testovacej DB sú druhy pre 360 produktov doplnené ručne. Obrazovka `features/analytics/KindPage.tsx`.
  V prehliadači s prihlásením zatiaľ neoverené (funkcie overené SQL na dátach domácnosti).

- **Zoznam – plánovanie:** jednoduchý zoznam bez kategórií, najnovšie hore. Po pridaní dorolovanie
  a rozsvietenie riadku. Potiahnutie celej karty: doprava +1, doľava −1, pri poslednom kuse dlhý ťah = zmazať
  (karta odletí, riadok sa zbalí).
- **Dok pri palci** (`features/lists/QuickDock.tsx`, `Composer.tsx`): 5 dlaždíc „istý nákup“
  (SQL `staple_items`), Všetky 3×3, Obľúbené (max 11) s editorom, ťuk = +1 a po 2 s sa pridá,
  dlaždicu nahradí ďalšia. Písanie: 6 bublín, pole prilepené ku klávesnici (`useKeyboardEdge`),
  počet v texte („pivo6“, „6x pivo“ – `lib/parseItem.ts`).
- **Nákup:** kategórie s animáciou v poradí trasy obchodu (`storeRouteOrder`), žiadosti, koniec nákupu.
- **Prehľad zoznamov:** karta živého nákupu pulzuje, recepty v odznaku sa posúvajú (`Marquee`).
- **Recepty:** X na okamžité zrušenie čakajúceho receptu (aj „Rozpracovaný nákup“).
- **Hlas:** len tiché nahrávanie (`useRecorder`) bez spracovania reči telefónu – inak iPhone
  pípa. Zvuk appky (AudioContext) sa po nahrávaní zatvorí, inak pípa pri minimalizovaní. Spracovanie zvuku telefónom
  (echoCancellation, autoGainControl) NEVYPÍNAŤ – bez neho iPhone dáva tichý zvuk a hlas nefunguje vôbec. V testovacej
  appke je nad panelom hlasu kontrolný riadok: stav zvuku · ▲hlasitosť / prah reči · ↑odoslané vety.
  Diktovanie v poli zoznamu: `features/voice/useDictation.ts`. Úseky reči idú na server súbežne (výsledky v poradí),
  kým sa spracúvajú, v zozname je karta „Spracúvam vetu…“. Rozpoznanie reči (`useRecorder`) počíta s tichým
  mikrofónom bez automatickej hlasitosti aj so stálym hlukom; pri dlhom diktovaní odošle úsek už po krátkej pauze.
  Ak iPhone zvuk appky nepustí (prišlo 0 nahrávok od 926f665), do 1,5 s sa ukáže „Ťukni kamkoľvek“ a ťuk ho rozbehne
  (`stalled`/`wake` v `useRecorder`). Overiť na skutočnom iPhone: v záznamoch parse-voice musia pribúdať „audio“.
- **Hlas – len nákup, nie rozhovor (14. 11. 2026, pokyn majiteľa „aby nepridával hocijaké slová, len produkty“):**
  Príčina: keď AI vetu nevyhodnotila ako nákup (prázdny výsledok), appka použila svoj jednoduchý miestny rozbor, ktorý
  každé slovo považuje za položku; AI navyše nezmyselné slová vracala ako „nejasné“ položky. Teraz: parse-voice (v8) najprv
  určí `intent` („list“ / „other“ = rozhovor, otázka, televízor, šum) a pri každej položke `is_product`; z rozhovoru nepridá
  nič (ani recept, ani obchod). Appka rozhodnutie AI rešpektuje (už žiadna náhrada miestnym rozborom), samé výplňové slová
  a výmysly prepisu („hm“, „ďakujem“, „[hudba]“) ani neposiela (`isChatter` v `parse.ts`), mazanie/premenovanie a recept
  z hovorenej vety čakajú na AI, obchod z vety („bol som v Bille“) sa nastaví až po potvrdení. Bez AI (výpadok) pridá len to,
  čo pozná katalóg alebo kategórie. Nepridaná veta sa ukáže s „Nepridané – neznie to ako nákup · Pridať aj tak“ (ťuk ju
  spracuje ako napísanú). Po 4 vetách rozhovoru za sebou sa mikrofón sám pozastaví (šetrí AI – limit 120 viet/hod. – a nič
  náhodné nepribudne). Napísaný text sa nefiltruje (`source: "typed"`). Overené: sada 40 viet na testovacej DB 40/40
  (15 nákupov, 25 rozhovorov), doplnková sada 10/10 (recepty „upečiem bábovku“ áno, „urobím ti čaj“ nie),
  `testy/hlas.cjs` na adrese vetvy s podvrhnutou aj skutočnou AI (`REAL=1`) 10/10. Neoverené: skutočný iPhone so živým rozhovorom.
- **Hlas – oprava podľa fotiek majiteľa + nový tok (14. 11. 2026):** Fotky z 13. 11. 23:08 (stará verzia, 65 viet) ukázali:
  (1) živý prepis pri šume vypísal celý svoj slovník ako vetu („Max - Golden Turtle - Finish - …“ = značky z bločkov) →
  `voice-live-token` v4 posiela len 40 často kupovaných položiek, žiadne značky; appka výrazy oddelené pomlčkami zahodí
  (`isChatter`); (2) „ty kokos“ → Kokos, „Ale to je“, „Ja som nič nevidel“ → citoslovcia v `isChatter`, hovorená veta
  sa ukáže až po AI (už žiadne okamžité zobrazenie miestneho rozboru), celá veta ako názov sa zahodí (`tooLong`);
  (3) recept „Jedlo“ → všeobecné jedlo nie je recept (`isRealDish`, prompt); (4) hlavička karty receptu „Varíš / názov“
  bola v krúžkoch – trieda `.stack` je v novom dizajne skupina avatarov, karta má teraz `v-col`/`v-row`; (5) obchod „.“ →
  `cleanStore`; (6) riadky v okne zoznamov sa prekrývali (stláčanie v rolujúcom okne). parse-voice v9 (príklady z fotiek).
  Overené: 19 viet z fotiek a bežných nákupov so skutočnou AI 19/19.
  **Nový tok:** hlas z lišty otvorí vždy prázdny nový zoznam („Do: nový zoznam“); neuložený zoznam z minula ponúkne
  „Obnoviť“ (neobnoví sa sám). Hotovo → okno „Kam uložiť N položiek?“: Nový zoznam (vlastný názov, obchod alebo
  „Zatiaľ neviem“ – predvolené, deň, kto ho uvidí) / Existujúci (dnešné a budúce navrchu, zoznam na recept má ikonu hrnca
  a „Na recept: …“). Nový zoznam sa vytvorí vždy nový (už sa nespája s rovnako nazvaným). Po uložení appka prejde na
  Nákupy a zoznam sa na pár sekúnd rozsvieti (`lhl`, rovnako ako pri receptoch); otvorené zo zoznamu → späť do zoznamu.
  `testy/hlas.cjs` to celé prejde (11 krokov, aj kontrola v DB).
- **Hlas – ladenie podľa merania (14. 11. 2026, pokyn „čo najlepšie, lacno, profesionálne, dôkladne otestované“):**
  *Diagnostika zo záznamov:* 13. 11. išlo všetkých 65 viet cez živý prepis (spoľahlivý), rozbor AI 0,6–1,0 s; problém
  bol v appke, nie v prepise. *Slovník:* pokus s 500 bežnými potravinami (aj koreniny) zrušený – AI bežné slová pozná,
  dlhý slovník zvádza nezrozumiteľnú reč na tovar („ty kokos…“ → „Tekvicové semienka“) a pravdepodobne predražuje reláciu.
  `voice-live-token` v8 posiela len 40 položiek domácnosti v náhodnom poradí; `isVocabEcho` (parse.ts) zahodí prepis
  s výrazmi v poradí slovníka (výpis pri šume). Koreniny ostali len v kategóriách (`categories.ts`).
  *Lacnejšie a rýchlejšie:* rýchla cesta bez AI – hovorená veta len zo známych položiek katalógu („dve mlieka a chlieb“,
  `catalogOnly` v engine.ts, slová z rozhovoru ako „je“, „kde“ ju vypnú) a oprava množstva („nie, tri“) idú rovno do
  zoznamu. parse-voice v10: každá veta začína lacným flash-lite (predtým si inštancia po jednom oneskorení zapamätala
  2× drahší 3.6-flash – 16 z 58 viet), limit 4,5 s, záznam „parse-voice záloha“ s dôvodom; anglické názvy ostanú
  anglické. Appka čaká na AI 8 s (server najviac 7 s).
  *Merania (testovacia DB):* `testy/hlas-vety.mjs` + `hlas-vety.json` – 58 viet s očakávaným výsledkom: **58/58**
  (nákup 21, povel 7, rozhovor 30), medián 1,16 s, 90 % do 1,7 s, 0,076 centa za vetu, všetko flash-lite.
  Náklady: živý prepis ~0,9 c za otvorenie (odhad), rozbor 0,076 c za vetu (známe položky 0) → bežné diktovanie ~1–1,5 c.
  `testy/hlas.cjs` 12/12. *Cena (cenník Google 14. 11.):* flash-lite vstup $0,30 / výstup $2,50 za 1M tokenov, cache $0,03;
  živý prepis ~$0,009/min reči. Rozbor vety: ~1 650 tokenov vstupu (64 % ceny) + ~110 výstupu; implicitná cache sa NEdeje
  (log „parse-voice tokeny … z cache 0“) – úspora len skrátením pokynov (~30 %) alebo explicitnou cache (~1 $/mes. za celú
  appku, oplatí sa od ~3 000 viet/mes.). Strop AI na domácnosť znížený 15. 11. (pozri nižšie). Najväčšia úspora do budúcna: v natívnej appke rozpoznávanie reči priamo v telefóne
  (zadarmo) namiesto živého prepisu. Neoverené: skutočná reč (prirodzený syntetický hlas Piper sa nepodarilo stiahnuť – prostredie
  to nepovolilo; espeak je príliš robotický) a iPhone.
- **Hlas – náklady pre rodinu 3–4 ľudí (15. 11. 2026, predplatné 4 €/mes. za domácnosť):**
  *Rozpočet patrí domácnosti, nie osobe* (migrácia `20261114000043_ai_household_budget`): hlas + recepty (voice-live,
  voice-live-audio, parse-voice, recipe-ai) najviac **1,20 $/mes.** (`_ai_voice_month_cap`), všetka AI spolu (aj bločky)
  najviac **2 $/mes.** (`_ai_month_cap`, predtým 5 $). Po vyčerpaní `ai_allow` hlási `AI_MONTH_LIMIT` (guard.ts → 429):
  appka zastaví mikrofón (bledý, neaktívny), ukáže „Hlas má tento mesiac vyčerpaný rozpočet domácnosti…“ a otvorí písanie –
  písanie aj známe položky fungujú bez AI; obnoví sa 1. dňa mesiaca. Bločky tým nie sú dotknuté (majú vlastný RECEIPT_LIMIT).
  Hodinový limit (`AI_LIMIT`) má vlastnú správu a ďalší ťuk skúsi znova.
  *Presné účtovanie živého prepisu:* predtým sa každé otvorenie rátalo ako minúta. Teraz `voice-live-token` v9 započíta 15 s
  a appka po relácii nahlási skutočné sekundy reči (`log_voice_live`, riadok `voice-live-audio`, najviac 6 min).
  *Kratšie pokyny pre AI* (parse-voice v13): vstup z ~1 650 na ~930 tokenov, pri texte sa nevracia prepis →
  **0,051 c za vetu** (predtým 0,076, −33 %); sada viet 58/58, medián 1,2 s, všetko flash-lite. Názov jedla z AI dostane
  veľké písmeno v appke (`api.ts`).
  *Denné dopĺňanie (migrácia 044, pokyn „plnohodnotne využívať, ale so stropom, aby som zarobil“):* k danému dňu smie
  domácnosť minúť len `strop × (deň + 4) / dní v mesiaci` (`_ai_month_share`), nevyužité ostáva. 1. deň 20 c na hlas
  (≈ 20 nákupov hlasom), každý ďalší deň +4 c (≈ 4 nákupy; bežná rodina ~1 denne), posledný deň celý strop – mesačný
  maximálny náklad sa nemení. Nikto (napr. dieťa) tak nevyčerpá hlas rodine na celý mesiac, po vyčerpaní „zajtra sa hlas
  doplní“. Kód ostal `AI_MONTH_LIMIT` (edge funkcie bez zmeny). Overené blokom s vrátením (`fails=0`: 15. 11. podiel 0,633
  = 0,76 $, nad ním AI_MONTH_LIMIT, cudzí NOT_FOUND) a `testy/hlas.cjs` 13/13 aj s `REAL=1`.
  *Ekonomika (4 €/mes.):* po DPH 23 % a poplatku obchodu 15 % ostane ~2,75 €; servery (Supabase Pro ~25 $/mes.) pri 100
  rodinách ~0,23 €/rodinu. AI bežnej rodiny ~0,15–0,40 €, najviac (strop hlasu 1,20 $ + bločky) ~1,20 € → aj najnáročnejšia
  rodina je v zisku (~1,30 €), bežná ~2,1–2,4 €.
  *Kontrola celého backendu a frontendu (15. 11., pokyn „skontroluj backend a frontend, nájdi chyby a oprav“):*
  Záznamy oboch DB za 24 h bez chýb; všetkých 61 funkcií volateľných z appky overuje prihlásenie aj členstvo, vnútorné
  funkcie sú zamknuté, všetky majú `search_path = ''`; RLS na všetkých tabuľkách (súkromný zoznam vidí len autor).
  Opravené (migrácia 045 + read-statement v4): (1) `queue_receipt` („Prečítať znova“, pridanie strany, spojenie) spúšťala
  AI bez limitu → mesačný rozpočet + najviac 80 čítaní za 24 h (`RECEIPT_LIMIT`); (2) člen mohol priamo meniť všetky
  stĺpce bločku (stav → plánovač čítal znova bez limitu; `image_path` → AI by prečítala súbor inej domácnosti) → priamo
  len `store_name, purchased_on, total, category_id`; (3) import výpisu posielal PDF do AI bez limitu → `guardAi`
  ('read-statement': 10/h, 30/deň, celkový rozpočet; hlasový ho neblokuje), appka ukáže dôvod (`readStatement`);
  (4) anon bez práv na tabuľky. Frontend: zoznam bločkov pri chybe načítania ukáže chybu (nie „žiadne bločky“),
  „Späť“ pri „bez bločku“ ukáže chybu, `useUserId` hádže kód NOT_AUTHENTICATED, os grafu cien a veľkosti balení cez
  `formatNumber` (v angličtine bodka). Overené: blok s vrátením `fails=0`, preklikanie 4 vzhľady × 36 obrazoviek 0 nálezov,
  `nakup.cjs` 8/8, `hlas.cjs` 13/13, bloček od nahratia po potvrdenie (testovací bloček „Lidl (E2E test)“ z 15. 1. 2020
  ostal v testovacej domácnosti), `deno check` všetkých funkcií (push-send má len typové upozornenie novšieho Dena).
  Bez zmeny (zámerné / nízky dopad): upozornenia advisora na SECURITY DEFINER funkcie (pravidlá sú v DB), nezaindexované
  cudzie kľúče a `auth.uid()` v RLS pri receptoch (malé dáta domácnosti). Ochranu pred uniknutými heslami zapína majiteľ
  v Supabase (Authentication → Sign In / Providers → Email; vyžaduje platený plán).
  *Kontrola rozhrania (15. 11., pokyn „prihlásenie, nápovedy, animácie, notifikácie, responzivita, ovládanie,
  nastavenia – navrhni a vyrieš, čo chýba“):* Prihlásenie (automatické dopĺňanie hesiel, odkazy na podmienky, chyby)
  a upozornenia (stavy nepodporované / pridať na plochu / zakázané / zapnúť) sú v poriadku; tlačidlá na hlavných
  obrazovkách majú ≥ 40 px; toasty majú `aria-live`; animácie rešpektujú „obmedziť pohyb“. Opravené: **20 pravidiel
  hlasu (okno „Kam uložiť“, „Nepridané“, nedostupný mikrofón) bolo len v generovanom `mockup.css`** – presunuté do
  `prototyp/css/polish.css` (pravidlo doplnené do CLAUDE.md); prepínač „Svetlý | Tmavý | Podľa systému“ pretekal
  v Skle (`.seg > button` podľa obsahu); náhľad témy „Dobrý veče“ na 360 px; spodný text uvítania sa kryl s lištou;
  Viac: horná sekcia „Treba vybaviť“ (predtým druhé „Upozornenia“), „Chýba 14 bločkov · odfoť ich“, riadok „O aplikácii“
  (predtým druhá „Pomoc“), šípka pri mene (profil), **Zmeniť heslo** v profile (odkaz e-mailom, len účty s heslom);
  nápoveda „?“ pre Bločky (3 tipy + kapitola ukážky); zoznam bločkov s jednotnými názvami obchodov (LIDL = Lidl);
  karta Odhad pri prázdnom zozname vysvetlí „všetko je v košíku“ / „pridaj položky dole“. Overené: preklikanie
  4 vzhľady × 36 obrazoviek pri 393 aj 360 px 0 nálezov, `hlas.cjs` 13/13, nápovedy bločkov (fotky prezreté).
  Návrhy na rozhodnutie majiteľa (v appke nie sú): chýbajúce bločky staršie ako ~14 dní nepripomínať (dnes 4 miesta:
  bodka na avatare, Domov, odznak 9+ na Výdavkoch, Viac); pri vydaní v App Store pridať „Prihlásiť cez Apple“ (Apple
  to vyžaduje, ak appka ponúka Google); na Domove pri 360 px sa skracuje „7 položiek · ~9 €“ (užšie tlačidlo).
  *Odhad:* rodina 4 ľudí ~2–3 nákupy týždenne hlasom ≈ 0,30–0,60 $/mes. (živý prepis ~0,9 c/min reči je väčšina ceny),
  strop 1,20 $ dosiahne len extrémne používanie. `testy/hlas.cjs` 13/13 aj s `REAL=1` (krok 13: vyčerpaný rozpočet).
  Najväčšia ďalšia úspora: natívna appka s rozpoznávaním reči v telefóne (zadarmo) – živý prepis by odpadol.
- **Viac:** hlavné prepínače + „Rozšírené“, rozpočet cez list z Analytiky, poradie obchodov ťahaním,
  vibrácie na iPhone cez systémový prepínač (`haptic()` v `components/kit.tsx`).
- Systémová lišta iPhonu vo farbe témy, plynulejšie animácie (`components/motion.ts`: FLIP, animateOut, collapseOut).

## Prestavba testovacej appky podľa mockupu (plán schválený 2. 11. 2026)

Plán `prototyp/plan-prestavby.html`: fázy 0 (poistky, bezpečnostné opravy, testovací účet) → 1 vzhľad a kostra → 2 Domov,
Nákupy, História → 3 zoznam a pridávanie (všeobecná/druh/značka) → 4 nákup a bloček → 5 hlas 2.0 → 6 recepty → 7 výdavky →
8 upozornenia a Viac → 9 uvítanie a nápovedy (ukážka bez zápisu do DB) → 10 pred obchodmi. Každá fáza: súpis, migrácia do
testovacej DB + core_test, kód + sk/en, `npm run check`, prekliknutie testovacej adresy, push, odskúšanie majiteľom.
Rozhodnutia majiteľa (2. 11.): vo všetkých piatich rozporoch ide appka podľa mockupu (kategórie v zozname, návrhy pri písaní
ako zoznam riadkov, rad často kupovaných namiesto doku, záložky Domov · Nákupy · mikrofón · Recepty · Výdavky s Viac pod
avatarom, témy Teplá kuchyňa a Fotky a sklo – obe, každá svetlá a tmavá). Pravidlo: vždy len jedna fáza, ďalšia až po „OK“
majiteľa; žiadny Pull Request bez pokynu.

**Fáza 0 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** zlúčená zmena z `main` (čítanie dokladov na pozadí, meranie nákladov AI);
poistka AI – `parse-voice` a `recipe-ai` pred volaním Gemini overia v DB (`ai_allow`), že volajúci je členom domácnosti a
domácnosť neprekročila limit (hlas 300/h a 1500/deň, recepty 40/h a 200/deň; počíta sa z `ai_usage`), spotreba sa zapisuje;
appka posiela `household_id` (`features/household/current.ts`); chyba `error.AI_LIMIT`. Zamknuté vnútorné funkcie
`_auto_match_receipt`, `_receipt_list_score` (a spúšťače). Testovací účet + `testy/preklikanie.cjs` (0 nálezov, 2 vzhľady × 22 obrazoviek).
Hlas pri prekročení limitu ukáže len všeobecné „nerozumel som / nepodarilo sa“ (konkrétny text príde s Hlasom 2.0 vo Fáze 5).
Ďalej: Fáza 1 (vzhľad a kostra).

**Postup prestavby (pokyn majiteľa 2. 11.): appka má byť 1:1 ako interaktívny mockup, napojená na funkčný backend.**
Preto sa vzhľad NEkreslí nanovo – preberá sa priamo kód mockupu: `python3 prototyp/do-appky.py` vygeneruje
`src/mockup/mockup.css` (štýly prototyp/css bez rámu telefónu, obmedzené na obal `.bhm`, animácie s predponou `mk-`),
`src/mockup/icons.ts` (ikony Phosphor), `src/mockup/assets.css` + `public/mk/em|pic` (3D emoji a fotky). Na `<html>` je trieda
témy ako na `.app` v mockupe (`w` / `g`, tmavý `t-d`). Prenesená časť appky je v `<div className="bhm">` (= `.app` mockupu);
rozdiely voči rámu telefónu (posúvanie okna, pevná lišta, okraje iPhonu) sú len v `src/mockup/adapt.css`. Prvky z `ui.jsx`
sú v `src/mockup/ui.tsx` (I, E, IB, Seg, MeBtn, Back, MkHeader). Každá ďalšia fáza prenesie obrazovky z `prototyp/src/*.jsx`
takmer doslova a napojí ich na `features/*/api.ts`; mockup ostáva jediný vzor (zmena vzhľadu = zmena v prototype + skript).
Staré (ešte neprenesené) obrazovky ostávajú mimo `.bhm` a používajú farby tém zo `src/styles.css` + `styles/themes.css`.

**Fáza 1 – HOTOVÁ 2. 11., prerobená 1:1 (čaká na „OK“ majiteľa):** témy Teplá kuchyňa / Fotky a sklo × svetlý / tmavý /
podľa systému (`bh.style`, `bh.theme`), lišta, hlavička (avatar · malý nadpis pri posúvaní · tlačidlá, veľký nadpis),
pozadie Fotiek a skla (.bgl z mockupu), výber témy vo Viac – všetko z kódu mockupu. Domov je zatiaľ rozcestník (Fáza 2),
na zozname sa lišta skryje ako v mockupe. Tlačidlo „?“ (nápovedy) príde vo Fáze 9. Preklikanie 4 vzhľady × 23 obrazoviek: 0 nálezov.

**Fáza 2 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** z mockupu prenesené Domov (`/`, `features/home/HomePage.tsx`:
Treba vybaviť = nákupy bez bločku za 30 dní, Nákupy = kto nakupuje + najbližší zoznam s Nakupovať, Naplánované recepty =
`recipe_plans` PENDING, Rýchlo), Nákupy (`/lists`, `ShoppingHub.tsx`: karty .lcard s košíkom, + Nový zoznam, História),
História (`/history`) a detail nákupu (`/history/:id`, `HistoryScreens.tsx`: spolu z bločku, Odfotiť bloček, kúpené
položky, Nakúpiť znova = nový zoznam na zajtra s rovnakými položkami cez add_item). Ikony položiek: 3D emoji podľa názvu
z katalógu mockupu (`src/mockup/catalog.ts`, `emojiFor`), dlaždice obchodov podľa názvu zoznamu (`storeKeyOf`).
Appka sa otvára na Domove; Nákupy sú na `/lists`. Databáza bez zmeny.
**Fáza 3 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** zoznam (`/lists/:id`) prenesený z mockupu: `ListView.tsx`
(hlavička Späť „Nákupy“ · ľudia · ⋯, názov s obchodom a dňom, karta Odhad nákupu s rozpätím a Nakupovať, položky,
skupiny receptov podľa poznámky „na …“, V košíku s Odstrániť/Vrátiť) a `ListParts.tsx` (riadok ceny, potiahnutie
+1/−1/zmazať, ťuk na množstvo = − / +, pole s návrhmi a „Často kupujete“, detail položky: množstvo, Kusy/Váha, odhad,
bežná cena s históriou, Spresniť druh alebo značku, poznámka, Presunúť do, Zmazať). Mikrofón v poli otvorí hlasový režim
rovno pre tento zoznam (Fáza 5 ho prerobí). Nákupný režim, žiadosti a sledovanie ostali v `ShoppingPage.tsx` (Fáza 4).
Rozpoznanie a ceny: `itemCatalog.ts` (+ testy) nad DB funkciou `item_catalog` (produkty domácnosti s nákupmi z bločkov
za 180 dní). Pravidlo „appka nič nedomýšľa“: všeobecná položka = druh `products.kind` („pivo“ → priemer druhov piva
v tej istej kategórii), druh = názov produktu („Svetlé pivo 12°“), značka = `products.brand` s hovorovými menami
(„plzeň“ → Pilsner Urquell, cena len z nej); inak sa pridá text tak, ako je, bez ceny. Druh/značka = medián
posledných 3 nákupov za 120 dní (prednostne v obchode zoznamu), všeobecná = priemer bez extrémov; vážený tovar
v kusoch = cena za kg × bežne kupovaná váha (pri 3+ kusoch váha kusu). Rovnaký odhad je na kartách v Nákupoch a na Domove
(`estimate.ts`). Starý `PlanList`/`Composer`/`QuickDock`/`EditItemSheet` sa už na zozname nepoužívajú (Composer ešte
v nákupnom režime). Menu ⋯ je zatiaľ starý panel – prenesie sa s Fázou 4.
**Fáza 4 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** z mockupu (`shop.jsx`, `receipt.jsx`, menu ⋯) prenesené:
nákup v obchode (`ShopScreen.tsx`: hlavička s časom, sumou v košíku a pásikom, obrazovka ostáva zapnutá, položky podľa
trasy v obchode s „Teraz: …“, odškrtnutie fajkou v ikone, ⋯ → Nemali, žiadosť člena s Pridať/Odmietnuť, Dokončiť),
„Nákup dokončený?“ (nechať nekúpené na budúce = `finish_shopping` MOVE, inak sa odstránia; Odfotiť bloček / Teraz nie),
bloček (`ScanScreen.tsx`, `/scan?nakup=<id>`: odfotiť / z galérie → „Čítam bloček“ (server) → výsledok so
spárovaním riadkov s kúpenými položkami, zaplatené vs. odhad, navyše, čo chýba), sledovanie nákupu iného člena
(`FollowScreen`, „Poprosiť o…“ = žiadosť), menu ⋯ (`ListMenuSheet.tsx`: premenovať, zmeniť obchod = názov, skopírovať
ako text, odstrániť odškrtnuté, zmazať = archivovať s Vrátiť). Odfotiť bloček z Domova a z detailu nákupu ide na `/scan`.
Starý nákupný režim a staré časti zoznamu zmazané (ShoppingMode, PlanList, Composer, QuickDock, EditItemSheet,
ListSheet, ListActionsSheet). Rozdiely od mockupu: prepínač „Zapísať ceny“ vo výsledku bločku nie je (appka ceny
z bločku zapisuje vždy), tlačidlo je „Hotovo“ (bloček je už uložený). Sledovanie (Follow) sa nedalo preklikať –
testovací účet je v domácnosti sám.
**Fáza 5 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** hlasový režim (`VoiceSession.tsx`) má vzhľad a ovládanie z mockupu
(`voicetalk.jsx`): hore „Do: <zoznam>“ (predvolene najbližší otvorený zoznam, ťuk → „Kam pridávať?“), položky padajú
zhora s ikonou, cenou a viditeľnou opravou na 3 s (~~plzeň~~ → Pilsner Urquell, ~~2 ks~~ → 3 ks), nejasná položka
s možnosťami, ťuk = úprava (rýchle množstvá, „Upravujem: …“, Zmazať), dole „Počúvam / Počujem / Pozastavené“, Písať,
guľa (pauza), Hotovo → ak cieľ nie je jasný, „Kam pridať N položiek?“ (existujúci zoznam alebo nový: obchod, deň,
kto ho uvidí – „Iba ja“ = súkromný). Engine ostal (tiché nahrávanie bez pípania, parse-voice, recepty hlasom, koncept
v zariadení). Nové: názvy sa pri uložení riadia katalógom (plzeň → Pilsner Urquell) a z názvu od AI ostanú len slová,
ktoré zazneli (`keepSaidWords` – „dve mlieka“ ≠ „Mlieko plnotučné“). Mikrofón v poli zoznamu otvorí hlas pre ten zoznam.
Známe: pri veľmi rýchlych vetách za sebou (bez pauzy) sa môžu výsledky AI premiešať – pri bežnom diktovaní nie.
**Fáza 6 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** Recepty z mockupu (`cookbook.jsx`, `recipes.jsx`, `book.jsx`):
`RecipesPage.tsx` (Kniha receptov: hľadanie aj hlasom – tiché nahrávanie, Ochutnávač, kategórie s fotkami, rýchly výber,
odporúčané, zdroje; Moje: pridať vlastný, obľúbené, pridané vami, naposledy varené; Plán týždňa: 7 dní, chýbajúce suroviny
do najbližšieho zoznamu), `CollectionPage.tsx` (`/recipes/c/:druh/:id`, triedenie), `RecipePage.tsx` (detail: fotka,
čas, kcal, cena za porciu z bločkov, porcie, „mám doma“ ťukom – pamätá sa v zariadení `bh.recipeHave` (od 14. 12. nahradené, pozri začiatok), základné suroviny
predvolene doma; postup; listovanie; dole Kúpiť N surovín), `sheets.tsx` (Naplánovať, Pridať suroviny – nový zoznam
alebo existujúci, deň), `CookPage.tsx` (kroky, viac časovačov naraz, Hotové je keď / Tip, suroviny), `TastePage.tsx`
(`/recipes/taste`, potiahnutie, dvojťuk = Chcem, Zhoda! keď recept chce aj iný člen). Kategórie knihy sú mapované
na kategórie a druh mäsa receptov appky (`mk.tsx` RCATS). Rozdiely: v knihe nie je sekcia „Na otestovanie AI“
(obsah knihy je samostatný projekt); pri chýbajúcom recepte appka nesľubuje doplnenie (nemá kam si to zapísať);
AI otázky počas varenia a starý košík receptov (`/recipes/cart`, `/recipes/check`) z obrazoviek zmizli – súbory ostali.
**Fáza 7 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** Výdavky z mockupu (`money.jsx`, `receipt.jsx`): `MoneyPage.tsx`
(`/analytics`: chýbajúce bločky s Odfotiť / Bloček nemám, Odfotiť bloček / Všetky bločky, Týždeň / aktuálny mesiac / Rok
v adrese `?per=`, prstenec kategórií so súčtom a porovnaním, rozpočet – panel s posuvníkom, týždne/mesiace, kam peniaze
odišli, obchody, „Oplatí sa vedieť“ zo zmien cien a dochádzajúcich vecí; v téme sklo veľké číslo a dlaždice),
kategória → druh → výrobok → bloček a obchod v štýle mockupu (`CategoryPage`, `KindPage`, `ProductPage` – úprava
a zlúčenie výrobku ostali pod ⋯, `StorePage`), Bločky (`ReceiptsPage`: mesiace, po dňoch, hore „Na kontrolu“,
v ⋯ výdavok bez bločku a výpis z banky) a detail bločku (`ReceiptDetailPage`: zaplatené, rozdiel, kontrola s
opravami, nákup / Priradiť k nákupu, položky → výrobok, fotka, Upraviť / Pridať položku / Zmazať). Databáza bez zmeny
(všetko z analytics_*). Zmazané staré obrazovky (AnalyticsLayout, OverviewTab, CategoriesTab, StoresTab, akit, charts,
ReceiptRow, UploadStatus, useBatch). Rozdiely: zoznam bločkov už nemá hľadanie, spájanie a hromadné nahrávanie
(mockup ich nemá); `/analytics/products` (hľadanie výrobkov) ostal len ako adresa.
**Fáza 8 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** Viac z mockupu (`more.jsx`, `notif.js`): `MorePage.tsx` – profil,
Upozornenia (`features/more/notif.ts`: kto nakupuje, kto pridal položky, chýbajúce bločky, zmena ceny; počíta sa
z existujúcich dát, „prečítané“ v zariadení `bh.notifSeen`; nové označí červená bodka na avatare `MeBtn`), Téma, Vzhľad,
Domácnosť (členovia, Pozvať – odkaz cez zdieľanie telefónu alebo skopírovanie, jedna pozvánka na otvorenie, Spravovať,
Prepnúť, Nová), Nastavenia (rozpočet cez panel z Výdavkov, Čo mám doma – `bh.pantry`, recepty to predvolene nekúpia,
obchody, upozornenia, prepínače, rozšírené, jazyk, export, pomoc), Odhlásiť, Zmazať účet, zdroje fotiek. Databáza bez
zmeny. Chýbajúce ikony Phosphor (bell, sign-out, download-simple) v `src/mockup/icons-extra.ts`. Podstránky
`/more/household`, `/more/notifications`, `/more/stores`, `/more/tiles` ostali v pôvodnom rozložení (mockup ich nemá).
Upozornenia do telefónu (push) sú samostatný krok.
**Fáza 9 – HOTOVÁ 2. 11. (čaká na „OK“ majiteľa):** Uvítanie, ukážka a nápovedy (`src/features/help/`, mockup
`coach.jsx`, `tour.jsx`). Stav v zariadení `bh.help` (uvítanie prebehlo, nápovedy zap./vyp., videné, prejdené kapitoly,
Prvé kroky). Vitajte pri prvom spustení v zariadení: „Prezrieť si ukážku“ (Zoznámte sa → Základy, 3 kapitoly) alebo
„Začať naprázdno“ (prehrajú sa nápovedy Domova, na Domove karta Prvé kroky: prvý zoznam / pozvať / prvý bloček). Potom
nič samo – „?“ vpravo hore na Domove, Nákupoch, zozname, Histórii, Receptoch, recepte, Výdavkoch, Viac, v nákupe,
sledovaní, hlase, varení a Ochutnávači ponúkne nápovedy obrazovky / kapitolu / celú ukážku; Viac → Pomoc a ukážka
(8 kapitol, nápovedy zap./vyp., ukázať znova). Nápovedy (`hints.ts`, 35 tipov, texty `co.*`) ukazujú na skutočné prvky.
**Ukážka beží v mockupe** cez celú plochu (`Demo` → `/prototyp/?ukazka=zaklady|vsetko|k0…k7&tema&vzhlad[&z=pomoc]`):
mockup v tomto režime nič neukladá ani neposiela, koniec a prejdené kapitoly oznámi appke správou (`bh-demo-end`,
`bh-demo-ch`). Overené: celé Základy v appke až po koniec, do DB počas ukážky žiadny zápis. Oprava prevodu štýlov:
trieda svetlého režimu `t-l` (okná nápovedy mali priehľadné pozadie). Od Etapy 7 (3. 11.) má ukážka vymyslené údaje,
tyká a v appke má 0,7 MB; je stále len po slovensky.
**Plynulosť animácií – 2. 11. (na žiadosť majiteľa):** meranie so 4× spomaleným procesorom ukázalo: pole dole počas
prechodu odskočilo (posun obrazovky z nej urobil kontajner pre pevné prvky), poloha posúvania skákala a nevracala sa,
stará obrazovka zmizla naraz, pri prvom otvorení obrazovky prebehla prázdna stránka, rad návrhov v zozname pribudol
neskôr (+60 px), ťah panela prekresľoval obsah, nekonečné pulzy prekresľovali tieň v každom snímku, hlášky miznuli naraz.
Oprava: prechody cez View Transitions (`src/components/navMotion.tsx`, `MotionRouter` namiesto `BrowserRouter`):
prehliadač nasníma starú obrazovku, appka v pokoji nakreslí novú, potom sa snímky vymenia mimo hlavného vlákna –
dopredu sprava, späť doprava, bloček/varenie/Ochutnávač zdola, záložky prelínaním, zmena len parametrov adresy bez
animácie (CSS v `src/styles/shell.css`). Poloha posúvania: nová obrazovka hore, späť = pôvodné miesto (`bh.scroll`
v relácii). Stiahnuté obrazovky sa vykreslia hneď (`page()` v `App.tsx`), čakanie na kód nechá starú obrazovku.
Potiahnutie späť z okraja: pevné prvky dostanú vyrovnanie, návrat len prelínaním. Panel: ťah bez prekresľovania,
švih nadol zavrie. Nákup/sledovanie začaté na zozname vyjde zdola, hlas sa zatvorí zasunutím nadol, hlášky plynulo
odídu. Bez podpory View Transitions (iOS < 18) len krátke prelínanie. Pri „obmedziť pohyb“ v telefóne bez animácií.
3. 11.: Recepty bez čísla na lište (počítalo aj recepty bez dňa, ktoré v Receptoch nevidno; mockup číslo nemá).
Výdavky: listovanie obdobím ‹ › (mesiac, týždeň, rok) – `?o=-1` v adrese, platí aj na detailoch; v Roku ťuk na mesiac.
11. 11.: Plán týždňa – časti „Bez dňa“ (recepty pridané do nákupu bez dňa) a „Z minulých dní“ (neuvarené); „Určiť deň“ = `plan_recipes` s pôvodným zoznamom a bez surovín (nič sa nepridá dvakrát), dá sa aj odstrániť z plánu. Bez zmeny DB (migráciu `set_recipe_plan_day` majiteľ nepovolil – netreba).
11. 11.: **Vizuálne doladenie** (pokyn majiteľa: svetlé vzhľady pôsobili ako demo) – `src/mockup/finish.css` (načítava sa
posledné): tiene vo farbe témy (kontakt + mäkký rozptyl), Teplá svetlá – karty s jemným prechodom, textúra papiera 3 %,
hlavné tlačidlo s prechodom a hranou; Sklo svetlé – redší závoj (pozadie má farbu), karty ako zmatnené sklo
(backdrop blur 22 px, saturate 1,7) so svetlou hranou, aj v tmavom; texty na fotkách kategórií čitateľné (silnejší
prechod, tieň, max 2 riadky); prepínač (`Seg` v `ui.tsx`) má posuvnú zvolenú plochu; ikona lišty poskočí; odozva na
dotyk (stmavnutie, ikonové tlačidlá). Opravy: fotky jedál v štvorčekoch (`.th`) sa neukazovali – triedy `pic-` majú
`:root` (`do-appky.py`, `kniha.css`); suma Spolu na detaile výrobku pretekala; chýbajúce bločky – fotoaparát ako ikona,
dátum v jednom riadku; podnadpis na Domove sa nezalomí s „·“ na začiatku riadku; recepty bez fotky majú emoji podľa
jedla (`art()` v `mk.tsx`); varenie – posúvaný krok pri okraji zmizne. `testy/preklikanie.cjs` vie aj inú veľkosť (`W=375 H=667`).
**Zlúčenie 11. 11. (pokyn majiteľa „zlúč to do testovacej appky“):** do testovacej vetvy prišiel „Finálny vzhľad“ a naklikanie
kusov z vetvy `claude/jolly-lamport-pu5abj`. Z „Vizuálneho doladenia“ vyššie ostali len emoji podľa jedla (`mk.tsx`),
mäkký okraj varenia (`adapt.css`) a `W/H` v preklikaní; `src/mockup/finish.css` a posuvná plocha v `Seg` (`ui.tsx`) boli
odstránené – robili to isté ako `prototyp/css/finish.css` (dva jazdce prepínača, dve vrstvy tieňov).
Automatické testy prototypu (Playwright, vzor aj pre testy appky): `prototyp/testy/` – `sprievodca.cjs` (celá ukážka,
FLOW=basics|rest|all), `napovedy.cjs` („?“ na 13 obrazovkách), `pridavanie.cjs` (smotana/pivo/plzeň…), `rozlozenie.cjs`
(pretekanie a prekrývanie na všetkých obrazovkách), `metriky.cjs` (ťukacie plochy, písmo, kontrast). Spustenie:
`python3 prototyp/build.py && python3 prototyp/test-html.py && node prototyp/testy/<test>.cjs`.

**Pohyb nápoved, ukážky a hlášok (27. 11., pokyn majiteľa „pomalšie, prirodzene, aby človek stihol zaregistrovať“):**
spoločné hodnoty pohybu `--gd-*` a štýly „Pohyb nápoved a ukážky“ na konci `prototyp/css/polish.css` (do appky cez
`do-appky.py`). Poradie vždy: stmavne + svetlo sa zúži na prvok (pri ďalšej nápovede sa k nemu plynulo presunie, 680 ms)
→ prvok 2× zažiari → až potom bublina/karta → rúčka priletí a ťukne najviac 3× (nič nebliká donekonečna).
Nápovedy (`features/help/Coach.tsx` = `prototyp/src/coach.jsx`): ťuk mimo bubliny už nič nepreskočí (len zvýrazní Ďalej),
ťuk na prvok s rúčkou ho najprv viditeľne stlačí (~0,5 s), Enter = Ďalej, Escape = zavrieť, pri „?“ sa čaká, kým
posúvanie k prvku dobehne. Ukážka (`prototyp/src/tour.jsx`): svetlo sa medzi krokmi presúva (nezhasne), karta vyjde až keď
je svetlo na mieste, „Ukáž mi to“ – rúčka letí 760 ms, zastaví, ťukne s vlnkou, po akcii 0,7 s pauza, písanie 150 ms/znak;
splnený krok svieti zelene 1,3 s. Pri „obmedziť pohyb“ v telefóne len krátke prelínanie. Hlášky (`components/toast.tsx`):
dĺžka podľa textu (`readMs`, 3,5–8 s, chyby 6–10 s, upozornenia 5–9 s), kým je na nich prst/myš, nezmiznú.
Overené: v appke (lokálne s testovacou DB) časová os nápovedy – svetlo 0,5 s, bublina+rúčka 1,2 s, presun 0,7 s, ťuk mimo
nepreskočí; `napovedy.cjs` a celá ukážka `sprievodca.cjs FLOW=all` (37 krokov) bez chyby. Na skutočnom telefóne neoverené.

## Rozhodnutia majiteľa (nemeniť bez opýtania)

- ~~Plánovanie bez kategórií~~ a ~~6 bublín / dok~~ – 2. 11. nahradené mockupom (pozri Prestavba). Kategória sa priraďuje
  pri pridaní. Poradie trasy je všeobecné, nie podľa obchodu.
- Pridávanie: appka nič nedomýšľa – „smotana“ = Smotana (priemer druhov), „kyslá smotana“ = druh, „plzeň“ = značka (cena len z nej).
- Nápovedy a ukážka sa samy ukážu len pri prvom spustení, potom len cez „?“. Ukážka nesmie zapisovať do DB.
- Hlas nesmie vydávať žiadne zvuky. Pásik ˄ ˅ ✓ nad klávesnicou iPhonu z webu skryť nejde (len natívna appka).
- Texty po slovensky, jednoduché, bez skloňovania mien („Nakupuje: Lucia“).
- **Hlavné záložky bez veľkého nadpisu (30. 11., potvrdené 2. 12. 2026):** názov obrazovky je len v spodnej lište; návrh
  veľkého nadpisu (UI-021, štýl Apple) majiteľ zamietol – neponúkať znova. Schválené 2. 12.: sklenená hláška s ikonou,
  odznak chýbajúcich bločkov len za 7 dní, kratší koniec nákupu, tenšie písmo pri varení, kostry pri načítaní.
- Appka tyká (3. 11. 2026). Dokument = „bloček“.
- Položka pridaná počas cudzieho nákupu ide cez schválenie nakupujúcim (3. 11. 2026).
- **„Mám doma“ (14. 12. 2026):** „Čo mám doma“ v Nastaveniach je spoločné pre domácnosť – vidí a mení každý člen.
  V recepte sa dá každá surovina (aj tá z Nastavení) odkliknúť/zakliknúť **len raz pre daný recept pred vložením do
  zoznamu**; po pridaní sa recept vráti podľa Nastavení. Suroviny „mám doma“ musia byť v recepte viditeľne vyznačené.
- **Recepty – poradie (16. 11. 2026): najprv slovenské a české, potom zahraničné, nakoniec exotické.** Recepty musia byť
  skutočné a overené metódou „kotva“ (žiadne priemery), s fotkami. Analýza zdrojov (16. 11.): dokument „Zdroje receptov:
  najprv slovenské a české…“ na https://claude.ai/artifact/4RnqjfoFYcEBJ7z44YNiak. Pre SK/CZ: Toprecepty.cz, Apetitonline.cz,
  Vaření.cz, Labužník.cz, recepty.aktuality.sk, Receptár.sk (strojovo nezakazujú; meranie v scratchpade `ana/cover.py`).
  Varecha.sk strojové sťahovanie zakazuje (noai, tdm-reservation) – nepoužívať. Voľný text: staré kuchárky Vansovej
  a Rettigovej, Wikiknihy (CC BY-SA); voľné fotky: Wikimedia Commons.
- **Recept = jeden najlepší skutočný recept, nie spojenie viacerých (16. 11. 2026).** Z 11–20 receptov na jedlo sa vyberie
  najlepší (najviac hodnotení, všetky množstvá, najpodrobnejší postup, redakčný), ktorý prejde kontrolou proti ostatným:
  má suroviny väčšiny (najviac 1 chýba), najviac 1 množstvo mimo bežného rozpätia a postup väčšiny. Suroviny a množstvá
  sa prevezmú presne bez zmien; postup s rovnakými krokmi, časmi a teplotami sa napíše vlastnými slovami, podrobnejšie
  pre začiatočníka. Ak žiadny recept neprejde, jedlo ide do karantény (doplniť zdroje), nič sa nevymýšľa. Overené na
  našich 11 jedlách: vyhovujúci recept existuje pri 10 (nie pri muse, má len 11 zdrojov). Duplikáty stráži zoznam jedál
  (jedno jedlo = jeden záznam, varianty len pri inom postupe/surovinách). Návrh ChatGPT (balík „Recipe Factory“,
  16. 11.) slúži ako kontrolný zoznam: prevziať katalóg v DB, uložený stav receptov, poctivé stavy overenia; nie
  9 tabuliek, fronty a vymýšľanie receptov. Jeho katalóg 250 jedál treba očistiť od duplikátov.
- **Fotky až na konci, keď bude databáza receptov plná (16. 11. 2026).**
- **Návrh riešenia knihy receptov (16. 11. 2026, schvaľuje majiteľ):** https://claude.ai/artifact/BqMuG8JGCLiVFMY7FwwaBo –
  výrobná linka v 9 krokoch (zoznam jedál → zber 11–20 receptov zo 6 webov → kontrola a výber → prevzatie → rady pre
  kuchára s pôvodom → 9 automatických kontrol vrátane nezávislej druhej kontroly textu → schválený recept v DB → fotky
  na konci → ostrá appka). Bez skúšobného varenia a bez ručnej kontroly (majiteľ nemá čas) – o kvalite rozhodujú
  automatické kontroly, neprejdený recept ide do karantény. Recepty sa presúvajú z kódu do DB (3 časti: zoznam jedál,
  zdroje, recepty knihy; stavy naplánovaný → zdroje → vybraný → napísaný → schválený → s fotkami / karanténa). Nástroje:
  recipe-scrapers (MIT) na čítanie webov, slovník slovenských/českých názvov surovín, kontroly = kód appky. Fázy:
  1 databáza a zoznam 250 jedál, 2 linka na 1 recepte, 3 pilot 20 receptov, 4 dávky, 5 fotky, 6 ostrá appka.
  **Spresnenia majiteľa (16. 11. večer, zapracované v dokumente):** postup sa preberá VERNE – každý úkon, poradie, čas,
  teplota a množstvo ako v recepte, nič sa nevymýšľa ani nevynecháva; mení sa len jazyk viet (preklad do slovenčiny,
  delenie dlhých krokov). Recept sa berie z 3 najlepších webov – Apetitonline.cz, Vaření.cz, Toprecepty.cz (merané:
  medián 39 / 53 / 15 hodnotení na recept, 151 / 128 / 118 slov postupu); slovenské špeciality z recepty.aktuality.sk
  a Receptár.sk, zahraničné z GuteKueche.at; Labužník len na porovnanie (medián 1 hodnotenie). Varianty = samostatné
  recepty spojené do rodiny (rezeň, cheesecake, halušky…), najviac 6 na rodinu, každý s vlastným zdrojom a kontrolou.
  Základná porcia = porcia pôvodného receptu; prepočet podľa druhu jedla: voľný (½–2×) pri varení, po kusoch, pri pečení
  len celé násobky; časy sa nenásobia, vajcia na celé kusy. Výživa a alergény počítané zo surovín (USDA, 14 alergénov EÚ),
  označené „vypočítané zo surovín“. Cieľ asi 3 000 receptov (míľniky 20 / 250 / 1 000 / 3 000), prevažne SK/CZ + asi
  300 u nás bežne varených zahraničných; ďalšie krajiny neskôr (recept má kuchyňu a jazyk). Ochutnávač ukazuje recept
  až s fotkami; kategórie sa rozšíria (prílohy, šaláty, pečivo, koláče, torty, sviatočné).
- **Recepty sa kopírujú presne (19. 11. 2026, rozhodnutie majiteľa):** z jedného najlepšieho receptu sa prevezmú suroviny,
  množstvá, údaje aj postup bez zmien – nič sa nespája, nepíše vlastnými slovami ani nedopĺňa. **Spresnené 20. 11.:**
  recept sa uloží presne v jazyku a znení zdroja (český po česky, slovenský po slovensky, aj so značkami, tipmi a výzvami
  autora, aj s chybami zdroja); stĺpec `book_recipes.lang`. Preklad cs→sk a sk→cs bude neskôr samostatná vrstva, originál
  sa neprepisuje. Jednotky sa ukazujú len g, kg, ml, l (dkg, dl, hrnčeky appka prepočíta pri zobrazení – `metric()`).
  Cena na porciu, cena nákupu a kalórie sa ukážu len pri úplných údajoch (každá surovina s množstvom má cenu / výživu),
  inak vôbec – radšej nič ako zlé číslo (pokyn 20. 11.: kačica nemôže stáť 25 centov). Alergény ukazuje recept z knihy vždy
  (hore pri čase), pri surovine mimo databázy potravín „a možno ďalšie“ + v Info „nevieme určiť pri …“ (`fullCost` v `mk.tsx`,
  `recipeAllergens` v `kniha.ts`).
  **Kategórie (20. 11., podľa Vaření, Varecha, Apetit):** dlaždice Polievky, Mäso, Kuracie a hydina, Cestoviny/ryža/pizza,
  Ryby, Bez mäsa a šaláty, **Raňajky** (samostatne) a **Koláče a dezerty**; podkategórie `SUBCATS` v `mk.tsx` (stĺpec
  `book_recipes.subcategory`, na stránke kategórie filtre): sladké = torty, cheesecaky, koláče a rezy, kysnuté pečivo,
  zákusky a drobné pečivo, dezerty a krémy, sladké jedlá; polievky = vývary, krémové, zeleninové, mäsové a kapustové;
  mäso = hovädzie, bravčové, jahňacie a zverina; hydina = kuracie, kačica a hus, morka; cestoviny = zapekané, s omáčkou,
  ryža, pizza; bez mäsa = zeleninové, zo syra a vajec, strukoviny, šaláty; raňajky = sladké, slané, kaše.
  **Koláče bez porcií:** `book_recipes.yield_text` = výťažok zo zdroja („1 cheesecake (forma Ø 20 cm)“); pri `scale = whole`
  appka ukáže „Koľko upiecť: 1× recept“ + „Recept na: …“, kusové pečivo (`piece` + výťažok) po polovici receptu v kusoch
  (laskonky 10/20/30/40 ks). Migrácia `20261120000046_book_recipe_subcategory_yield` (TESTOVACIA DB).
  **Čo sa z receptu NEberie (pokyn 20. 11., spresnenie „presnej kópie“):** berie sa podrobný postup, tipy a rady k vareniu
  a naše upozornenia; vynechajú sa výzvy autora (komentáre, hodnotenie, sledovanie), odkazy na obchody a iné články,
  reklama na výrobky (napr. Tescoma, „kúpite ich tu“), značky obchodu v surovinách (Lidl: Alesto, Belbake, Pilos, Kania,
  Pikok…) a smajlíky. Originál ostáva vo `verification.original`. Text pod receptom už netvrdí „spojené z receptov“.
  **Polotovary s postupom (pokyn 20. 11.):** pri preberaní receptu vždy posúdiť, či bežný človek surovinu vie pripraviť
  (pyré z tekvice, zápražka, domáci fondán, karamel, odpaľované cesto, vývar…). Ak nie, pridať k surovine postup prípravy
  `ingredients[].how` = { title, ingredients?, steps, url, orig } – z odkazu v zdroji („jak připravit“), inak z kvalitného
  receptu s hodnoteniami; text doslovne preložený. Appka: „Ako pripraviť“ pri surovine, „Vopred priprav: …“ nad postupom
  a pri 1. kroku varenia (`PrepBox`, `prepsOf` v `book.tsx`). Kupované polotovary (karamelizované kondenzované mlieko,
  mangové pyré) postup nepotrebujú. Zatiaľ: tekvicové rezy (tekvicové pyré, zo zdroja), hovädzí guláš (zápražka,
  Toprecepty „Jíška do zásoby“ 4,7/18).
  Rady, tipy a upozornenia zdroja (bloky „Nejčastější chyby“, „Tipy“, „Tip:“) patria ku kroku, ktorého
  sa týkajú – políčko Pozor (`steps[].warn`) alebo Tip (`steps[].tip`), doslovne; nie ako samostatné kroky na konci
  (pokyn 20. 11.). Právo a licencie si rieši majiteľ sám pred
  vydaním appky – v návrhoch ich neriešiť. Napĺňanie postupne cez predplatné Claude (20 €), nie cez platené API.
  Návrh ChatGPT „Recipe Platform V3“ (17. 11.: 17 tabuliek catalog_*, etapy F0–F8, AI „obohatenie“) je zamietnutý –
  vychádzal zo starého ZIP-u (recepty ešte v kóde) a prerábal by hotovú knihu v DB.

## Otvorené (návrhy čakajú na rozhodnutie majiteľa)

- **Po pridaní receptu do nákupu → Domov s rozsvietením (28. 11., pokyn majiteľa):** panel Pridať suroviny
  (`AddRecipeSheet`) aj „Pridať chýbajúce“ v Pláne týždňa idú po úspechu na Domov (`navigate("/", { state: { fresh:
  { list, recipe } } })`). Domov ukáže práve vytvorený/doplnený nákup namiesto najbližšieho a naplánovaný recept ako
  prvý; oba riadky dostanú štítok „Nové“ a vstup + pulz (`.hrow.hhl` v `adapt.css`, rovnaké animácie ako nový zoznam
  v Nákupoch), recept o 0,42 s neskôr, po 9 s zhasnú, pri návrate späť sa neopakujú (stav navigácie sa zmaže).
  `usePlanRecipes` načíta počty zoznamov aj keď Domov nie je otvorený (inak nový nákup chvíľu ukazoval „0 položiek“).
  Riadok receptu: „suroviny v nákupe“ bez opakovania názvu, keď sa nákup volá ako recept. Overené na testovacej DB.

- **Naplánované recepty – akcie (28. 11., pokyn majiteľa „neviem vymazať recept, ku ktorému mám nákup“):** ťuk na
  naplánovaný recept (Domov, Recepty → Kniha → nová sekcia **Naplánované** hore, Plán týždňa – dni aj „Bez dňa“ /
  „Z minulých dní“) otvorí panel `features/recipes/PlanActions.tsx`: fotka, názov, deň (minulý oranžovo) a nákup,
  Variť, Otvoriť recept, Otvoriť nákup, Zmeniť deň (`PlanSheet`), Označiť ako uvarené (`cook_recipe`), Odstrániť
  z plánu. Odstránenie ukáže suroviny receptu v jeho nákupe (položky s poznámkou „na <recept>“): nekúpené označené,
  spoločné s iným receptom nie, kúpené len na ukážku; „Nič nemazať / Označiť všetko“. Plán aj vybrané suroviny zmizne
  jednou akciou v DB – nová migrácia `20261128000051_remove_recipe_plan` (`remove_recipe_plan(p_plan_id, p_item_ids)`:
  člen domácnosti, len PENDING, maže len OPEN položky zo zoznamu plánu, vráti zmazané). Hláška má „Vrátiť“ (plán znova
  PENDING + suroviny späť cez add_item). ▶ na Domove ostáva (rovno Variť); Domov ukazuje 2 najbližšie podľa dňa.
  Migrácia je nasadená v testovacej DB, **do ostrej treba pri zlúčení**. Overené na testovacej DB s testovacím účtom
  (recept → nákup 23 surovín → Domov → panel → odstrániť 22 → plán DISMISSED, 1 ostala → Vrátiť → 23 a PENDING →
  Recepty → Naplánované), Teplá tmavá a Sklo svetlé. Ukážka v appke (prototyp) túto novinku zatiaľ nemá.

- **Zoznam z receptu má názov receptu (27. 11., pokyn majiteľa):** v paneli Pridať suroviny (`AddRecipeSheet` v
  `features/recipes/sheets.tsx`) je predvolený názov nového zoznamu názov receptu (predtým „Nákup k receptu“), dá sa
  prepísať; rovnako v ukážke (`prototyp/src/recipes.jsx`, text sprievodcu). Overené v appke s testovacím účtom.

- **Pridávanie do zoznamu – IMPLEMENTOVANÉ v testovacej appke (13. 11. 2026, pokyn „implementuj to do testovacej aplikácie“,
  čaká na skúšku na iPhone):** podľa odporúčaní návrhu (klávesnica pri posúvaní ostáva, potvrdenie v zozname bez hlášok,
  vodorovné bubliny, pridanie hneď). `Composer` v `ListParts.tsx`: okno nad klávesnicou má hlavičku (‹ · názov · „N položiek
  · ~X €“ · Hotovo), v tele zoznam (tie isté `ItemRow` z `ListView` – prop `list`; zasvieti/dorolujú sa len riadky v okne),
  dole rad bublín (`.bb-*` v `pick.css`) a pole. Bubliny sa prepočítajú len pri zmene textu, otvorení okna, načítaní častých
  vecí/zoznamu – po ťuknutí sa nepohnú. Ťuk = `smartAdd(instant, quiet)`; počas cudzieho nákupu sa ťuky na jednu bublinu
  spoja do jednej žiadosti (1,2 s). Mínus len na poslednej ťuknutej bubline (pri 1 ks zmaže s „Vrátiť“). Ťuk do zoznamu
  v okne zavrie klávesnicu (po potiahnutí riadku nie), potiahnutie doku nadol zavrie, `blur` = koniec bez čakania.
  Dátová vrstva: `useAddItem` s `optimistic` ukáže dočasný riadok hneď; `useSmartAdd` číta položky z cache a ťuky počas
  letu pridania pripočíta k dočasnému riadku a dopíše jednou úpravou po ID (žiadne dvojité riadky). `sameProduct` spája
  tvary slova (`itemKey`: banán = banány, rožok = rožky, cukor = cukru; Mlieko ≠ Mlieko polotučné) – platí aj pre hlas.
  Ikony: 10 nových 3D ikon ovocia (mango, kiwi, hrozno, ananás, hruška, melón ×2, čerešne, mandarínky, čučoriedky; Fluent
  MIT) v `prototyp/gen/assets.css` → `do-appky.py`, slová v `EXTRA` v `src/mockup/kit.tsx`. Zmazané: odpočítavanie, „Pridané
  teraz“, názorná ukážka s prstom (+ nepoužívané texty `li.*`).
  Druhý krok (13. 11., pokyn „Implementuj to“ = zvyšok návrhu): neúspešné okamžité pridanie ostane navrchu zoznamu ako
  riadok „Nepodarilo sa pridať · Skúsiť znova“ s krížikom (`FailedAdd` z `useSmartAdd.onFailed`, stav v `ShoppingPage`,
  aj s kusmi naťukanými počas čakania; tlačidlá majú `data-keep`, okno nezatvoria). Ukážka v appke (prototyp
  `lists.jsx` Composer) má rovnaký rad bublín, ťuk = hneď, preklep ako bublina „Zemiaky?“ (sprievodca upravený). Štýly
  bublín sú vo vzorovom prototype (`prototyp/css/base.css`, `g.css`) → `do-appky.py` → `mockup.css`; `pick.css` má len okno.
  Overené: `npm run check`; Playwright s napodobeným serverom (3 ťuky = 1 add + 1 úprava, pomalý server 1,3 s, chyba
  servera → riadok so „Skúsiť znova“, žiadosti, 4 vzhľady pri výške 422 px); na nasadenej testovacej appke so skutočnou
  testovacou DB: nový `testy/pridavanie.cjs` (9 krokov, zoznam „Pridávanie …“ sa na konci archivuje), `testy/nakup.cjs`
  (8 krokov), preklikanie Nákupy + zoznam 4 vzhľady 0 nálezov; testy prototypu `pridavanie.cjs` a `sprievodca.cjs FLOW=all`
  bez chýb. Neoverené: skutočný iPhone (klávesnica, kurzor pri ťuku na bublinu, posúvanie s otvorenou klávesnicou).
  Tretí krok (13. 11., po skúške majiteľa na iPhone – bubliny ostávali „visieť“): **ťukanie s dokončením.** Každý ťuk
  pridá kus hneď, bublina ukazuje počet ťuknutí, „pridané · N ks“ a pásik (1,5 s, `BURST_MS`); keď sa neťuká, bublina
  dostane ✓ a odíde (`OUT_MS` 420 ms) – časté veci nahradí na tom istom mieste ďalšia najčastejšie kupovaná vec, návrhy
  pri písaní sa po dokončení vymenia za časté veci. Text v poli zmizne hneď po prvom ťuknutí (dá sa písať ďalší produkt;
  nový text ťukanie ukončí). Enter = pridá, vyprázdni pole a vráti časté veci. Mínus počas ťukania (aj kým server ešte
  nepotvrdil nový riadok – úprava počká). Počas cudzieho nákupu jedna žiadosť po dokončení. Rovnako v ukážke (prototyp).
  `testy/pridavanie.cjs` má 10 krokov (aj výmenu častej veci a návrat častých vecí), prešiel na testovacej DB.
  Opravy po snímkach majiteľa (13. 11., Sklo tmavé): (1) po zatvorení klávesnice ostala obrazovka na iPhone posunutá
  o výšku klávesnice (pole a bubliny v strede, horná lišta mimo) – iOS nevráti posun vizuálnej plochy; `Composer` si pri
  ťuknutí do poľa zapamätá polohu stránky a po zavretí okna ju vráti (`window.scrollTo`, opakovane do 1 s, kým
  `visualViewport.offsetTop` > 0). Na iPhone neoverené. (2) Riadok zoznamu mal `max-height: 120px` + `overflow: hidden`
  (kvôli animácii zmazania) – dlhý štítok výrobku sa zalomil a štítok obchodu sa schoval pod ďalší riadok. Teraz 260 px
  a štítky v riadku (`.sub .mk`) sú na jeden riadok so skrátením „…“ (`prototyp/css/base.css` → `mockup.css`).
  Návrh: https://claude.ai/artifact/SAVJcwhe4dE5NGpn4rtexX
  (zdroj `prototyp/pridavanie-navrh.html`: dokument + preklikateľný mockup s nakreslenou klávesnicou, ukážkou a prepínačmi
  variantov; obrázky a štýly ako pri návrhu Výdavkov – `mk/mockup.css`, `mk/em/*` sa priložia pri publikovaní). Podnet:
  snímka okna pridávania (okno a „Pridané teraz“ zakrývajú zoznam). Návrh: žiadne samostatné okno – pri písaní ostáva
  zoznam, hlavička na jeden riadok (názov, počet · suma, Hotovo), karta Odhad sa zbalí; nad klávesnicou vodorovný rad
  bublín + pole (ten istý prvok aj bez klávesnice); ťuk na bublinu pridá hneď (bez odpočítavania 1,8 s), číslo v bubline =
  počet v zozname, mínus uberie; po ťuknutí sa pole vyprázdni, ale rad bublín sa nepohne, kým sa nepíše ďalej; klávesnica
  pri posúvaní zoznamu ostáva, zavrie ju Hotovo, ✓ nad klávesnicou, ťuk do zoznamu, potiahnutie doku nadol alebo skrytie
  telefónom (nič nečaká); potvrdenie priamo v zozname (nová položka navrchu, ikona priletí, riadok sa rozsvieti), bez hlášok.
  „banan“ → jedna bublina Banány (iný tvar toho istého slova); Banán/Banány, rožok/rožky sa spoja do jedného riadku.
  Opravy: ikona najprv podľa názvu (Mango mal fľašu pre bábätká, Kiwi košík; doplniť ikony ovocia), chyba pridania ostane
  v riadku so „Skúsiť znova“, zápisy pri rýchlom ťukaní spojiť. Mení rozhodnutie z 2. 11. „návrhy ako zoznam riadkov“.
  Databáza bez zmeny, v appke zatiaľ nič. Po „OK“: najprv `prototyp/src/lists.jsx`, potom `Composer` v `ListParts.tsx`.

- **Výdavky 2.0 – IMPLEMENTOVANÉ v testovacej appke (13. 11. 2026, čaká na „OK“ majiteľa):** pokyn „implementuj to celé
  aj s mockupom“. Rozhodnutia prijaté podľa odporúčaní návrhu (majiteľ môže zmeniť): kalendárne týždne po–ne, ceny
  vždy za posledné 3 mesiace k dnešku, v zozname ostáva napísaný názov položky a konkrétny výrobok je štítok pod ním.
  *Model cien (DB, migrácie 038–041):* fakt = riadok bločku (`_price_facts`); zálohy nie sú tovar (kategória záloha
  alebo 0,15 €/ks pri alkohole a nápojoch); množstvo = balenia × veľkosť balenia, vážené podľa bločku, „6x“ sa nenásobí
  dvakrát; jeden kľúč obchodu (`_store_key` + spúšťač `receipts_store_key_norm`, Lidl = LIDL); jednotka porovnania
  podľa druhu (`_kind_basis`); porovnávajú sa len potraviny, drogéria a pod. (`_comparable` – oblečenie, služby, palivo…
  nie). „Priemerne platíš“ = peniaze ÷ množstvo za 90 dní; „Cena teraz“ = posledný nákup výrobku v obchode bez akcie
  (akcia = zľava ≥ 15 %), čerstvá do 45 dní; úspora len z čerstvých cien bez akcie. Funkcie pre appku:
  `analytics_price_kind`, `analytics_price_product`, `analytics_price_store`, `analytics_daily`, `analytics_missing_sizes`,
  `set_product_size`; `item_catalog` vracia pri nákupoch aj výrobok, balenie a akciu.
  *Odhad v zozname (`itemCatalog.ts`):* najčastejší výrobok položky v obchode zoznamu za 120 dní a jeho posledná cena
  bez akcie; rozpätie = najlacnejší/najdrahší výrobok; vážené podľa hmotnosti s veľkosťou balenia. V detaile položky
  „podľa výrobku …“, „zatiaľ tu nekúpené“.
  *Obrazovky:* Výdavky (súhrn s ‹ obdobie › aj potiahnutím, porovnanie k rovnakému dňu, bez porovnania pred prvým
  bločkom, časová os, Priebeh/Dni v týždni, prstenec kategórií / obchody, Oplatí sa vedieť, bločky), Druh (karty cien,
  úspora, výrobky bez veľkosti, graf, obchody a ceny, značky a balenia, posledné nákupy), Výrobok (Cena teraz,
  Priemerne platíš, Najnižšia cena, graf, obchody, porovnanie, pridať do zoznamu), Obchod (Produkty – „najlacnejší pri
  X z Y produktov, ktoré kupuješ aj inde“, Kategórie, Bločky), Kategória, nová obrazovka Doplniť veľkosť balenia
  (`/analytics/sizes`). Štýly `src/styles/analytics-v2.css` (triedy `an-*`), texty `mn.*` v sk aj en.
  *Overené:* `supabase/tests/price_model_test.sql` v testovacej DB ok=16 fails=0; `npm run check` (196 testov);
  preklikanie 4 vzhľady × 12 obrazoviek na testovacom builde s testovacím účtom – 0 nálezov, fotky prezreté.
  Na reálnych dátach: pivo priemerne 2,35 €/l, najlacnejšie Tesco 2,10 €/l; 7 pív z Lidla bez veľkosti → fronta veľkostí.
  Neoverené: skutočný iPhone. Do ostrej DB nič (migrácie v zozname „Pred zlúčením“).
  **Mockup verzia 4 (13. 11., na otázku „vylepšil by si ešte niečo?“):** v tom istom artefakte, kapitola 7. Návrhy:
  1) bez opakovaných čísel (výrobok kúpený raz = karta „Kúpené raz“; stále rovnaká cena = len Cena teraz; druh z jedného
  obchodu bez druhej karty), 2) chýbajúce bločky zbalené do jedného riadku, 3) v zozname „V obchode X by to vyšlo asi o … €
  lacnejšie“ (len položky s cenou do 6 týždňov v oboch obchodoch, bez akcií; ťuk prepočíta zoznam; v mockupe karta Nákupy),
  4) veľkosť balenia prevzatá z bločku iného obchodu pri rovnakom výrobku, 5) zdraženie v „Oplatí sa vedieť“ (už v mockupe),
  6) textový popis grafov pre VoiceOver. Čaká na výber majiteľa; v appke nič z verzie 4 nie je.

- **Výdavky 2.0 – návrh prestavby karty (11. 11. 2026):** https://claude.ai/artifact/TRAxKhERGN3ZcRiLSiMDQw
  (zdroj `prototyp/vydavky-navrh.html`: dokument + preklikateľný mockup s vymyslenými dátami). Zistenia z testovacej DB:
  „o 1775 % viac ako august“ (v auguste 1 bloček), „Obchod 681 € · Woolworth“ (v testovacej DB 0 zo 67 bločkov má
  `store_key` – všetko sa zlialo do `_none`; ostrá DB 96/97), „3 kg“ pri 3 baleniach po 120 g (KindPage/ProductPage
  píšu k počtu balení jednotku porovnania, pri litroch „ks“), pivo 0,03 €/ks („PLZ 6x“ = zálohy priradené k pivu
  + dvojité násobenie balenia 6 × 6), 315 z 523 položiek bez veľkosti balenia (107 potraviny) → druh mieša €/ks a €/kg,
  dva rôzne „priemery“, Lidl/LIDL nezjednotené, zálohy nikde, obdobie 4× na obrazovke, detail druhu má vlastné obdobie.
  Návrh: jedno obdobie, súhrn s tempom a rozpočtom, pohľady Kategórie / Obchody / Produkty, druh s bežnou cenou
  (medián 3 mesiacov) a poradím obchodov, obchod s „tu vs. inde“, hľadanie, porovnanie obchodov, fronta „Na doplnenie“;
  jednotka porovnania uložená pri druhu (`product_kinds`). 5 krokov, 5 otázok na rozhodnutie. Nič nie je implementované.
  **Verzia 2 (11. 11., po pripomienke majiteľa „neprehľadné, zbytočnosti, vzhľad dospelejší“):** mockup prekreslený –
  hlavička avatar · lupa · fotoaparát, pod ňou Týždeň/Mesiac/Rok, súhrn (‹ obdobie ›, suma, jedna veta porovnania),
  pásik „Chýba bloček“, jedna karta s grafom (priebeh mesiaca + rozpočet + odhad), Kam išli peniaze (6 najväčších),
  Oplatí sa vedieť (max 3), Bločky. Detaily bez vlastného prepínača obdobia. Čiarové ikony kategórií namiesto emoji,
  produkty len text + cena, karty s tenkou linkou bez tieňov, jeden systém tlačidiel / štítkov / upozornení
  (kapitola 5 „Vzhľad a prvky“ v dokumente). Majiteľ odmietol: čiarové ikony nie sú z appky.
  **Verzia 3 (12. 11., pokyn majiteľa: náhľad musí vyzerať ako testovacia appka, farebné ikony, krajšie grafy, lepšie
  listovanie obdobím, logika kategória → produkt → konkrétny výrobok, použiteľné ceny, animácie):** náhľad sa vykresľuje
  priamo štýlmi appky (`src/mockup/mockup.css` pod `.bhm`, téma Fotky a sklo tmavá/svetlá) a jej 3D ikonami a fotkou
  pozadia (`public/mk/em`, `public/mk/pic/trh_p.webp`) – pri publikovaní sa prikladajú ako súbory `mk/…`; nové prvky
  majú triedy `an-*` v `prototyp/vydavky-navrh.html`. Pozor: triedy `.ok`, `.top`, `.wrap`, `.scr`, `.cam` appka už
  používa (kolízie). Nové: časová os (stĺpec = mesiac/týždeň, ťuk vyberie, čiarkovaný odhad a rozpočet; v Roku ťuk otvorí
  mesiac), Priebeh mesiaca s čítaním dňa ťahom prsta, prstenec kategórií, karty cien, cesta v hlavičke detailu
  (Výdavky › kategória › produkt), prechody `in-push`/`in-pop` z appky. Model cien: „Priemerne platíš“ = peniaze ÷
  množstvo za 3 mesiace; „Cena teraz“ = posledný nákup výrobku v obchode bez akcie; obchod pri produkte = jeho
  najlacnejší výrobok podľa ceny za jednotku; „Ušetríš“ = (priemer − najlacnejšie teraz) × mesačné množstvo.
  **Revízia verzie 3 (12. 11.):** automatická kontrola všetkých obrazoviek × obdobia × tmavý/svetlý × 393/360 px
  (pretekanie, orezané texty, písmo < 12,5 px, ťukacie plochy < 40 px, NaN, chyby JS) – opravené: pád pri výrobku bez
  nákupu, pretekanie „Dni v týždni“ na 360 px, písmo 11–11,5 px v grafoch, cesta v hlavičke s plochou 28 px.
  Logika: ceny produktov sú vždy k dnešku (obdobie mení len sumy), trend porovnáva rovnaký výrobok v rovnakom obchode,
  úspora len z ceny do 6 týždňov a nie z akcie, obchod s cenou len z akcie nie je „najlacnejší“, v grafe druhu je za
  obchod čiara jeho najlacnejšieho výrobku, odhad na časovej osi má vlastné číslo. Pri implementácii: grafy sú čisté SVG
  bez knižnice; ťah po grafe a výseky prstenca potrebujú textovú alternatívu pre čítačky; id v SVG musia byť jedinečné.
  (Implementované 13. 11. – pozri položku vyššie.)

- **Revízia pred ostrým spustením (3. 11. 2026):** https://claude.ai/artifact/X8aprnTLiiWL5bgiDQwNAT – preklikané
  4 vzhľady × 19 obrazoviek (0 chýb JS/servera), kód, DB, AI. Blokery P0: zmazanie účtu len predstiera (dialóg + hláška
  „zatiaľ nevie“), chýbajú zásady súkromia/podmienky, offline v obchode (žiadny service worker), push upozornenia,
  zálohy (Supabase Pro), ceny Gemini 3.8/3.6 Flash sa 1. 1. 2027 zdvojnásobia (`_shared/gemini.ts` to nevie →
  `ai_usage` bude klamať). P1: limity AI príliš voľné (hlas 1500/deň, recepty 200/deň, bločky bez limitu), vypnutá
  ochrana uniknutých hesiel, bez sledovania chýb. Dizajn: 3 vizuálne jazyky (Teplá, Sklo, staré obrazovky), karta vs.
  pozadie 1,09:1, biely text na hornej časti oranžového tlačidla 3,8:1 (tichý text je v poriadku – `polish.css` ho
  prepisuje); návrh jednej témy „Harmónia“. Hlas 2.0 (A vzhľad, B Silero VAD, C Gemini Live), matica push,
  tykanie/vykanie zmiešané. Kapitola 11 = 7 rozhodnutí, kapitola 12 = kontrolný prompt na ďalšie revízie.
  **Rozhodnutie majiteľa 3. 11.: obe témy (Teplá kuchyňa, Fotky a sklo) ostávajú, len sa vylepšia; postupne sa opraví
  všetko ostatné z revízie.** Pokyn majiteľa 3. 11.: dizajn a farby sa robia priamo v testovacej verzii
  (vetva `design/v2-mobile-redesign`) na aktuálnych témach – nie v samostatnej vetve.
  - **Etapa 1 – HOTOVÁ 3. 11. (čaká na „OK“):** farby oboch tém v `prototyp/css/polish.css` (blok „Revízia 3. 11.“) →
    `do-appky.py`; staré obrazovky v `styles.css`. Teplá: pozadie #F2ECE2, biele karty s okrajom, akcia #2F6B4F (namiesto
    takmer čiernej #26392D), šalviový nádych hore (`--tint`, v appke na body + systémová lišta). Sklo: tlačidlo
    #C25226 → #A8441F (biely text 4,6–6:1), hustejší závoj, Ochutnávač vo farbách témy. Opakované akcie tónové (košík na
    karte zoznamu, Odfotiť, ▶ Variť, Rýchlo); 2+ chýbajúce bločky = jeden riadok na Domove. Výdavky: „o 83 % menej ako
    1. – 3. 10.“ (DB už porovnávala rovnaké dni, text nie). Rovnaké rozpätie ceny sa nepíše. Kontrolný riadok hlasu len
    s `?diag=1` (vypne `?diag=0`). Texty: „Zabudnuté heslo?“, bez mužského rodu, „vlastník“ jednotne.
  - **Etapa 2 – HOTOVÁ 3. 11. (čaká na „OK“):** migrácia `20261103000035_account_deletion_ai_limits` (v testovacej DB):
    `prepare_account_deletion` + edge funkcia `delete-account` v1 (testovacia DB; zmaže súkromné zoznamy, odíde zo
    všetkých domácností, posledný člen ju zruší aj s fotkami bločkov, potom auth.users). Overené so súhlasom majiteľa
    na skúšobnom účte `zmazanie-test@basket-harmony.invalid` (už neexistuje; heslo ostalo vo vault `delete_test_password`):
    vlastná domácnosť zmizla, v testovacej domácnosti ostala položka bez autora, vlastník bez zmeny, bez tokenu 401,
    bez potvrdenia 400. Viac → Zmazať účet volá funkciu naozaj. Limity AI: hlas 120/h a 400/deň, recepty 20/h a 60/deň,
    mesačný strop 5 $ na domácnosť (`_ai_month_cap`), bločky najviac 40 za 24 h (`RECEIPT_LIMIT`) – overené blokom
    s vrátením (fails=0), testy doplnené do `core_test.sql` (celý súbor stále nebežal – obsahuje `delete`).
    `/privacy` a `/terms` (sk/en, `src/i18n/*/legal.ts`), odkaz pri registrácii a Viac → Súkromie a podmienky.
    `_shared/gemini.ts`: ceny podľa dátumu (3.6/3.8 Flash od 1. 1. 2027 dvojnásobok).
    **Pred zverejnením / do 31. 12. 2026:** nasadiť všetky AI funkcie znova (testovacia aj ostrá DB) – inak `ai_usage`
    od januára ukáže polovičné náklady; doplniť prevádzkovateľa (`legal.operator`); overiť platený plán Gemini API;
    Supabase Pro (zálohy + ochrana uniknutých hesiel: Authentication → Sign In / Providers → Email → Prevent use of
    leaked passwords – je len v Pro). Funkciu `delete-account` nasadiť aj do ostrej.
  - **Etapa 3 – HOTOVÁ 3. 11. (čaká na „OK“):** prihlásenie, nové heslo, prvé spustenie, pozvánka a zásady majú spoločný
    obal `src/features/auth/shell.tsx` (AuthShell, AuthLogo, Field, Note; CSS v `adapt.css` `.auth-pg`) s triedami mockupu,
    v Skle aj fotka v pozadí; Google s logom. Domácnosť, Upozornenia a Moje obchody vo vzhľade tém (MkHeader, .lst/.row,
    Toggle, StoreTile). Podstránka `/more/tiles` zrušená (nič na ňu neviedlo). Avatary všade `memberColor(id)` (aj MeBtn,
    PersonAvatar). Výpis z banky a párovanie bločku doladené v Etape 6.
  - **Etapa 4 – Hlas 2.0, časť A HOTOVÁ 3. 11. (čaká na „OK“):** mikrofón je tlačidlo s ikonou (pauza = sivé s ikonou
    pauzy), prstenec dýcha podľa hlasitosti (`useRecorder.level` → `--lvl` cez requestAnimationFrame, pri obmedzení
    pohybu vypnuté), stav s bodkou (Počúvam / Počujem / Rozumiem vete / Pozastavené / Upravujem), veta pod tlačidlami
    (`vx.cap*`), „Hotovo · N“, príklady len text (`.vx-exl`; v prototype ostali tlačidlá – ukážka nemá mikrofón).
    Oprava: písaný text v hlase už neposiela AI zoznam „často kupujete“ (pokyn „podobne znejúce = ten produkt“ patrí
    k nahrávke) – AI inak menila „chlieb“ na „Rožky“/„Toastový chlieb“. Neurobené: B (Silero VAD – ~2 MB model +
    onnxruntime ~10 MB, treba overiť na iPhone) a C (Gemini Live, živý prepis) – navrhnuté ako pokus s majiteľom.
  - **Hlas 2.0 – živý prepis (Gemini Live) HOTOVÝ 3. 11. (čaká na skúšku na iPhone):** model `gemini-3.5-transcribe-live`
    (sk-SK, ~0,9 c/min reči: zvuk 0,5 + text 0,4; cenník overený 3. 11.). Edge funkcia `voice-live-token` v3 (testovacia DB,
    `verify_jwt`): ai_allow `voice-live` (30/h, 120/deň, mesačný strop), slovník domácnosti (často kupované + značky,
    max 100 → `customVocabulary`), jednorazový token cez `POST v1beta/auth_tokens` s `bidiGenerateContentSetup` (pole
    `liveConnectConstraints` REST nepozná), 1 min na pripojenie, 6 min relácia; do `ai_usage` odhad 1 min na token.
    Appka: `features/voice/live.ts` (WebSocket `…v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=`,
    16 kHz PCM po 100 ms, priebežné zosilnenie), `useRecorder(onSegment, sink)` posiela len reč (aj začiatok vety, keď sa
    spojenie otvorí uprostred), na konci vety `audioStreamEnd` → hotová veta ~0,25 s → rovnaký rozbor ako písaný text.
    Miestny rozbor sa ukáže hneď len keď každú položku pozná katalóg; inak „Spracúvam vetu…“ do odpovede AI (žiadne
    „Mletého“/„Mäsa“). Pri chybe spojenia pôvodné posielanie viet (parse-voice audio), pri výpadku uprostred vety sa
    čakajúce vety pošlú ako WAV. Overené zo sandboxu (USA): token ~1 s, prvý text ~1 s od začiatku reči, „Dve mlieka,
    chlieb, pol kila mletého mäsa a jeden Radegast“ presne; v prehliadači s nahrávkou ako mikrofónom správne položky.
    Neoverené: skutočný iPhone (zvuk bez pípania, appka z plochy). Migrácia `20261103000036_voice_live` (testovacia DB).
    Pred zlúčením: nasadiť `voice-live-token` aj do ostrej (kľúč Gemini musí byť platený – inak Google údaje použije).
  - **Etapa 5 – HOTOVÁ 3. 11. (čaká na „OK“ a skúšku na iPhone):**
    *Offline:* `public/sw.js` (obal stránky z pamäte hneď – rýchly štart; od 1. 12. novú verziu hľadá
    sama stránka v `index.html` pri štarte a návrate z pozadia, prepíše obal v pamäti a obnoví sa, záloha bez SW; čas verzie
    v Nastaveniach pri Návode, `/assets` a obrázky z pamäte, Supabase nikdy),
    `lib/offlineCache.ts` (zoznamy, položky, nákupy, členovia, katalóg v localStorage `bh.cache.v1`, mapy ako `__map`,
    max. 7 dní, pri odhlásení zmazané), mutácie sa pri chybe spojenia opakujú (8×, odstup), `add_item` má rovnaké
    `client_op_id` aj pri opakovaní, bez signálu sa nová položka ukáže hneď (`tmp-…`). Overené lokálne v prehliadači
    s vypnutou sieťou (zoznam sa ukázal, pridanie sa po pripojení uložilo raz). Service worker sa registruje len v builde.
    *Push:* migrácia `20261103000037_push` (testovacia DB): `push_subscriptions` (bez mazania – vypnutý = `disabled_at`),
    `save_push_subscription` / `remove_push_subscription` / `set_push_prefs`, `push_vapid()` (len service_role), spúšťače
    → `_push()` → pg_net → edge funkcia `push-send` v1 (`verify_jwt` false, overuje `x-worker-secret`): nakupuje (ostatní,
    pri súkromnom zozname len autor), koniec nákupu, žiadosť (nakupujúcemu), odpoveď (žiadateľovi), nemali (kto pridal),
    bloček prečítaný / na kontrolu (kto nahral); nikdy nie autorovi akcie, prefs podľa Viac → Upozornenia (na účte),
    noc 22–7 (Bratislava) len žiadosti a odpovede, 404/410 → vypnúť odber. `_shared/webpush.ts`: VAPID + aes128gcm cez
    WebCrypto, overené knižnicou http_ece. Kľúče VAPID: verejný v `.env.*` (`VITE_VAPID_PUBLIC_KEY`), súkromný v trezore
    testovacej DB (`vapid_public`, `vapid_private_jwk`) – pri zlúčení skopírovať rovnaký pár do trezoru ostrej DB.
    Overené: udalosť v DB → push-send → skúšobný odber (httpbin) „sent 1“, 410 → odber vypnutý. Neoverené: skutočné
    zobrazenie v telefóne (prehliadač v sandboxe si odber u Google nevytvorí). Pridávanie počas nákupu ostáva so
    schvaľovaním (rozhodnutie majiteľa 3. 11.).
  - **Etapa 6 – HOTOVÁ 3. 11. (čaká na „OK“):** všetky slovenské texty tykajú (rozhodnutie majiteľa), „doklad“ → „bloček“
    vo všetkých tvaroch, vety o domácnosti bez rodu a množného čísla („Za október sa minulo…“, „Minuté“), ženský/mužský
    rod odstránený („Zabudnuté heslo?“, „Nájdený 1 pohyb“), aj v upozorneniach („Kúpené: 5 · Lucia“, push-send v2).
    Staré obrazovky (hlavička, karty, sekcie, riadky) dostali vzhľad tém v `adapt.css`; výpis z banky má hlavičku
    `MkHeader`. Nákupy v skupinách Dnes (aj práve nakupovaný) / Tento týždeň / Z minulých dní (najnovšie hore) /
    Neskôr a bez dňa, hlavičky len keď je skupín viac; prázdne zoznamy zbalené pod „N prázdnych zoznamov“.
    Návrhy pri písaní: jedlo pred drogériou s rovnakým slovom a iná kategória ako najlepšia zhoda nižšie („mlie“ →
    Mlieko, Trvanlivé mlieko, až potom Telové mlieko); oprava preklepu volí všeobecnejší názov („mleko“ → Mlieko).
    Párovanie bločku a výpis z banky vo vzhľade tém; spodné tlačidlá nad lištou majú plné (v Skle rozmazané) pozadie
    až pod lištu – obsah pod nimi už nepresvitá. Preklikanie 4 vzhľady × 31 obrazoviek (pribudlo párovanie), 0 nálezov. Ukážka (prototyp) má stále vykanie a skutočné dáta – Etapa 7.
  - **Etapa 7 – časť 1 HOTOVÁ 3. 11. (čaká na „OK“):**
    *Rýchlosť* (meranie `Playwright`, procesor 6× pomalší, sieť 4G 150 ms): prihlásenie ~2,0 s, prvé otvorenie Domova
    ~3,0 s (zo sandboxu v USA; každá požiadavka do DB tu má +200 ms, zo Slovenska odhad ~2–2,5 s), ďalšie otvorenie
    ~1,0–1,4 s (offline kópia). Zmeny: anglický slovník sa stiahne len pri angličtine (`loadLocale`, hlavný balík
    781 → 665 kB, zbalený 252 → 216 kB), Domov v hlavnom balíku, ostatné obrazovky sa sťahujú až po prvých údajoch
    a po troch (predtým ~40 súborov naraz brzdilo načítanie domácnosti). CSS (322 kB, z toho `mockup.css` 219 kB)
    ostalo – orezanie by bolo riskantné pre obe témy.
    *Ukážka:* vymyslené bločky domácnosti Kováčovci (`prototyp/src/realdata.js`, 65 bločkov 17. 8. – 21. 10., Lidl,
    Kaufland, Tesco, Billa, dm, Dr.Max, Pepco, Slovnaft, Alza, vymyslená Pizzeria Basilico; značky piva pre
    „plzeň“/„Radegast“), zmazané nepoužívané súhrny skutočných výdavkov v `data.js` (boli v nich aj poisťovňa
    a meno súkromného predajcu), priezvisko „Blahovci“ → „Kováčovci“ (mená Marek a Lucia ostali). Všetky texty
    ukážky tykajú, bez rodu pri kupujúcom („Čo sa kúpilo“, „Minuté“). V appke berie obrázky zo súborov `/mk/`
    (`web.py`): 4,7 MB → 0,7 MB. Testy prototypu: pridávanie, celá ukážka, nápovedy bez chýb; rozloženie 237 nálezov
    (predtým 261, rovnaký druh – lepiaca hlavička nad posunutým obsahom, zámerne prekryté avatary).
    *Testy tokov:* `testy/nakup.cjs` prešiel na nasadenej appke. Našiel chybu: karta kúpeného zoznamu („Nakúpené dnes“,
    Pridať bloček) sa rozpadala – prerobená na riadky vo vzhľade tém; preklikanie má novú obrazovku `zoznam-kupeny`.
    Dlhý názov zoznamu v riadku „Chýbajú bločky“ na Domove pretekal cez „Odfotiť“ – úseky podnadpisu sa skracujú (…).
    Otvorené: ukážka v angličtine (prototyp má texty natvrdo po slovensky – preklad je väčšia práca, alebo ju
    v angličtine skryť), žiadosť počas nákupu a bloček ako test toku (žiadosť potrebuje druhý testovací účet),
    skúška na skutočnom staršom iPhone, kniha receptov v5 (4 rozhodnutia v kap. 12).
  - **Recepty – rozhodnutie majiteľa 3. 11.:** robia sa ako samostatná úloha v novom čete. Požiadavky: bez jedinej chyby,
    suroviny overené vo viacerých nezávislých zdrojoch (nič vymyslené, nič navyše, nič nechýba), presné množstvá na počet
    porcií, skutočné výživové hodnoty, podrobný postup aj pre začiatočníkov (na čo si dať pozor, čo nerobiť), aspoň
    3 fotorealistické fotky na recept v jednom jednotnom štýle pre celú knihu (Ochutnávač ako TikTok má lákať).
    **Plán v3 HOTOVÝ 3. 11. (vetva `claude/relaxed-cori-ubcp6x`, čaká na „OK“ na pokus s 20 receptmi):**
    https://claude.ai/artifact/8nRqJTgePNe4wGs8wtZ44H (kópia `prototyp/recepty-vyroba-navrh.html`). Majiteľ v1 aj v2 zamietol
    (komplikované, drahé, neprehľadné). Chce: každý recept = **spojenie 3–5 skutočných receptov** z najlepších webov (nič
    vymyslené), podrobný postup, reálne množstvá, 3 fotky v jednom štýle, tisíce receptov – najprv SK/CZ, potom aj
    exotické kuchyne; čo najlacnejšie cez predplatné Claude Max (100 €).
    Plán v3: 6 500 receptov v 3 vlnách – Vlna 1 SK/CZ 2 500 (21 kategórií z plánu v5, ciele v pláne), Vlna 2 Európa 2 000,
    Vlna 3 Svet 2 000 + „Navrhni recept“ priebežne. Pravidlá spájania: 3–5 zdrojov z rôznych webov (kópie = 1 zdroj, napr.
    SITA.sk = preklad toprecepty.cz 1495), surovina len ak ju má > polovica zdrojov (2/5 = tip, 1/5 von), množstvo = medián
    zaokrúhlený na mieru a bežné balenie, každý krok a rada má zdroj (písmeno), text vlastnými slovami. Ukážka: segedín
    z A toprecepty.cz 1495, B apetitonline.cz tradiční, C kucharkaprodceru.cz, D cooklikeczechs.com, E thepeasantsdaughter.net.
    Fotky: 3 × 1K dávkovo (Nano Banana 2.1 alebo 3.1 Flash-Lite Image, 0,0168 $/ks) + 10 % = ~0,055 $/recept
    (2 500 ≈ 140 $, 6 500 ≈ 360 $); drahší 3.1 Flash Image ~0,20 $/recept ako záloha. Pokus: 20 receptov × 3 fotky
    × 3 modely naslepo, ~8 $, bez zmeny DB a appky.
    Preverenie 45 webov (3. 11., skript na robots.txt + sitemap): pravidlo „web, ktorý zakazuje akýkoľvek AI robot
    v robots.txt, nepoužijeme“. Povolené A (redakčné): apetitonline.cz (~13 tis.), kucharkaprodceru.cz (~190, bez JSON-LD –
    čítať text), kuchynalidla.sk (~3 tis.), tesco.sk (~900), kingarthurbaking.com, justonecookbook.com, hot-thai-kitchen.com.
    B (komunitné): toprecepty.cz (~86 tis., JSON-LD), vareni.cz (~50 tis.), labuznik.cz (~73 tis., aj články/diskusie),
    fitrecepty.sk, coop.sk, ichkoche.at (~131 tis.), gutekueche.at (~54 tis.), nosalty.hu (~80 tis.), marmiton.org (~31 tis.).
    Vyradené (AI zákaz): zena.sme.sk, prozeny.cz, receptyonline.cz, rohlik.cz (CCBot), chefkoch.de, essen-und-trinken.de,
    lecker.de, giallozafferano.it, allrecipes, bbcgoodfood (GPTBot, CCBot), bonappetit, epicurious, seriouseats,
    recipetineats, thewoksoflife, maangchi, simplyrecipes, mexicoinmykitchen; Varecha podľa podmienok. recepty.sk
    a dobruchut.aktuality.sk nemajú sitemap. Chýba redakčný taliansky a ázijský zdroj – doplniť.
    Technika (pre pokus): zoznam receptov zo sitemap → schema.org Recipe (JSON-LD: recipeIngredient, recipeYield,
    recipeInstructions) → gramy na porciu → spojenie (Claude) → kontrola → fotky; DuckDuckGo z kontajnera nejde (202),
    USDA API ide (DEMO_KEY s limitom). Úložisko receptov a fotiek sa rozhodne po pokuse (návrh: DB `book_recipes`,
    fotky Cloudflare R2).
    **Plán v4 (3. 11., rovnaký odkaz):** majiteľ chce overovať aj podľa Varechy, Chefkochu, Allrecipes atď. a chce
    realistické fotky, pri ktorých sú všetky 3 fotky receptu to isté jedlo. Varecha má AI Content Policy (od 25. 5. 2026,
    varecha.pravda.sk/info/ai-content-policy/): bez licencie zakazuje „validáciu, evaluáciu“ a „vytvorenie konkurenčného
    … aplikácie alebo databázy“, výhrada TDM podľa čl. 4 ods. 3 smernice 2019/790, meta `noai` a `tdm-reservation: 1`;
    robots.txt blokuje ClaudeBot (povoľuje Claude-SearchBot len na odpovede s odkazom); licenciu ponúka (varecha@ourmedia.sk,
    info@varecha.sk). Rozhodnutie: weby, ktoré blokujú Claude alebo AI použitie zakazujú, program nečíta (skupina C).
    Majiteľ ich porovná ručne cez odkazy „Porovnaj na…“ v galérii várky a môže požiadať Varechu o licenciu (e-mail pripravený
    v čete). Späť povolené (blokujú len GPTBot/CCBot, nie Claude): BBC Good Food, rohlik.cz, lecker.de, mexicoinmykitchen.com,
    pred použitím prečítať podmienky. Na povolených weboch (vzorka 22) nie sú hlavičky `tdm-reservation` ani `noai`.
    Fotky: jedno fotenie = hlavná fotka, potom 2 zábery s hlavnou ako predlohou (rovnaký tanier a jedlo), kontrola Claudom
    (navzájom, voči receptu, voči fotkám skutočného jedla zo zdrojov – len porovnanie). Ukážka segedínu: Nano Banana 2.1
    (`gemini-nano-banana-2.1`), 1K, 928×1152, ~13 s na fotku, 6 fotiek ~0,20 $; prvá hlavná mala bledú omáčku → prerobená.
    Dostupné obrázkové modely na kľúči testovacieho projektu: gemini-nano-banana-2.1, gemini-3.1-flash-lite-image,
    gemini-3.1-flash-image, gemini-3-pro-image (+ preview). Funkcia `proto-images` bola na ukážku dočasne nasadená
    (v3, token len v scratchpade) a hneď znova vypnutá (v4, 410, verify_jwt).
    **5 receptov z knihy v testovacej appke – HOTOVÉ 3. 11. (na pokyn majiteľa „sprav 5 receptov a vlož ich do testovacej
    appky“, bez licencií a bez ďalších návrhov):** segedín, kurací paprikáš s haluškami, kulajda s vajcom, medovník
    s karamelovým krémom, lasagne bolognese. Každý spojený zo 4–5 skutočných receptov z rôznych povolených webov
    (paprikáš 5 + halušky 4), suroviny s písmenami zdrojov (`src`), kroky so zdrojmi, text vlastnými slovami.
    Súbory: `src/features/recipes/kniha.ts` (recepty, zdroje, `recipeAllergens`, `bookPics`), `book.tsx` (galéria,
    suroviny v skupinách, kroky s ohňom a „Hotové je, keď / Pozor / Tip“, alergény, náradie, skladovanie, zdroje –
    z mockupu book.jsx), `kniha.css` (triedy `pic-kb_<id>_<n>`), fotky `public/kniha/<id>-<1|2|3>.webp` (1080×1341)
    + `-1s.webp` (480 px na karty), `kniha.test.ts` = kontrolný program v `npm run check` (3–5 zdrojov z rôznych webov,
    surovina vo viac ako polovici zdrojov, kroky so zdrojom, suroviny ↔ postup podľa tvarov slov `SAID`, hydina 74 °C,
    mäkký žĺtok s upozornením, časovače, alergény a výživa zo všetkých surovín, fotky existujú). `foods.ts`: hodnoty
    USDA SR Legacy (kód fdc v komentári), `al` (14 alergénov EÚ), `check` (skontroluj obal), `edible` (kurča 0,68),
    `free` (voda sa nekupuje); nové potraviny kurca, mast, vyvar, voda, smotana_sladka, tuk, med, kondenz, soda, orechy,
    lasagne, zeler_stopkovy, muskat. `catalog.ts`: CATALOG = BOOK + staršie (staré segedín, paprikáš, kulajda zmazané,
    aj STEP_DETAILS.segedin). Ochutnávač dáva recepty z knihy dopredu, kategória Mäso už neberie cestoviny.
    Fotky: hlavná fotka zo zadania podľa receptu (štýl: svetlý dub, svetlo zľava, biela keramika, šalviová utierka,
    nič mimo receptu), potom 2 zábery s hlavnou fotkou ako predlohou (zhora – „flat lay 90°“, zblízka), model
    `gemini-nano-banana-2.1`, 2K, cez dočasnú `proto-images` (znova vypnutá, v6). Kontrola každej sady pohľadom:
    paprikáš (málo omáčky, halušky ako cestoviny) a medovník (hrubé pláty bez krému) prerobené, 3 zábery zhora prerobené.
    Cena ~1 $. Overené lokálne (vite preview, testovací účet, Teplá aj Sklo tmavé): 5 receptov, galéria, postup,
    porcie, varenie, Ochutnávač – bez chýb JS/servera a bez pretekania. Recepty sú zatiaľ len po slovensky (aj v EN
    rozhraní) a sú v kóde appky, nie v DB; „Navrhni recept“ a „Nahlásiť chybu“ ešte nie sú.
    **Fotky do strán a Ochutnávač 2.0 – HOTOVÉ 3. 11. (pokyn majiteľa: listovanie fotiek s počtom, Ochutnávač
    „návykový, kvalitný, optimalizovaný“):** `Photos.tsx` (`PhotoSwiper`): natívne posúvanie so zarážkami, ťuk na ľavú/
    pravú tretinu, šípky na počítači (len zariadenia s myšou), klávesy ← →, počítadlo „1/3“, bodky, `<img>` s async
    dekódovaním a lenivým načítaním, malý náhľad pod prvou fotkou; detail receptu z knihy má väčšiu fotku (4:5).
    V Ochutnávači: pásiky ako príbeh, fotky sa samy posúvajú každých 3,2 s (kým sa ich nedotkneš), pomalé priblíženie
    (vypnuté pri „obmedziť pohyb“). `TastePage.tsx` prepísaný: nekonečný feed v kolách (`taste.ts` + test – kniha
    prvá, nevidené a „mám doma“ vyššie, pestré kategórie, „Nie“ dozadu, nikdy rovnaký recept za sebou), prestávka
    so súhrnom po 12 receptoch („Listovať ďalej“ / Hotovo), návrat z receptu na to isté miesto (`bh.tasteSession`
    v sessionStorage, 30 min), aktuálna karta cez IntersectionObserver, obsah len pre karty ±3, fotky ±1,
    prednačítanie ďalších 3, karty `memo`, dvojťuk = Chcem so srdcom na mieste ťuknutia a vibráciou, návod pri prvom
    spustení (`bh.tasteHint`), klávesy ↓ ↑ medzerník L Esc. „Chcem“ je optimistické (`useToggleLike` onMutate).
    Opravené aj ikony v štítkoch (čas/oheň) – v mockup CSS dostávali pozadie a odsadenie štítku (`kniha.css`).
    Overené Playwrightom lokálne: ťuk/kláves menia 1/3 → 2/3 → 3/3, samé posúvanie, dvojťuk, návrat, prestávka na 12,
    pri 4× spomalenom procesore 57 snímok/s, 2 dlhé snímky z ~300, v DOM ~280 uzlov po 9 receptoch. Prototyp
    (`prototyp/src/book.jsx`) tieto zmeny nemá – Ochutnávač sa teraz vyvíja v appke.
    **Varenie – kroky ťukom a ťahom (3. 11., pokyn majiteľa):** `CookPage.tsx`: ťuk na ľavú tretinu = späť, inde = ďalej,
    ťah prstom (krok ide za prstom, na začiatku/konci len pruží), klávesy ← → medzerník, animácia prechodu podľa smeru,
    vibrácia, návod „Ďalší krok: ťukni vpravo…“ do prvého gesta (`bh.cookHint`). Posledný krok ťah ani ťuk neukončí
    (len tlačidlo Hotovo), ťuk na časovač krok nemení. `AppShell.tsx`: okrajové „späť“ (`EdgeBack`) je vypnuté na
    varení a v Ochutnávači (`OWN_SWIPE`), inak by ťah od ľavého okraja zavrel obrazovku. Overené dotykom (CDP).
    **Varenie a prehľad surovín – vylepšenie (4. 11., pokyn majiteľa „posunúť vizuál a ovládanie vyššie“):**
    pri každom kroku sú bubliny so surovinami a presným množstvom pre zvolený počet porcií (`stepFoods` v `kniha.ts`:
    zástupky `{…}` v texte + slová zo `SAID`, alebo pole `uses` v kroku; test v `kniha.test.ts`), pod pásikom krokov
    „Ešte asi X min“ (bežiaci časovač sa ráta skutočným časom), časovač má kruh, ktorý ubúda, a na konci kroku je
    náhľad „Ďalej: …“ (ťuk = ďalší krok). Ochutnávač: „Doma máš X z Y“ je tlačidlo s malým ukazovateľom → panel
    `HaveSheet` (`sheets.tsx`): pásik doma/kúpiť, tabuľka „Treba kúpiť“ (koľko kúpiť, cena ak ju poznáme; súčet len
    keď poznáme cenu všetkého), kartičky „Máš doma“, „Upraviť v recepte“, „Späť“ (zostane na tej istej karte)
    a „Pridať do nákupu“ (bežný panel). Overené lokálne (Teplá svetlá, Sklo tmavé), bez chýb v konzole.
    **Lišta iPhonu (hodiny, batéria) vo farbe obrazovky (4. 11., pokyn majiteľa):** na iPhone svietila nad
    obrazovkou takmer čierna lišta (#11130f = --bg), hoci vrch obrazovky je v Teplej šalviový (--tint). iOS 26
    neberie farbu z `theme-color` meta za behu ani z `body::before`, ale z pevného prvku navrchu stránky, inak
    z pozadia body/html. Riešenie `src/theme/statusBar.ts`: skutočný prvok `#sbar` (index.html) + farba pozadia
    body (Teplá, pod prechodom nie je vidieť) / html (Sklo) + theme-color – všetko `--sbar`. Farby: Teplá =
    --tint, Sklo = --bg (fotka v pozadí do nej prechádza, `.bhm-bg::after`); Ochutnávač, varenie a bloček
    v Skle = čierna (`useStatusBarPhoto`, obraz do nej prechádza). Detail receptu: vrch fotky prechádza z farby
    lišty; vo svetlom Skle tam nie sú biele tlačidlá (`wg`), boli by nečitateľné. Hlavička po posunutí má sklo
    vo farbe lišty, celoobrazovkové okná v Teplej majú hore nádych. Pri každej zmene sa `#sbar` vymení za nový
    prvok (iOS farbu odčíta, keď sa prvok objaví). Overené simuláciou iPhonu 13 mini (výrez 50 px) v oboch
    režimoch (lišta nad stránkou aj stránka pod lištou), 4 vzhľady × 15 obrazoviek; na skutočnom iPhone overí
    majiteľ (appku treba úplne zavrieť a znova otvoriť). Oprava po snímke majiteľa: `#sbar` mal na iPhone
    minimálne 6 px – na iPhone majiteľa je stránka pod lištou (výrez 0), pás prekryl vrch stránky a odsekol
    tlačidlá hlavičky na všetkých obrazovkách. Výška je teraz len výrez displeja; farbu vtedy dáva pozadie body/html.
    **Finálny vzhľad (11. 11., pokyn majiteľa „aby to nevyzeralo ako demo, ale ako appka na predaj“; vetva
    `claude/jolly-lamport-pu5abj`):** farby tém ostali, pribudla nová vrstva `prototyp/css/finish.css` (posledná v
    `do-appky.py` aj `build.py` → appka aj ukážka). Povrchy: vrstvený mäkký tieň (`--sh`, `--sh-hi` pre súhrny),
    svetlá hrana zhora; Sklo s diagonálnym odleskom a svetlom aj na spodnej hrane. Tlačidlá: hlavné s prechodom,
    odleskom a farebným tieňom (`--f-pri`), tónové s hranou, pružné stlačenie. Ikonové dlaždice ako farebné kamienky,
    3D emoji s tieňom, dlaždica obchodu s leskom. Teplá: teplé svetlo v rohoch pozadia (`--f-glow-*`, v appke na body
    v `adapt.css`, pás pod lištou iPhonu ostáva čistý nádych). Lišta: aktívna záložka s podkladom, mikrofón plnou farbou.
    Pohyb: obsah obrazovky nastúpi postupne (`f-rise`, len karty/bloky, `:where` = existujúce zvýraznenia majú
    prednosť, oneskorenie v premennej), riadky zoznamov, dlaždice Rýchlo a kategórie s pružinou, prepínač `.seg` má
    posuvného jazdca (`:has`), prázdne stavy s vznášajúcim sa emoji; pri „obmedziť pohyb“ nič z toho. Načítavanie =
    tri bodky vo farbe témy, ukážu sa až po 250 ms (`Spinner`, `.bh-load`). Texty: dlhé názvy na dva riadky (riadky,
    karty zoznamov, Domov, chýbajúce bločky), bodka „·“ sa drží predchádzajúceho úseku, Výdavky → chýbajúce bločky majú
    ikonu fotoaparátu namiesto širokého „Odfotiť“ (`mn.photoAria`), História má stav bločku pod názvom, štatistiky
    výrobku/druhu v troch rovnakých stĺpcoch s „/ kg“ pod sumou (`PerUnit`). Oprava prevodu: fotky jedál v dlaždiciach
    (`.th.pic-…` – Plán týždňa, Ochutnávač, panely) prekrýval podklad `.bhm .th` → triedy fotiek majú aj `.bhm .pic-…`
    (`do-appky.py`, `kniha.css`). Overené: `npm run check`, preklikanie 4 vzhľady × 32 obrazoviek, testy ukážky
    (sprievodca, nápovedy, pridávanie), test toku nákupu, meranie animácií v prehliadači, preklikanie 4 × 9 obrazoviek
    na nasadenom náhľade https://claude-jolly-lamport-pu5abj-basket-harmony-v2.markoblaha.workers.dev (testovacia DB).
    Do `design/v2-mobile-redesign` zatiaľ nezlúčené – čaká na „OK“ majiteľa. Na skutočnom iPhone overí majiteľ.
    **Pridávanie – pravopis a naklikanie kusov (11. 11., pokyn majiteľa):** Enter (aj tučný prvý riadok návrhov) pridá
    presne napísaný text s počtom, opraví sa len pravopis (`spellFix` v `itemCatalog.ts` + testy: diakritika podľa
    názvov produktov, veľké písmeno, vlastné mená, preklep len pri jednom slove – „mleko 3“ → Mlieko 3 ks, „plzen 6“ →
    Plzeň 6 ks, nie Pilsner Urquell; cena sa aj tak ráta zo značky). Samostatná bublina „preklep?“ zmizla – oprava je
    rovno v prvom riadku („opravený preklep „mleko““). V každej bubline návrhu sa dajú naklikať kusy: ťuk = +1 (prvý ťuk
    = napísané množstvo alebo 1 ks), − / +, pásik dole ukazuje čas – po 1,8 s bez ťuknutia sa položka pridá (bublina
    zozelenie, „✓ Pridané“, ikona odletí), pri ďalšom písaní alebo odchode sa naklikané pridá hneď. Kód `Composer`
    (`pickRow`) v `ListParts.tsx`, štýly `src/features/lists/pick.css`. Overené v prehliadači (Teplá svetlá/tmavá,
    Sklo svetlé); do testovacieho zoznamu „Tok nákupu 11-03 15:01“ pribudli skúšobné položky (Svetlé pivo 12°, Plzeň,
    Banány, Mlieko +3).
    **Okno pridávania (11. 11., pokyn majiteľa „aby nič neskákalo a klávesnica nepreskakovala“):** ťuk do poľa zoznamu
    zmení pole na okno cez celú viditeľnú plochu nad klávesnicou (výška z `visualViewport`, stránka pod ním sa neposúva,
    to isté pole = klávesnica sa nezavrie). Hlavička „Pridávaš do zoznamu · názov“ + Hotovo (s počtom pridaných), v strede
    návrhy, „Pridané teraz“ (čo pribudlo v tomto okne), názorná ukážka (prst 3× ťukne, krúžok odpočíta, „pridané · 3 ks“ –
    kým nič nepribudlo) a Často kupuješ ako rovnaké bubliny, dole pole. Bublina: ťuk = +1, krúžok okolo čísla odpočíta
    1,8 s, potom zelené ✓ a položka je v „Pridané teraz“; − uberie. „Hotovo“ na klávesnici pri prázdnom poli okno zavrie.
    Overené Playwrightom (pole na rovnakom mieste vo všetkých stavoch, fokus ostáva), test toku nákupu prešiel.
    Oprava po skúške na iPhone (11. 11.): ťuk na bublinu zobral poľu fokus (iPhone berie fokus pri mousedown, nielen
    pointerdown) → klávesnica zmizla, okno sa zavrelo a naklikané sa pridalo hneď. Teraz sa bráni aj mousedown, okno
    kým bublina odpočítava ostáva otvorené aj bez klávesnice. Po pridaní okno aj klávesnica ostávajú otvorené na mieste,
    pole sa vyprázdni (druhý pokyn majiteľa 11. 11.); zavrie sa len cez Hotovo.
    Tretí pokyn (11. 11.): `spellFix` už slová NEVYMIEŇA za podobné (preklepy sa neopravujú – „mleko“ ostane Mleko,
    na výber iného produktu sú bubliny), len diakritika podľa názvov produktov a veľké písmeno. Enter berie text priamo
    z poľa (Gboard mal posledné písmeno ešte rozpísané → „masl“ → oprava preklepu → „Mäso“). Pole sa vymaže hneď pri
    pridaní z bubliny.
    Štvrtý pokyn (11. 11., „z okna sa nedá vyjsť“): chyba – po pridaní z bubliny sa zrušil časovač dokončenia, bublina
    ostala „rozklikaná“ a okno sa nedalo zavrieť ani skrytím klávesnice. Opravené; keď klávesnica zmizne počas
    odpočítavania, okno sa po pridaní zavrie (iPhone klávesnicu bez ťuknutia znova neotvorí). V hlavičke okna je šípka
    späť (zavrie okno → zoznam s Nakupovať a ‹ Nákupy) a Hotovo; zoznam bez písmen v názve = „Bez názvu“. Pod oknom je jeho pozadie (pri pásiku ˄ ˅ ✓ neprešvitá zoznam). Pásik ˄ ˅ ✓ nad klávesnicou
    web skryť nevie (rozhodnutie z minulosti platí – len natívna appka).
    **6 receptov metódou „kotva“ – HOTOVÉ 15. 11. (pokyn majiteľa: 6 komplikovaných receptov, hlavná fotka + 3 detaily,
    každý recept iná scéna, extra fotorealistické):** sviečková na smotane, kapustnica, plnená paprika, španielsky vtáčik,
    grécka musaka, chili con carne (tikka masala vynechaná – na povolených weboch málo klasických receptov). Majiteľ
    odmietol pôvodnú metódu (stredná hodnota každej suroviny zvlášť dáva pomery, ktoré nikto neuvaril). Nová metóda
    (`src/features/recipes/kniha-overene.ts`, typ `BookCheck` v `types.ts`, výpočet `bookCheck`/`basePortions` v `kniha.ts`):
    11–16 skutočných receptov z 4–7 povolených webov (JSON-LD, skripty v scratchpade `r6/grab.py`), základná porcia =
    najčastejšia v zdrojoch (pri zhode bližšia k mediánu), kotva = skutočný dobre hodnotený recept s najviac surovinami
    väčšiny, jeho pomery ostávajú; zmena len keď chýba surovina väčšiny, surovinu má < 30 % zdrojov alebo je množstvo mimo
    bežného rozpätia (20.–80. percentil na porciu) – každá zmena je zapísaná (`changes`). Úkony postupu (`acts`): úkon väčšiny
    musí byť v postupe, každý úkon v postupe robí kotva alebo ≥ 30 % zdrojov, menšinové sú rady. Zhoda = priemer (suroviny
    väčšiny, množstvá v bežnom rozpätí, úkony väčšiny) ≥ 90 %; výsledok 97–100 %. Kroky sú rozpísané pre začiatočníka
    (2–4 vety, oheň, čas, „Hotové je, keď“, „Pozor“, rady zo zdrojov), suroviny pri kroku presne (`USES`, test).
    V detaile receptu nová sekcia „Ako sme recept overili“ (zhoda, základný recept, tabuľka u nás / bežne / koľko zdrojov,
    zmeny oproti základu). Nové potraviny s hodnotami USDA SR Legacy (lokálna kópia dát v scratchpade `usda/`), staršie
    potraviny doplnené o alergény (`horcica`, `zeler`, `eidam`…). Fotky: `gemini-3-pro-image` 2K, hlavná fotka zo zadania
    podľa receptu, 3 ďalšie s hlavnou ako predlohou (iný uhol, ten istý tanier), 3 zábery prerobené (boli takmer rovnaké
    ako hlavná); 4 × 6 fotiek WebP 1080×1341 + náhľad 480 px v `public/kniha/`, cena asi 3–5 $. Funkcia `proto-images`
    bola na várku dočasne zapnutá (v7, heslo len v scratchpade) a hneď znova vypnutá (v8, 410). Dlhé kroky majú pri varení
    menšie písmo (`.stx.lg/.xl`). Overené lokálne (Teplá svetlá, Sklo tmavé): 4 fotky, tabuľka, varenie, Ochutnávač, bez chýb.
    **Fotky prerobené realistickejšie (16. 11., majiteľ: fotky „vidno, že sú umelé“):** rovnaký model `gemini-3-pro-image`,
    ale 4K, nový štýl (skutočná fotka do kuchárky, denné svetlo z okna, tlmené prirodzené farby, drobné nedokonalosti,
    žiadne svetielka a „sklený“ lesk – `scratchpad/foto/style7.txt`), 2 varianty hlavnej fotky na výber, detaily s hlavnou
    ako predlohou, potom zmenšenie zo 4K + jemné zrno a vinetácia (`scratchpad/foto/proc.py`). Hotové sady: sviečková
    (slanina už v mäse, nie navrchu), kapustnica (detail = výrez zo 4K), plnená paprika, vtáčik. **Kredit Gemini na Google
    účte došiel (chyba 402) – musaka a chili majú zatiaľ pôvodné fotky z 15. 11.**; po dobití kreditu (Google AI Studio →
    projekt → Billing) treba dorobiť ich detaily (zadania v `scratchpad/foto/details7.json`, hlavné fotky už sú
    `r7/musaka-1b.jpg`, `r7/chili-1a.jpg`). Pozor: rovnaký kľúč používajú aj AI funkcie appky (čítanie bločkov, hlas,
    recepty) – kým nie je kredit, v testovacej appke nepôjdu. `proto-images` znova vypnutá (v10).
    **Kniha len z overených receptov (16. 11., pokyn majiteľa: odstrániť ukážkové recepty a recepty bez fotiek, ostatné
    prerobiť novou metódou):** 18 ukážkových receptov z prvej verzie (bez fotiek, `catalog.ts`) je preč, kniha má 11 receptov
    a všetky sú overené metódou „kotva“. Starších 5 (segedín, paprikáš s haluškami, kulajda, medovník, lasagne) je
    prerobených: segedín 17 zdrojov (kotva apetitonline „Tradiční segedínský guláš“), paprikáš 14 + halušky 10 zdrojov
    (kotvy vareni „Klasické kuře na paprice“ a nosalty „Nokedli egyszerűen“), kulajda 20 (apetitonline „Kulajda s vejcem“),
    medovník 13 medovníkov s karamelovým krémom (apetitonline „Medovník“), lasagne 14 (toprecepty „Výborné lasagne“; základná
    porcia je teraz 4, nie 6). Zhoda 96–100 %. Metóda vie dve nové veci: **skupina s vlastnými zdrojmi** (`check.groups` –
    halušky sa porovnávajú len s receptami na halušky/nokedli/Spätzle, v tabuľke majú vlastný nadpis) a **porovnanie na celý
    kus** (`check.whole` – torta: každý zdroj je jedna torta, porcie sú kúsky na krájanie). Riadok so skupinou bez vlastných
    zdrojov (medovník „Krém“) oddelí maslo do krému od masla do cesta. Starý spôsob „spájania 3–5 zdrojov“ (`BOOK_MERGED`
    a jeho testy) je zrušený. Kategórie a rýchly výber bez receptu sa nezobrazujú, dlaždice kategórií a Ochutnávača majú
    fotky z knihy namiesto ukážkových jedál. „¼ lyžičky“ sa píše zlomkom. **Fotky týchto 5 receptov sú zatiaľ staré
    (3 zábery z 3. 11.)** – nové realistické (hlavná + 3 detaily) čakajú na dobitie kreditu Gemini (16. 11. stále chyba 402;
    `proto-images` krátko zapnutá v11 a hneď vypnutá v12). Test fotiek dočasne žiada aspoň 3 zábery; po nových fotkách vrátiť
    na 4 (`kniha.test.ts`) a v `kniha-overene.ts` zmazať `photos: 3`. Pozor pri kulajde: stará fotka má vajce v polievke,
    nový recept dáva polovičky vareného vajca. V DB (`recipe_plans`) ostali plány s kľúčmi zmazaných receptov
    (palacinky, bryndzove, cesnakova, rezen, sosovica, vepro) – appka ich neukazuje a nepadá (overené); zmazanie riadkov len
    so súhlasom majiteľa.
    **Ochutnávač – ťuk vľavo/vpravo (16. 11.):** ťuk na ľavú tretinu fotky = predchádzajúca fotka, na pravú = ďalšia
    (`PhotoSwiper` aj vo feede), dvojťuk „Chcem“ len v strednej časti (rýchle ťukanie na kraj nedá „Chcem“); návod
    v Ochutnávači upravený. Overené dotykom v prehliadači.
    **Čistý začiatok a skúšobná šarža 1 (17. 11. 2026, pokyn majiteľa):** v testovacej DB zmazané (so súhlasom) všetky
    recepty domácností (7), plány varenia (24) a obľúbené/„páči sa mi“ (boli 0). Z kódu preč 11 starých receptov knihy
    a ich 50 fotiek (commit 2924695). Potom **šarža 1 = 10 receptov** (kniha-overene.ts, commit a9f40db), každý je JEDEN
    skutočný recept prevzatý presne a preložený, namiesto fotky obrázok „Testovacia šarža 1 · v1 · 17. 11. 2026“
    (`book.batch`, `public/kniha/<id>-1.webp`, robí ho `tools/kniha/obrazky-sarze.cjs`). Výber robí nástroj **`tools/kniha/`**
    (Python; pracovné dáta mimo gitu v `tools/kniha/data` alebo `KNIHA_DATA`): `loose.py` adresy z mapy stránok
    3 hlavných webov + Labužník/Receptár/Aktuality → `fetch.py` stiahne JSON-LD → `parse.py` prevedie riadok suroviny
    na potravinu a gramy (rovnaké prevody ako appka) → `rules.py` variant jedla (čo musí/nesmie mať, úkony) →
    `analyze.py` porovná s 20 najhodnotenejšími receptmi variantu a vyberie víťaza (najviac hodnotení, prešiel kontrolou:
    všetky suroviny čitateľné a s množstvom okrem korenín/„podľa chuti“, porcie uvedené, max 1 chýbajúca surovina väčšiny,
    max 1 množstvo mimo 20.–80. percentilu, väčšina úkonov; koreniny pod 1 g na porciu sa porovnávajú len hrubo, pečenie
    na 100 g múky/krémového syra) → `export.py` zapíše `src/features/recipes/kniha-porovnanie.ts`. Appka (bookCheck) počíta
    to isté a ukazuje verdikt; test žiada `ok`.
    Víťazi šarže 1 (hodnotenia): cesnaková polievka Apetit (380), hovädzí guláš Vaření R. Novák (325), segedín Toprecepty
    „Můj segedínský guláš“ (53), kurací paprikáš Toprecepty „Kuře na paprice se smetanou“ (89), bryndzové halušky Apetit
    (204), carbonara Apetit (706), vianočný zemiakový šalát Vaření (846), palacinky Vaření (3 854), bábovka Apetit (1 133),
    New York cheesecake Apetit (426). Kategórie: polievky 1, mäso 3, hydina 1, cestoviny 1, šaláty 1, sladké 3.
    **Neprešli / odložené:** kapustnica – víťaz mal len 10 hodnotení (aktuality.sk), lepšie recepty mali 2 odchýlky; rezeň –
    len 11 čistých klasických receptov a víťaz s 15 hodnoteniami (treba širší zber, aj SK weby); pri prvom behu aj
    cesnaková (pred porovnaním tekutín spolu). Receptár.sk nemá JSON-LD (treba vlastné čítanie stránky).
    Zmeny v appke: pravidlá kontroly (max 1/max 1/väčšina úkonov, `check.base`, `res.ok`), jednotky `podla_chuti`,
    `podla_potreby`, `hrncek`, `bal`, `hrst` (10 g bylinky / 30 g ostatné), `Ingredient.alt` (náhrada v postupe „masť alebo
    olej“), režimy porcií `book.scale` (free ½–2×, piece, whole = celé násobky) s poznámkou pod porciami, vajcia sa pri
    prepočte zaokrúhlia na celé, hodnotenie zdroja (`sources.rating/votes`) v „Ako sme recept overili“, 21 nových potravín
    s USDA hodnotami a alergénmi. Dlaždice kategórií berú obrázok z prvého receptu kategórie, šaláty sú v „Bez mäsa
    a šaláty“. Testy logiky majú vlastné skúšobné recepty (nezávislé od knihy). Overené na testovacej adrese (prihlásený,
    telefón): kategórie, detail receptu, tabuľka porovnania, žiadne chyby v konzole.
    **Šarža 2 (17. 11. 2026, majiteľ: „Pokračuj“) – v knihe je 20 receptov (míľnik 20).** Kniha je rozdelená: `kniha-pomocne.ts`
    (spoločné funkcie, pôvod tipov `from()`/`fromAct()` z dát porovnania – písmená sa nikdy nepíšu ručne), `kniha-sarza1.ts`,
    `kniha-sarza2.ts`, `kniha-overene.ts` ich spája. Šarža 2: sviečková Toprecepty (58), juhočeská kulajda Toprecepty (133),
    slovenská kapustnica s klobásou Vaření (87), plnené papriky Vaření (27), babkina sekaná Apetit (651), vyprážaný syr
    Toprecepty (62), zemiakové placky Vaření (46 867), marhuľové knedle Vaření (188), jablková štrúdľa Apetit (220),
    lievance Vaření (1 037). Obrázky „Testovacia šarža 2“ (`node tools/kniha/obrazky-sarze.cjs <priečinok> 2`).
    **Zmeny metódy (platia pre všetky šarže):** (1) „mimo bežného“ = **Tukeyho hranice na log škále** (kvartily ± 1,5 ×
    medzikvartilové rozpätie), nie 20.–80. percentil – pásmo z definície označilo 40 % zdrojov a vyraďovalo najlepšie recepty
    (napr. bramboráky so 46 867 hodnoteniami); pásmo ostáva v tabuľke ako „bežne“, do pravidla „najviac 1“ sa ráta len
    „neobvyklé“. (2) Víťaz musí mať **aspoň ★4,0 a 10 hodnotení**. (3) Bez množstva smú byť koreniny, voda/vývar na
    podlievanie, trojobal a tuk na vyprážanie, zriedkavé prílohy/ozdoba. (4) Receptár.sk sa číta z mikrodát, jeho hodnotenia
    sa ignorujú (nesedia) – je len na porovnanie. (5) Pečenie a knedle sa porovnávajú na 100 g základnej suroviny.
    Dôsledok pre šaržu 1: paprikáš je teraz Toprecepty „Kuře na paprice (i pro začátečníky)“ (561) a segedín Apetit
    „Tradiční segedínský guláš“ (248) – oba nanovo preložené. Nové: jednotka `platok`, `book.portionsGuess` (zdroj porcie
    neuvádza – appka to pri porciách napíše), ~15 nových potravín s USDA hodnotami.
    **Odložené:** gulášová polievka (má víťaza Apetit „Pikantní gulášová polévka s chilli“, 259 – do šarže 3), rezeň
    (len 12 klasických receptov, víťaz s 15 hodnoteniami – treba širší zber), cesnaková polievka je v šarži 1.
    **Kniha v databáze, nie v kóde (17. 11. 2026, rozhodnutie majiteľa):** recepty už nie sú v kóde. Migrácia
    `20261117000043_recipe_book.sql` (nasadená do TESTOVACEJ DB, do ostrej až pri zlúčení do `main`): `book_dishes`, `book_recipes`
    (stav draft/quarantine/approved/published, verzia, šarža, `check_data` = porovnanie, `verification` = výsledok kontrol, `image_path`),
    `book_sources`, `book_runs` (záznam každého behu – tu vidno, kde pokračovať). Appka číta len approved/published cez RLS
    (`useBookRecipes` v api.ts), obrázky sa pridávajú za behu (`injectBookPics`). Zapisuje len linka: `tools/kniha/nahraj.py`
    (SUPABASE_URL + SUPABASE_SERVICE_KEY z prostredia, nikdy nie do gitu). Vzorka 20 receptov pre testy: `__fixtures__/kniha.json`.
    **Linka bez ručného písania receptov:** `light.py` (výber víťaza z 3 webov) → Haiku „low“ pomocníci prekladajú (`in/` → `out/`)
    → `overit.py` (čísla, počet surovín a krokov) → `previest.py` (kľúče potravín, zdroje, stav) → `nahraj.py`. Neprešli = karanténa.
    Prvá dávka z predplatného (šarža 3): 9 receptov, 8 prešlo, hrachová polievka v karanténe (pomocník zdvojil maslo, vynechal cibuľu).
    Pozor: tajný kľúč testovacej DB bol vložený do chatu – po dokončení ho v Supabase obnoviť (rotovať).
    **Fotky:** až po naplnení knihy, dávkovo cez Gemini (kredit musí byť dobitý); dovtedy obrázok šarže (`image_status = batch_label`).
    **Zostáva:** dopĺňať potraviny (nové suroviny dostávajú kľúč `x_…` bez výživy), údaje 20 receptov šarží 1–2 sú plné (porovnanie),
    nové z linky „light“ (bez tabuľky porovnania), kategórie a Ochutnávač čítajú z DB.
    **Kniha naprázdno (19. 11. 2026, pokyn a súhlas majiteľa):** v TESTOVACEJ DB zmazané všetky recepty knihy (29 jedál,
    29 receptov, 497 zdrojov, 3 behy linky) a 1 plán varenia; recepty domácností, obľúbené a „páči sa mi“ boli už prázdne.
    Zmazal majiteľ sám v SQL Editore – potvrdenie mazania z konektora Supabase sa v jeho appke nezobrazuje (4 pokusy
    skončili po 60 s bez odpovede), preto mazanie v DB vždy rovno cez SQL Editor majiteľa. Z kódu preč 58 obrázkov šarží
    (`public/kniha`; zlúčené do testovacej vetvy 20. 11.). Ostala len testovacia vzorka
    `__fixtures__/kniha.json` (appka ju neukazuje) a vymyslené recepty v ukážke. Overené preklikaním testovacej adresy
    (Domov, Recepty, Ochutnávač, recept, varenie × 4 vzhľady): 0 chýb; pri prázdnej knihe ostávajú prázdne nadpisy
    „Kategórie“ a „Rýchly výber“ (zmiznú po naplnení). Ďalej: oprava načítania knihy a nová linka, potom prvá dávka.
    **Návrh systému knihy (19. 11. 2026, čaká na 7 rozhodnutí majiteľa):** dokument „Kniha receptov – návrh systému“
    https://claude.ai/artifact/3SiahzC5pTB7pMZVWcXz5q (Claude Docs). Jadro: rodina → jedlo (karta, jeden chod) → spôsob
    prípravy (max 6, kľúč `jedlo__spôsob`); test jedlo/spôsob (iný chod / iná hlavná surovina / vlastné meno = iné jedlo,
    zmena chuti či techniky = spôsob, prívlastok = nič); prílohy a základy sú samostatné jedlá s väzbou „podáva sa s“;
    „kuracie“ je filter. Linka v 9 krokoch, AI len preklad; skóre dôvery (hlasy × hviezdy + 20 × 4,3) / (hlasy + 20).
    Mapa knihy = zoznam jedál s cieľmi po 15 chodoch (spolu 3 000) + skóre „oplatí sa“ (weby, hlasy, dopyt v appke, medzera,
    sezóna). Prehľad knihy pre správcu vo Viac. Nové: `book_terms`, `book_signals`, preklady/trhy až s DE/AT. Fázy 1–6 s bránami.
    **Šarža 4 (20. 11. 2026, pokyn majiteľa „po 3 komplikované recepty zo všetkých stránok z dokumentu“):** v TESTOVACEJ DB
    18 receptov (batch 4, published, bez fotiek – appka ukáže emoji): Vaření – sviečková po našom, pečená kačica, španielsky
    vtáčik po česky; Apetit – vianočka, medovník, karamelové veterníky; Toprecepty – grécka musaka, segedínsky guláš, lasagne;
    Recepty.cz – hovädzí guláš v tlakovom hrnci, kulajda, moravský vrabec; Kuchyňa Lidla – laskonky, vianočná kapustnica,
    konfitovaná kačica; Víkendové pečení – makové tortičky s mangom, tekvicové rezy, cheesecake s ovocnou penou.
    **Verzia 2 (20. 11., pokyn majiteľa „musíš to okopírovať a všetko musí byť ako v reálnom recepte“):** prvá verzia
    (preklad do SK, bez značiek a výziev, doplnené maslo) zamietnutá. Teraz je každý recept presne v jazyku a znení zdroja:
    15 česky (`lang = 'cs'`, aj názov „Svíčková na smetaně po našem“), 3 slovensky z Lidla (aj so značkami Alesto, Belbake…).
    Suroviny = riadky zdroja (`orig`; appka ukáže riadok presne a pri inom počte porcií prepočíta len číslo na začiatku –
    `scaleOrig`), kroky = text zdroja; nadpisy častí (Krém, Korpus…) sú v `steps[].group` a appka ich ukáže nad krokom.
    Ponechané ako v zdroji: tipy, chyby a rady autorov, výzvy a odkazy Víkendového pečenia („napište mi do komentáře“, Tescoma),
    sviečková bez masla v zozname (zdroj ho má len v postupe – poznámka vo `verification.notes`). Náradie a čas čakania len
    pri Lidli (zdroj ich uvádza), inde prázdne. Kontrola `tools/kniha/sarza4/orig18.py`: pri všetkých 18 riadky surovín =
    zdroj a text krokov = text zdroja; zápis do DB overený odtlačkom (md5) každého receptu – 18/18 zhodných. Zdroj je jeden
    riadok v `book_sources` (A, kotva), detaily vo `verification`. Migrácia `20261120000044_book_recipe_lang` je v TESTOVACEJ
    DB. Nové zobrazenie (orig, nadpisy častí) je od 20. 11. aj v testovacej vetve `design/v2-mobile-redesign` (zlúčené
    z `claude/bold-fermat-3easmm`). Oprava: suroviny
    mimo databázy potravín (`x_…`, napr. mangové pyré, tymián) ukazovali „netreba kupovať“ – recept teraz hľadá riadok nákupu
    rovnakým kľúčom ako nákup (`rowKey` v `logic.ts`).
    **Verzia 3 (20. 11., pokyn „tipy a rady v postupe tam, kam patria, nie na koniec“):** v 9 receptoch presunuté rady
    k svojmu kroku (`tools/kniha/sarza4/rady18.py`, rozmiestnenie je v `SPEC`): guláš (pripálenie papriky → krok 1, opečenie
    mäsa → 2, rozvarenie + majoránka, zápražka, odležanie → 3), kulajda, moravský vrabec, sviečková, pečená kačica (sadlo),
    veterníky (domáci fondán), laskonky, cheesecake, makové dortíky. Text rád bez zmeny (SQL ich berie priamo z textu v DB),
    zahodené len nadpisy blokov a „!“; zápis overený odtlačkom 9/9. Viac rád pri kroku = nový riadok v `tip`/`warn`, appka
    (`boxLines`) ukáže každú v samostatnom políčku.
    **Jednotky (20. 11., pokyn „gramy, kilá, litre, mililitre, žiadne dkg a podobne“):** appka ukazuje len g, kg, ml, l –
    `metric()` v `logic.ts` pri zobrazení prepočíta dkg/dag → g, dl/cl → ml, hrnček/šálka → ml (250 ml), nad 1000 na kg/l;
    hrnčeky v zátvorke za množstvom v ml (musaka „(0,25 hrnku)“) vynechá; desatinná bodka zdroja → čiarka. Platí pre suroviny,
    text krokov (aj „ĎALEJ“ vo varení), Pozor/Tip a názvy pri kroku. Originál v DB ostáva nezmenený, takže to platí aj pre
    ďalšie recepty. V šarži 4: sviečková 20 dkg slaniny → 200 g, veterníky 3,5 dl vody → 350 ml, musaka bez hrnčekov.
    **Fotky (20. 11.):** „Hovězí guláš v tlakáči“ (a cez neho dlaždice Mäso a Všetky recepty) mal ukážkovú fotku z mockupu
    („Hovädzí guláš“, `gulas_p`) – `recipeArt` v `src/mockup/kit.tsx` priraďoval fotky mockupu skutočným receptom podľa
    podobného názvu. Už nie: recept má len vlastné fotky knihy (`book.photos`, zatiaľ žiadne), inak emoji. Testovacia DB
    overená: len šarža 4 (18 receptov, 18 jedál, 18 zdrojov), žiadne recepty domácností, plány, obľúbené ani „páči sa mi“.
    **Slovenčina + originálne fotky (20. 11., pokyn majiteľa):** 15 českých receptov preložených do slovenčiny v relácii
    (názov, riadky surovín `orig` a `label`, kroky, nadpisy častí, Pozor/Tip), `lang = 'sk'`; český originál je celý vo
    `verification.original` (lang, name, ingredients, steps). Kontrola: čísla v 304 riadkoch/krokoch = originál, žiadne ř/ě/ů.
    Opravené priradenie 11 surovín (x_bravcove_pliecko → pliecko, baklažán, sóda, knedľa, kondenzované mlieko, lasagne,
    med, muškát, párky, krájané paradajky). Prázdne „Náradie“/„Skladovanie“ sa neukazujú.
    Fotky: dočasné originály zo stránok zdrojov v `public/kniha/<id>-<n>.webp` (+ `-1s` náhľad), 39 fotiek, ručne vybrané
    (`tools/kniha/sarza4/fotky18.py`, výber `vyber_fotiek18.txt`) – len fotky toho istého receptu (hlavná + fotky čitateľov),
    nie náhľady iných receptov; Lidl, Toprecepty a pri Apetite stránka viac fotiek receptu nemá (1–2). Migrácia
    `20261120000045_book_recipe_images` (TESTOVACIA DB): `image_count`, `image_status = 'source'` (= predloha, neskôr Gemini
    a originály zmazať). Ochutnávač sa tým vrátil (ukazuje recepty s fotkami).
    **Fotky verzia 2 (20. 11., „fotky sú otrasné – najkrajšie, v najlepšej kvalite“):** prvé boli malé náhľady (480–674 px)
    ešte zmenšené. Teraz najkrajšie fotky jedla (aj z iných kvalitných receptov toho istého jedla) v najväčšom rozlíšení:
    Apetit originál (až 5000 px), Recepty.cz 2000 px, Toprecepty 1200–1920 px, Víkendové pečení 1000 px; uložené do 2000 px
    (WebP 88), náhľad 800 px. 51 fotiek (2–3 na recept), `public/kniha/v2/` – priečinok s verziou, lebo service worker drží
    .webp v pamäti (pri zmene fotiek nový priečinok, adresa ide z `image_path`, `book.photoBase`). Výber
    `tools/kniha/sarza4/vyber_fotiek18.txt`, zdroj každej fotky `fotky_zdroje18.json`, zber `fotky_hq18.py`.
    Recepty.cz zamietnuté a nahradené (buchty bez teploty a času, plnené knedle bez množstiev plnky). Hodnotenia
    Víkendového pečenia a Lidla majú málo hlasov (8–20, laskonky 7). Časy pri Lidli a Víkendovom pečení odhadnuté z krokov
    (`verification.time_estimated`). Mapovanie potravín: `parse.py` zle priradil 26 surovín (napr. „olej na vymastenie plechu“
    → bravčové stehno, „sušená bazalka“ → sušienky) – opravené ručne v `sql18.py`; 41 surovín bez výživy (`x_…`), appka aj tak
    ukazuje kcal (výživa „neúplná“ je až vo fáze 1). Zápis do DB cez execute_sql (INSERT nežiada potvrdenie, len DELETE).
    Verzia 2 overená: `npm run check`, preklikanie lokálneho buildu `--mode staging` (testovacia DB) – Recepty, sviečková,
    laskonky, makové tortičky + varenie, 4 vzhľady: 0 nálezov; text surovín a postupu v appke prezretý.
    `testy/preklikanie.cjs` berie recept z `RECEPT=` (predvolene svieckova).
    **Šarža 5 – 25 cheesecakov (20. 11., pokyn majiteľa):** meranie 571 cheesecakov zo 6 webov (`tools/kniha/sarza4/
    cheesecake_meranie.py`): kvalitných 115 (Apetit 90, Vaření 13, Recepty.cz 8, Lidl 4; Víkendové pečení a Lidl čakajú na
    čítačku surovín z HTML). Vybraných 25 rôznych druhov (klasický, New York, baskický, japonský, čokoládový, nepečené, Lotus,
    karamelové, ovocné, brownies, tiramisu, pistáciový, mrkvový…), `cheesecake25.py` stiahne, `parse.py` priradí potraviny
    (opravené ručne: krémový syr, sušienky, mascarpone `x_`). Preložené do slovenčiny v relácii, zapísané cez execute_sql
    s pomocnými funkciami `pg_temp.ings/sts/add` (book_dishes rodina `cheesecake`, book_recipes batch 5, book_sources),
    podkategória cheesecaky, výťažok („1 cheesecake (forma Ø 24 cm)“), skupiny surovín a krokov (Korpus, Náplň, Poleva…),
    tipy zo zdroja pri kroku, bez výziev („Dobrou chuť“, „Recept převzat z…“, odkazy na obrázky v časopise). Kontrola čísel:
    24/25 zhodných, pri jablkovom chýbajú len odkazy „(obr. 3a/3b)“. Fotky: 43 (Apetit má len 1 vlastnú fotku receptu –
    doplnené fotky iných receptov toho istého druhu, zdroj každej v `fotky_zdroje_cheesecake25.json`), `public/kniha/v2/`.
    Pri koláčoch sa kalórie ukazujú „celý recept“. Chýbajúce potraviny v databáze (mascarpone, čokoláda, želatína, ovocie…)
    = alergény „a možno ďalšie“ a bez kalórií – doplniť do `foods.ts` s USDA hodnotami.
    **Šarža 6 – 14 ďalších cheesecakov (21. 11., pokyn majiteľa „doplň zaujímavé kvalitné“):** spolu 39 v podkategórii.
    10 z Víkendového pečenia (figy, hrušky so zázvorom a bielou čokoládou, tekvicový s pyré ako „ako sa robí“, tvarohové
    mini s lekvárom, mini so slivkovou omáčkou, vanilkový s penou z bielej čokolády, s čokoládovou penou, mini s arašidovým
    maslom, mini s citrónovým krémom, nepečené mini s jahodami a rebarborou + pyré z rebarbory) a 4 z Apetitu (ricotta
    s domácou ricottou ako „ako sa robí“, amaretto so slaným karamelom, levanduľový s čučoriedkami, matcha s Lotus).
    Staré články Víkendového pečenia nemajú štruktúru „Recept na“ → text a zoznam fotiek z HTML (`cheesecake15.py` + ručné
    čítanie), preklad v relácii, vynechané úvody blogu, značky obchodov (Lidl, Tasino…), „inspirace z webu…“, odbery.
    Hrnčeky/balenia zo zdroja prepočítané na g s pôvodnou mierou v zátvorke. Fotky: 34 (Víkendové pečenie má vlastné
    fotky receptu, staršie len 800 px; Apetit 1 vlastná), výber v `fotky_cheesecake15.py`, zdroje
    `fotky_zdroje_cheesecake15.json`. Kontrola čísel a češtiny (ř/ě/ů) bez nálezu. Makový cheesecake z Víkendového pečenia
    vynechaný (zlá adresa – zatiaľ nenájdený).
    **Koláče a dezerty – celá kategória (21. 11., pokyn majiteľa „naplň celú kategóriu, postupne cez 5-hodinové limity“):**
    **Cieľ 300 receptov** (majiteľ 21. 11.: mix SK/CZ klasík, sveta a „wow“ nápadov; torty 40, cheesecaky 40, koláče a rezy
    45, kysnuté 30, zákusky 30, cukrovie 30, muffiny a sušienky 25, dezerty 40, sladké jedlá 20). Stav 21. 11.: 71 hotových,
    230 naplánovaných (priorita 1 = SK/CZ klasika, 2 = svet, 3 = sezónne a slávnostné).
    Nové podkategórie `cukrovie` (Vianočné cukrovie) a `muffiny` (Muffiny a sušienky). Plán je v
    `tools/kniha/sarza4/dezerty.py` (ZOZNAM) aj v DB: `book_dishes` status `planned`, `notes = 'sub=<podkategória>'`,
    priorita 1 = klasika. Čo zostáva: `select name_sk, notes, priority from book_dishes where category = 'sladke'
    and status = 'planned' order by priority, notes`. Postup na ďalšiu várku: `OUT=<priečinok> python3 dezerty.py hladaj
    <id…>` (kandidáti zo 6 webov zoradení podľa hodnotenia/hlasov/množstiev), vybrať, `vypis.py <priečinok> id=url …`
    (suroviny, postup, fotka z JSON-LD – fotky z okolia stránky patria iným receptom), preložiť a zapísať cez
    `pg_temp.add(id, podkategória, …)` (batch 7+; pri existujúcom pláne prepne jedlo na `done`). Id receptu = id jedla.
    Várka 1 (batch 7, 12 receptov): Sacherova, Schwarzwaldská, orechová, čokoládová, mrkvová torta, jablkový koláč,
    jablková štrúdľa, bublanina, krémeše, brownies, tvarohový koláč, mramorová bábovka.
    Várka 2 (batch 8, 13 receptov): buchty, kysnutý koláč s tvarohom a jablkami, škoricové slimáky, makovník,
    orechovník, trubičky, linecké, vanilkové rožky, medovníčky, kokosky, rumové guľky, tiramisu, čokoládová pena.
    Várka 3 (batch 9, 12 receptov, každý 2–3 fotky): čokoládové, čučoriedkové a banánové muffiny, cookies, ovsené sušienky,
    palacinky, ovocné knedle, kysnuté knedle s čučoriedkami, žemľovka, šúľance s makom, lievance, vanilkový tvarohový krém.
    Várka 4 (batch 10, 9 receptov zo sveta): tarte Tatin, clafoutis, citrónový tart, venčeky, profiteroly, crème brûlée,
    pavlova, baklava, churros (citrónový tart má zatiaľ 1 fotku – iný tart sa nenašiel). Stav: 92 hotových, 209 naplánovaných.
    Várka 5 (batch 11–12, pokyn „naplň torty a cukrovinky“): torty Dobošova, red velvet, jahodová, punčová, tres leches,
    Victoria sponge, tiramisu, oblátková; cukrovie pracny, bezé pusinky, marokánky, čokoládová saláma, plnené orechy,
    vosie hniezda, škoricové hviezdičky, išelské. Torty 13 hotových / 26 v pláne, cukrovie 13 / 17 (+ medovník a pod.
    mimo plánu). Opera, Esterházy a citrónová torta s bezé – české weby nemajú kvalitný recept, hľadať v angličtine.
    Várka 6 (batch 13): torty banánová s karamelom, maková s citrónovým krémom, orieškovo-kávová, piškótová s malinovým
    mascarpone, ovocná so želé, smotanová Lotus; banoffee (koláče). Torty 19 hotových / 20 v pláne, cukrovie 13 / 17.
    Jogurtová a tvarohová želatínová torta – zdroje majú len hrnčeky/kelímky, hľadať iný recept.
    Várka 7 (batch 14): cukrovie biele kokosové guľky, kokosové pusinky, florentínske, kokosové rožky v čokoláde,
    marcipánové guľky, orechové kolieska s čokoládovým krémom. Cukrovie 19 / zostáva 11, torty 19 / zostáva 20.
    Zostávajúce torty a cukrovie majú na českých weboch slabé recepty (málo hodnotení, hrnčeky) – ďalší krok je
    hľadať ich na overených anglických weboch a preložiť.
    Várka 8 (batch 15): torty čokoládová bez múky, zmrzlinová malinovo-citrónová, kráľovská citrónová, karamelová
    hodvábna. Spolu v Koláčoch a dezertoch 125 receptov; torty 23 hotových / 16 v pláne, cukrovie 19 / 11.
    Tip na hľadanie: vzory v `dezerty.py` sú niekedy úzke (`^…`) – pri 0 kandidátoch hľadať v `data/urls.json` voľnejšie.
    Várka 9 (batch 16): torty gaštanová (zatiaľ bez fotky – žiadna fotka gaštanovej torty sa nenašla), hrušková s pudingom,
    malinová tvarohová, narodeninová s čokoládovou polevou (drip), pistáciovo-malinová, nugátová. Torty 29 / zostáva 10
    (Esterházy, Opera, kokosová, naked cake, bezé torta, jogurtová, čokoládovo-malinová, marcipánová, grilážová, Spartak),
    cukrovie 19 / zostáva 11 – na českých weboch slabé, treba anglické zdroje (WebSearch) alebo slovenské (Lidl).
    Várka 10 (batch 17): cukrovie orechové medové kocky, lieskovoorieškové koláčiky, mandľové rožky, zázvorové sušienky,
    čokoládové guľky s plnkou. Spolu 136 receptov. Cukrovie 24 / zostáva 6 (pracny so džemom, snehové guľky, plnené
    medovníčky, linecké s čokoládou, šachovnica, ovsené guľky – zdroje bez postupu alebo nejasné množstvá).
    **Hromadný výber (21. 11., majiteľ: „v každej kategórii extrémne málo“):** `tazba.py <priečinok> <podkategória> [max]`
    prejde adresy podľa kľúčových slov a nechá len ★ ≥ 4,2, ≥ 40 hlasov, ≥ 85 % množstiev a fotku ≥ 1000 px. Várka 11
    (batch 18, 13 zákuskov): ovocné košíčky, Mišove rezy, pudingové rezy, kakaová roláda, grófkine rezy, punčové rezy,
    karamelové košíčky, žravé rezy, kokosové rezy s rebarborou, tatranské rezy, nepečená roláda, limetkové tortičky, éclairs.
    Várka 12 (batch 19): tvarohový mazanec, kysnuté makové buchty, buchtičky so šodó, tvarohová vianočka (fotka rakúsky
    Topfenstriezel – vlastná bola nepečené cesto), šľahačkové koláčiky (cukrovie), české tvarohové koláče, litý kysnutý
    koláč, kysnuté jahodové knedle. Výsledky hromadného výberu: scratchpad `taz/tazba_<podkategória>.json` (dočasné).
    Panna cotta: zdroje majú zlé hodnotenie (Vaření 3,3), treba hľadať inde (napr. anglické weby).
    Ďalej podľa plánu: zvyšok priority 1 (svadobné koláčiky, čokoládové a čučoriedkové muffiny, cookies, ovsené sušienky,
    panna cotta – Vaření má zlé hodnotenie, hľadať inde –, palacinky, ovocné a parené knedle, žemľovka, šúľance), potom priorita 2. Na zmazanie (majiteľ, SQL Editor):
    `delete from book_dishes where status = 'quarantine' and category = 'sladke' and notes like '%zmazať%';` – duplicity
    omylom (mramorova_babovka → babovka; z várky 21: ryzovy_nakyp, americke_livance, french_toast, tvarohove_knedle_jahody,
    apple_crumble, ovocne_tiramisu, jablkovy_trifle, bananova_zmrzlina, germknodel – recepty už patria pod jedlá z plánu).
    **Várky 21–23 (21. 11., batch 21–23, len originálne fotky `<id>_o-1.webp`):** sladké jedlá (ryžový nákyp, americké
    lievance, tvarohové knedlíčky, French toast, zemiakové šišky s makom, Germknödel, ovsené lievančeky), dezerty (ovocné
    tiramisu, apple crumble, banánová a jahodová zmrzlina, jablkový trifle, suflé, panna cotta, Eton mess, palacinky
    Suzette, semifreddo, ryžový puding, sorbet), kremrole a kiwi rezy, kysnuté (fašiangové šišky, loupáky, lekvárové buchty),
    koláče (perník, linecký, kefírová buchta, čučoriedkový, makový, apple pie, banánový chlebík), muffiny (citrónové s makom,
    tvarohové, kávové, hruškové) a sušienky (škoricové, fínske ovsené). Várka 24: belgické wafle, svadobné koláčiky, vdolky,
    panettone, rožky s orechovou plnkou, croissanty, krupicová kaša. Spolu 209 receptov. Nový recept dostáva id jedla
    z plánu (`book_dishes`), ak tam už je – inak vzniká duplicita. Rýchle hľadanie podľa adresy: scratchpad
    `hladaj_slug.py "regex" [min_hlasov]` (rovnaké kritériá ako `tazba.py`, aj Toprecepty a Lidl).
    **Lyžice – pravidlo (21. 11., upresnené majiteľom):** podľa originálu. Skratky PL a ČL sa píšu celým slovom
    („polievková lyžica“, „čajová lyžička“), ale ak originál píše slovo (lžíce/lžička, tbsp/tsp…), preloží sa len ako
    „lyžica“/„lyžička“. Všetky lyžice v knihe porovnané s originálom (skript scratchpad `lyz_revert.py`): 89 receptov má
    skratky (hlavne Apetit), ostatné obyčajné slová. Pozor: JSON-LD stránky sa môže líšiť od viditeľného textu – tekvicové
    rezy majú v dátach „lžíce“, na stránke „lžička“; platí viditeľný text. Pri prepočte porcií sa lyžica skloňuje
    (`scaleOrig`, aj s prívlastkom). Lyžica ako náčinie v postupe („lyžicou rozotrite“) ostáva.
    **Kontrola podľa viditeľného textu (21. 11., pokyn majiteľa):** `tools/kniha/sarza4/viditelne.cjs` (prehliadač,
    `innerText` všetkých stránok zdrojov) + `porovnaj_viditelne.py` (suroviny zo skrytých dát vs. viditeľný text). Prvá
    kontrola 219 zdrojov: 4 skutočné chyby – tekvicové rezy (lžíce/lžička) a 3 z Vaření.cz, ktoré v dátach píše 1/3 ako 1/4
    (buchty a české tvarohové koláče: mlieko 1/3 l; ovocné knedle: 1/3 kocky tvarohu) – opravené. Ostatné nálezy sú len iný
    zápis (1/2 = 0,5) alebo zaokrúhlenie stránky (Schwarzwald: na stránke 1,3 l, v dátach autora 1,25 l – ponechané 1,25 l).
    **Množstvá v postupe (22. 11., pokyn majiteľa):** pri prvej zmienke suroviny v kroku sa za slovo doplní jej množstvo
    pre zvolené porcie („múku (1 kg)“, „polovicu cukru (z 200 g)“) – v detaile, vo varení krok za krokom aj pri zdieľaní.
    Text kroku ostáva podľa zdroja, množstvo je zo zoznamu surovín (`stepAmounts` v `kniha.ts`, `leadAmount` v `logic.ts`).
    Nedopĺňa sa, keď číslo už v texte je („s 2 lyžicami mlieka“) alebo nie je jasné, ktorá z rovnakých surovín to je.
    Pokrytie: 1 620 z 2 062 surovín. Výrazy „v robote“ → „v kuchynskom robote“, „rendlík“ → „kastrólik“, „s hákom“ → „s hnetacím hákom“.
    **Potraviny (22. 11.):** 100 nových v `foods.ts` (USDA, alergény EÚ, gramy lyžíc, „skontroluj obal“ pri kupovaných
    výrobkoch); všetky `x_*` v receptoch prepojené – žiadna neznáma surovina, alergény bez „a možno ďalšie“. Jednotka
    `pack` = balenie (gramy z `pack.g`, zaokrúhľuje sa po polovičkách).
    **Varianty jedla – návrh (22. 11.):** https://claude.ai/artifact/Dp2Wv4pxxdjsVQvpxzUS4b – majiteľ ich zamietol, nerobiť.
    **Postupy presne podľa originálu (22. 11., pokyn majiteľa):** predchádzajúce kroky boli prerozprávané a miestami
    dopĺňané (napr. bublanina „kým nie je povrch zlatistý a špajdľa vyjde suchá“) – všetkých 209 sladkých receptov
    preložených nanovo veta po vete z textu stránky (1 297 krokov): žiadne doplnky, poradie a množstvá ako v origináli.
    Vynechané len odkazy na iné články, reklama a osobné príbehy autorov; rady zo stránky („Něco navíc“, „Tip“,
    „Najčastejšie chyby“) sú ako tip pri kroku. Nadpisy krokov len tam, kde ich má stránka (croissanty, Víkendové pečení).
    Zdroj prekladu: `tools/kniha/postupy/*.txt` (riadok = krok, `[Skupina]` = skryté `ingGroup`, `### Nadpis`, `TIP:`),
    `parse.py` z nich robí JSON. Kroky majú skryté `ingGroup` (skupina surovín zdroja), aby sa ukázalo správne množstvo
    (maslo do cesta, nie do drobenky). Časovač kroku (`timerMin`) = jediný čas v kroku do 3 hodín.
    `stepAmounts` navyše: nič pri vymastení formy („vymažte maslom“), pri „vodnom kúpeli“, pri prídavnom mene iného jedla
    („syrovú vrstvu“, „tvarohovú plnku“, „vanilkový puding“ ≠ vanilkový cukor); „všetky suroviny“ použijú skupinu;
    iné číslo v zdroji („15 ml likéru“ zo 105 ml) → neskôr „z 105 ml“. Pokrytie 1 575 z 2 303 surovín.
    **Len profesionálne recepty (23. 11., pokyn majiteľa):** z testovacej DB vymazaných 74 receptov od používateľov
    (Vaření.cz, TopRecepty, Recepty.cz okrem autorov „Redakce“, „F.O.O.D.“, „Recepty“; zo „Recepty“ aj 3 slabé:
    tvarohový krém, tvarohová vianočka, plnené orechy) aj s ich jedlami; zoznam `scratchpad/vymazat.json`.
    Ostali: Apetit (redakcia), Víkendové pečení (cukrárka), Kuchyňa Lidla, Dr. Oetker, Recepty.cz Redakce/F.O.O.D.
    Fotky vymazaných receptov v `public/kniha/v2/*_o-*.webp` ešte ostali v repozitári (upratať).
    **Linka receptov v1 (23. 11.) – postup, ktorý sa opakuje pre každý recept** (`tools/kniha/linka/`):
    1. výber zdroja – len redakčný/profesionálny recept (redakcia, cukrár, testovacia kuchyňa), gramy, teplota a čas,
       vlastná fotka jedla (nie ilustračná z fotobanky); pri viacerých verziách ten s lepším hodnotením a postupom;
    2. `snimok.cjs` – snímok stránky (viditeľný text, fotky; na stránke sa nič neklikne);
    3. `fotky.py` – fotky len z článku receptu, najväčšie rozlíšenie, kontrola veľkosti (≥ 1000 px) a ostrosti;
       `linka.py` vyberie max. 3 (titulná + 2), bez takmer rovnakých záberov → `public/kniha/v2/<id>_p-N.webp`;
       fotky sú len pre testovaciu appku a ako predloha pre budúce vlastné fotky;
    4. `pilot/*.txt` – recept po slovensky presne podľa viditeľného textu (suroviny s množstvami ako v origináli,
       postup veta po vete, rady zo stránky ako tip, `[Skupina]` = skupina surovín pre množstvá v postupe);
    5. `linka.py` – automatické kontroly: potravina existuje, čísla v surovinách aj teploty v postupe sú na stránke,
       skupiny sedia, žiadne české slová, aspoň 1 fotka; až potom riadky do DB (stav published, `verification.pipeline`).
    Pilot: 20 dezertov (bublanina, Sacherova torta, krémeš, venčeky, vanilkové rožky, buchty, palacinky, kokosky,
    ovocné knedle, žemľovka, išlerské tortičky, tiramisu, indiánky, šúľance s makom, bratislavské rožky, tvarohové
    koláče, rakvičky, marokánky, tvarohové knedle s jahodami, medové rezy). Nové potraviny: veka, perník, kakaové maslo, višne.
    **Dávka 2 a kontrola Apetitu (24. 11.):** Apetit zverejňuje aj recepty od používateľov (autor prezývka/e-mail) a
    fotky z fotobánk – vymazaných ďalších 25 receptov (22 od používateľov, 3 s fotkou z Unsplash/Pixabay). `linka.py`
    to teraz kontroluje sama (kredit fotky pod dátumom, „Autor:“, „ilustrační foto“). Pridaných 16 klasík (jogurtový
    koláč s jablkami, hrnčeková buchta, kefírová buchta, linecký koláč, snehové pusinky, panna cotta, crème brûlée,
    rezance s makom, cisársky trhanec, ťahaná štrúdľa, orechová torta, veľkonočný baránok, rebarborový koláč, tvarohový
    dezert, trená bábovka, jablká v župane). Nebrali sa recepty na hotové zmesi z vrecka (Krtkova torta, ryžový nákyp
    Dr. Oetker). V profesionálnych zdrojoch sa nenašli: Pischinger, grilážová torta, Esterházy (stránka zrušená).
    Tipy a upozornenia zo stránky: `TIP:` → políčko „Tip“, `POZOR:` → „Pozor“ (viac riadkov sa spojí). Ručný výber
    fotiek `fotky: 2,3` (keď titulná fotka zo stránky neukazuje samotné jedlo – napr. pusinky na torte).
    Pozor pri importe: kľúč receptu nesmie kolidovať s existujúcim (velkonocny_baranok prepísal mazanec – obnovený
    ako `tvarohovy_mazanec`). Stav: 152 dezertov.
    **Cieľ sladkej kategórie (24. 11., schválil majiteľ):** ~350 receptov vo vrstvách – A) 40 chýbajúcich klasík
    (analýza 125 bežných SK/CZ dezertov vs. katalógy zdrojov), B) obmeny obľúbených (náplne, ovocie), C) zahraničné klasiky
    bežné u nás, D) sezónne (viac vianočného cukrovia, Veľká noc, leto), E) ďalšie cheesecaky (majiteľ chce veľa druhov –
    nemazať ani neobmedzovať). Postup: najprv vrstva A, potom doplniť tenké podkategórie (muffiny 5) na 15–20.
    **Dávka 3 (24. 11., batch 32, `davka3/`, `davka3.json`):** 15 cukrárenských klasík a tort – žĺtkové rezy, žerbó,
    kávové rezy so šľahačkou, snehová kokosová torta, Esterházy rezy, tiramisu torta (Kuchyňa Lidla, slovensky, značky
    Lidla v surovinách vynechané), orechové kocky a smotanová torta s čučoriedkami (Dr. Oetker SK), Harlekýn a Krtkova
    torta na plechu (Apetit redakcia), čokoládové, ovocné a šľahačkové rezy a likérové špičky s Baileys (Víkendové
    pečení), Malakov (nemecký časopis LECKER, 4,0/174 – na Apetite len užívateľský recept). Nenašiel sa profesionálny
    recept s dobrou fotkou: parížske rezy a karamelová torta (Víkendové pečení má dobré recepty, ale fotky len 800 px),
    Pischinger (ani v AT/DE zdrojoch), snehové rezy (Apetit – fotka z fotobanky Image Professionals). Jablkové rezy so
    snehom = už máme `hrabenciny_rezy`. Linka: fotka platí aj na výšku (dlhšia strana ≥ 880 px a ≥ 0,5 Mpx, pomer ≤ 2,2 –
    bannery von), LECKER fotky v 1600 px. Appka: pri pôvodnom počte porcií sa lyžice ukazujú presne ako v origináli
    („3 lyžičky“, predtým sa prepísali na „1 lyžica“); množstvá v krokoch – surovina skupiny, ktorej kroky prídu až
    neskôr, sa v skoršom kroku nepočíta (14 krokov starších receptov sa zmenilo, skontrolované – správnejšie).
    **Dávka 4 (24. 11., batch 33, `davka4/`, `davka4.json`):** 17 receptov – tvarohový mrežovník, trdelník, ovocné
    želé (Dr. Oetker SK), vianočné bobáľky, ryžový nákyp, škubánky, lokše, tvarohové šišky (Kuchyňa Lidla), marhuľový
    koláč s drobenkou, cuketová buchta, prošívaná deka, kakaové orechy, škoricovo-mandľové hviezdičky, pudingový pohár,
    lekvárové taštičky, zemiakové knedle so slivkami (Apetit redakcia), parížske rožky (Víkendové pečení). Nové jedlo
    v `foods.ts`: cuketa. Nenašlo sa: pudingový koláč (Oetker „pudingový koláč“ je bezlepkový tvarohový, Apetit od
    používateľa), valašské frgále (Apetit – fotka Shutterstock, Oetker len variant s whisky džemom a chybou v postupe),
    grilážky (Lidl – fotka 653 px), orechové/kakaové guľky (len Oetker z hotových výrobkov; rumové guľky máme).
    Lyžice pri pôvodnom počte porcií: zlomok sa len prepíše znakom („1/2 polievkovej lyžice“ → „½ polievkovej lyžice“),
    jednotka ostane. Stav: 184 sladkých receptov.
    **Dávka 5 (24. 11., batch 34, `davka5/`, `davka5.json`):** majiteľ povolil menšie fotky, ak je recept a postup
    kvalitný (`male_fotky: ano` – aspoň 600 px, stále ostrá, nie banner ani fotobanka). Pridané parížske rezy a karamelová
    torta (Víkendové pečení, fotky 800 px), grilážky (Lidl, 653 px) a 9 muffinov (banánové, čučoriedkové, mrkvové,
    višňové, jablkové s orechmi, kakaové s malinami, mramorované, tekvicové, kokosovo-ovocné) – muffinov je 14.
    Nová opačná kontrola `overit.py`: každé číslo zo surovín a postupu na stránke musí byť aj v našom recepte
    (odhalí vynechanú surovinu, čas, teplotu); odkazy na články, obsah článku a počty komentárov preskočí.
    Dávky 3–5 prešli bez skutočného rozdielu. Stav: 196 sladkých receptov.
    **Dávka 6 a prepracovaná kontrola (24. 11., batch 35, `davka6/`, `davka6.json`):** majiteľ chce väčšie dávky a dôkladnú
    kontrolu zhody s originálom. Postup linky teraz: `navrh.py` (návrh zo slovenskej stránky Lidl/Oetker SK – suroviny a postup
    doslova, potravina/množstvo/jednotka odhadom, značky Lidla preč) → ručná kontrola každého receptu → `linka.py` → `overit.py`
    → náhľad množstiev pri krokoch → import. `overit.py` hlási: (1) suroviny po riadkoch – každý riadok stránky s číslom
    a jednotkou má pár u nás a naopak, počet surovín; (2) slovenský zdroj – každá veta postupu stránky je u nás takmer doslova
    (vynechaná/zmenená veta), preložený – všetky čísla a dĺžka postupu; (3) porcie, čas, náročnosť, hodnotenie, hlasy.
    Pomôcky („Potrebujeme“ na Lidli, pomôcky medzi prísadami Oetkera) linka preberá doslova do `tools` (v appke „Potrebujete“);
    doplnené aj 24 receptom z dávok 3–5. Pridaných 33 receptov: štrúdle a záviny (tvarohová, orechová, makovo-višňová,
    kakaový, makový so slivkami), bublaniny (ovocná, kakaová s višňami, s broskyňami a tvarohom, mramorová), buchty (tvarohové,
    marhuľové, trhané), 7 bábovok, 8 cheesecakov, 5 druhov cukrovia. Vyradené: slivkové buchty s makom (Oetker – z hotovej
    zmesi „Buchty Dr. Oetker“), makové srdiečka (nezvyčajné múky), mandľové
    hviezdičky (chyba na stránke „10,5 bielka“, hodnotenie 2/5). Množstvá v krokoch: tuk aj za slovom („do maslom vymazanej
    formy“), vajcia po skoršom žĺtku ako časť („z 2 ks“), „všetky ingrediencie“ ako všetky suroviny skupiny (nie „suché“).
    Stav: 229 sladkých receptov.
    **Dávka 7 (24. 11., batch 36, `davka7/`):** 33 sladkých jedál a dezertov – palacinky (3-2-1, japonské, zapekané), lievance,
    kysnuté knedle, pirohy (lekvárové, tvarohové), churros, 2 žemľovky, tvarohové šúľance, nákyp so pšenom, tvarohový trhanec,
    rumové šišky, flameri, crumble, makový a karamelový puding, 2 panna cotty, 3 tiramisu, semifreddo, 2 domáce zmrzliny,
    krémy (smotanovo-vanilkový, višňový, mascarpone s amaretti), pohár Hruška Heléne, zmrzlinový pohár, 2 mousse. Vyradené
    pre hotovú zmes Dr. Oetkera: makové palacinky, palacinková torta, palacinky s vanilkovým krémom („Palacinky Dr. Oetker“),
    pomarančové lievance („Lievance“), malinová zmrzlina („zmes na náplň“), jahodové trifle („Jahodová náplň“), jablkové
    lievance (instantná kaša); ďalej kakaový puding (z avokáda) a lemon curd Oetkera (bez vajec, 3/5). Nové potraviny:
    pšeno, vianočka, smotanová zmrzlina, biele víno. Opravy: „6 šálok espressa“ sa neprepočíta na 1,5 l; „amaretti“ nie je
    amaretto; „čokoládové vajíčka“ nie sú vajcia; „k pistáciovému krému“ nie sú pistácie; párovanie surovín Oetkera
    rozlišuje jednotku od slova („4 misky“ nie je surovina, „plechovka“ nie je plech). Menšia fotka od 550 px.
    Stav: 262 sladkých receptov.
    **Dávka 8 (24. 11., batch 37, `davka8/`):** 37 receptov vianočného a veľkonočného pečiva – medvedie labky, orechové rožky,
    košíčky, mušle, slimáky, trojhránky, obláčiky, kôpky, štangličky, mozartove košíčky, makrónky, cantuccini, 3 druhy perníčkov,
    americké cookies, kokosové a medovo-orechové guľôčky, rafaelo, bratislavské makové rožteky, 5 lineckých (snehový venček,
    smotanové a kávové kolieska, orechové tyčinky, vajíčka), makovo-medové kocky, nugátové hviezdy, špekulatius, anízové
    sušienky, citrónové srdiečka, veľkonočný mazanec, veniec, judáše, vrkoč, tvarohové zajačiky, vianočný veniec z bezé,
    višňovo-tvarohové kocky. Vyradené pre hotovú zmes: škoricové srdiečka („Buchty“) a vianočný perník („Perník“).
    Opravy: „kávou“ v kréme je rozpustná káva skupiny, nie kávové zrná na ozdobu (prívlastok nájdený priamo v zmienke
    sa ráta len celý); kontrola Oetkera vynecháva osamotené číslo pred nadpisom skupiny a pomôcky (pečiatka, koliesko
    na vykrajovanie); „Doba sušenia“ sa pripája ku kroku ako „Doba pečenia“. Stav: 299 sladkých receptov.
    **Dávka 9 (24. 11., batch 38, `davka9/`, všetko Kuchyňa Lidla):** 49 receptov – 18 tort (čokoládová s jahodami,
    tvarohovo-čokoládová, makovo-višňová, španielska pomarančová, narodeninová, hroznová, čokoládovo-orechová,
    smotanovo-višňová, čokoládovo-malinová, pomarančová bezé, ananásovo-kokosová, red velvet, jablková s karamelom,
    mandľová s mascarpone, citrónová s makom, gaštanová s višňami v rume, tarta de Santiago, piškótová s mangom),
    12 cheesecakov, mille-feuilles, 2 éclairs, jogurtový a medový krémeš, veterníky, deluxe tortičky, tartaletky, 3 tarty,
    4 rolády, 2 brownies, citrónové cupcakes, mrkvový koláč. Vyradené: kávová roláda (stránka uvádza ilustračnú fotku),
    čajová roláda (na fotke reklamný banner), cremeschnitt (lístkové cesto „podľa iného receptu“ – postup by bol neúplný).
    Generátor `navrh.py`: ďalšie značky Lidla (Harvin, Green Grocer's, Goldessa, McEnnedy, Toppo…), podnadpisy „Na ozdobu“
    ako skupina, krátky prvý krok za pomôckami sa už nestratí, krok rozdelený na dva riadky (končí čiarkou) sa spojí;
    `overit.py` vynecháva pomôcky aj pri „Potrebujeme:“ a neprehliadne krok bez bodky na konci. Kroky: „zvyšok
    smotanového krému“ nie je zvyšok smotany, zmienka suroviny za „všetky suroviny“ v tom istom kroku sa už neráta,
    „jahôd“ sú jahody. Stav: 348 sladkých receptov – cieľ ~350 splnený.
    **Vzhľad a kontrola (25. 11.):** nadpisy častí receptu (Korpus, Krém…) väčšie s farebným pruhom v surovinách aj
    v postupe; v postupe je surovina zo zoznamu jemne podfarbená spolu s množstvom (aj keď je číslo v texte), množstvá
    s jednotkou farebne namiesto tučného písma; pevné ikony potravín (`FOOD_EMOJI`). Hľadanie počas písania s počtom
    výsledkov, jednotný zápis času, cena „/ recept“ pri receptoch na 1 kus, „Lacné jedlá“ len so známou cenou.
    **Prísna kontrola 157 starších receptov** proti stránkam (Apetit, Recepty.cz, VP, Oetker, Lidl): opravených 36
    receptov – prepočty jednotiek, ktoré na stránke nie sú (hrnčeky → g, 2 kelímky → 500 ml, 1,3 l → 1250 ml), delené
    a zlúčené riadky s vlastnými skupinami (banánová, jahodová torta, kokosové rezy), dvakrát započítané žĺtky
    (semifreddo) a vajcia (tatranské rezy), chýbajúce množstvá (baklava, makové buchty), suroviny navyše z postupu;
    čas, porcie a hodnotenia podľa stránky. Zaradenie potravín: mandle a lieskové oriešky neboli vlašské orechy, rumová
    aróma nebol rum, višne neboli čerešne, mandľový nápoj (nová potravina, alergén orechy). Redakčné rady pod receptami
    (napr. „5 krokov k dokonalému piškótu“) sme neprevzali – kroky receptov sedia.
    **Kalórie a alergény:** hmotnosť kusu pri droždí, tvarohu, lístkovom ceste, fondáne, sušienkach, želatíne a i.;
    „balenie“ sa ráta podľa hmotnosti balenia (aj v ml); potraviny bez údaja o alergénoch (chlieb, džem, droždie…)
    doplnené a appka ich inak ukáže ako neznáme. Sezamové semienka a mandľové mlieko s alergénom.
    **Ceny (25. 11., pokyn majiteľa):** cena receptu sa ukáže, len keď poznáme cenu aspoň 90 % riadkov surovín
    (`PRICE_COVERAGE` v `logic.ts`, riadok bez množstva sa ráta ako bez ceny); inak „cena neznáma“. Pri receptoch na
    1 kus (koláč, torta) „/ recept“ namiesto „/ porcia“. Čokoládové muffiny: fotka zo stránky ukazovala ruže – skrytá.
    **Kontrola „presne ako na stránke“ (25. 11., výhrada majiteľa, že kontrola bola slabá):** `struktura.cjs` číta
    zo stránky skupiny, riadky surovín, kroky, tipy a fotky (aj názvy skupín Recepty.cz – priamy text položky);
    `presne.py` porovná počty skupín/riadkov/krokov, čísla v krokoch, tipy, fotku (dhash) a teraz aj **slová v každom
    riadku surovín** (`slovnik.py`: každé slovo nášho riadku musí mať náprotivok na stránke a naopak, CZ→SK kmene,
    značky Lidla sa nevyžadujú). Výsledok opráv v testovacej DB: 122 receptov má poradie a skupiny surovín podľa
    stránky (vymyslené skupiny „Korpus/Náplň/Poleva“ tam, kde stránka žiadne nemá, zmizli; preklepnuté skupiny –
    karamelové veterníky, orechový závin, citrónová roláda – opravené), ~140 riadkov surovín prepísaných presne podľa
    stránky (doplnené „dá sa nahradiť…“, „môže byť aj menej“, „prepláchnuté“; zmazané vymyslené „studeného“,
    „na pečenie“, „lúpané mandle“, „ríbezľový džem“, „6 lineckých koliesok“), rozdelené riadky spojené („1 vajce +
    1 žĺtok“, punčová torta), surovina navyše zmazaná (ovocie v mini cheesecakoch), 19 chýbajúcich tipov zo stránky
    preložených a doplnených, tipy v limetkovom tarte presunuté z krokov ku krokom. Nahrané cez `_upload_steps`
    (fx3/fx4/fx5). **Zostáva:** rozdiely v počte krokov (stránka vs. my – pri niektorých receptoch sme dlhý krok
    rozdelili alebo spojili; väčšina hlásení sú bloky tipov alebo úvodné vety stránky) a slovné upozornenia, ktoré sú len
    voľnejší preklad (posúdené ručne, ostávajú). Fotky 4 slaných receptov (guláš, kulajda, konfitovaná kačica,
    kapustnica) neboli zo stránky receptu – nahradené hlavnou fotkou stránky, ďalšie fotky (-2, -3) zmazané,
    `image_count` = 1. Pavlova a veľkonočný baránok: doplnené tipy zo stránky.
    **Okno pridávania – posúvanie zoznamu s klávesnicou (26. 11., snímka majiteľa z iPhonu):** zoznam v okne nad
    klávesnicou sa na iPhone nedal posúvať. Posúvaný prvok (`.aw-body`) už nie je vnútri prvku s maskou ani
    s rozmazaným sklom (maska je na obale `.aw-list`, sklo na vrstve `.aw-bg`), zoznam má výslovne `touch-action: pan-y`,
    okno `auto` a len dok s bublinami `pan-x` (potiahnutie nadol zavrie). Test `testy/pridavanie.cjs` posúva zoznam
    skutočným dotykom prsta (predtým len JavaScriptom, preto chybu neodhalil). V Chromiu prechádza; na iPhone overí majiteľ.
    **Druhá snímka (26. 11.): stále nefungovalo** – iPhone ťahom prsta posúval celú viditeľnú plochu (okno ušlo hore,
    pod ním vykukol zoznam), nie zoznam v okne. Počas písania sa preto `touchmove` na dokumente zastaví všade okrem
    zoznamu v okne (zvisle, keď sa nezmestí) a radu bublín (vodorovne); zoznam sa pri dotyku odsunie o 1 px od kraja,
    aby ťah na konci neprešiel na plochu. Test: ťah po hlavičke zastavený, v zozname nie; potiahnutie doku nadol zavrie.
    **Tretia správa (26. 11.): „zoznam je pevný, posúva sa niečo na pozadí“** – iPhone dotyk do zoznamu v okne nepustí.
    Počas písania preto zoznam posúva appka sama: podľa polohy prsta na obrazovke (nie podľa prvku pod prstom), s dobehom
    po pustení; prehliadač počas písania neposúva nič (výnimka: vodorovný rad bublín). Potiahnutie riadku ±1 a potiahnutie
    doku nadol fungujú ďalej (test). Na iPhone overí majiteľ.
    **Kontrola kategórie Koláče a dezerty (26. 11.):** preradené baklava → zákusky, palacinky Suzette → sladké jedlá,
    tvarohový mazanec (bez droždia) → koláče a rezy, americké cookies, makrónky a cantuccini → muffiny a sušienky;
    kuchyňa „Česko a Slovensko“ zjednotená na „Česko · Slovensko“ (40 receptov). Návrh novej štruktúry kategórií
    (typ jedla → podkategória, ostatné ako filtre) čaká na schválenie majiteľa – pozri správu z 26. 11.
    **Kroky presne po odsekoch stránky (26. 11.):** 25 receptov malo kroky inak rozdelené (napr. baklava 5 → 2, Žerbó rezy
    8 → 4, karamelové veterníky 14 → 9) – vety sa zarovnali na odseky stránky podľa slov (CZ→SK) a čísel, text aj tipy
    ostali slovo po slove rovnaké (overené), zachované časovače, nadpisy častí a `src`. Laskonky: „krok“ so zoznamom
    pomôcok zmazaný (pomôcky sú v `tools`). Doplnené chýbajúce vety/tipy zo stránky: panettone (10 – 15 minút),
    tekvicové rezy (krájač), makové tortičky, parížske rezy, vanilkový cheesecake (záverečná veta), tres leches,
    croissanty, svadobné koláčiky (4 plnky), tvarohový mazanec, pudingové rezy; tekvicové muffiny – vymyslený zoznam
    surovín v kroku nahradený textom stránky. Opravené skupiny: perníkové rezy („?NA DOKONČENÍ“), mini cheesecaky,
    tiramisu, recepty z recepty.cz (skupiny sa čítajú z textu položky). `presne.py` teraz: kroky Lidla z viditeľného
    textu, skupiny Oetkera z textu, rady/tipy/odkazy na video či Instagram nie sú kroky, redakčné rady s otázkou
    v nadpise sa nehlásia (neprevzaté podľa rozhodnutia), porovnanie slov v každom kroku. **Zostáva (posúdené):**
    povidlové buchty (článok o kysnutom ceste pod receptom – redakčná rada), marhuľový koláč a šľahačkové rezy (odsek
    stránky máme ako tip), kokosové muffiny (pod-skupiny polevy), tvarohové koláče a kávové linecké kolieska
    („Příprava koláčů“/„Ešte budeme potrebovať“ sú na stránke riadky v zozname), slovné hlásenia = voľnejší preklad.
    **Nová štruktúra kategórií (26. 11., schválené „poďme na implementáciu“):** kategória = typ jedla, podkategória = druh
    v ňom, všetko ostatné (mäso, kuchyňa, čas, cena, pre deti) sú filtre. 12 kategórií: Polievky, Mäso, Hydina, Ryby a morské
    plody, Cestoviny, Ryža a obilniny, Halušky/pirohy/knedle, Bezmäsité jedlá, Šaláty, Pizza a slané pečivo, Raňajky, Koláče
    a dezerty (45 podkategórií). Jediný zoznam je `src/features/recipes/catalog.ts` (`TAXONOMY`); v DB rovnaký zoznam
    vo funkcii `recipe_subcategory_ok` (migrácia `…047_recipe_taxonomy`, obmedzenia na `book_recipes` aj `recipes`) –
    test `catalog.test.ts` zlyhá, ak sa líšia, alebo ak chýba slovenský/anglický názov. Kategória sa na úvode ukáže od
    6 receptov (`MIN_SHOW`), aby prázdne nepôsobili nedokončene. Staré „Hlavné jedlá“ sa preradia podľa mäsa
    (kuracie → Hydina, ryby → Ryby, bez mäsa → Bezmäsité, inak Mäso) – v DB, v appke aj v `recipe-ai` (v8, nový zoznam
    kategórií v pokynoch pre AI).
    **Polievky – dávka 1 (26. 11., `tools/kniha/linka/davka10`, batch 39):** 22 klasík z Kuchyne Lidla (slovenské stránky,
    bez prekladu): vývary 2 (hovädzí so špikovými knedličkami, morčací s rezancami), krémové 11 (karfiolová, tekvicová,
    mrkvová, paradajková, šampiňónová, cesnaková, pórová, zelerová, zemiaková, bryndzová v bochníku), zeleninové 3 (cesnačka,
    babičkina zeleninová, hŕstková), mäsové 7 (kuracia so zeleninou, frankfurtská, držková, gulášová s fazuľou a klobásou,
    fazuľová s bravčovým, šošovicová s klobásou, zeleninová s mäsovými knedličkami). S kulajdou a kapustnicou je v appke
    24 polievok – dlaždica Polievky sa ukáže (od 6). Vyradené: „moderné“ verzie (hrášková s batatom a kokosovým mliekom,
    kôprová s kokosovým mliekom, rybacia s krevetami a feniklom), duplicity (4× cesnaková, 2× karfiolová, 2× paradajková,
    2× fazuľová, 2× šošovicová, kapustnica s ovarom) a polievka zo sušených húb (na fotke reklamný pruh). Kurací vývar
    Lidl nemá (článok len s videom) → dávka 2 z českých zdrojov spolu s klasickou hráškovou, kôprovou a rybacou.
    5 receptov má fotku 653–800 px (`male_fotky`, pravidlo majiteľa z 24. 11.). 24 nových potravín v `foods.ts` (karfiol,
    pór, kaleráb, batat, držky, hŕstková zmes, polievkové rezance…, hodnoty USDA, alergény). Mäso pri polievke na kuracom
    vývare = kuracie (filter „bez mäsa“ nesmie ukázať polievku na mäsovom vývare). Kontroly: linka, overit, presne = 0 chýb
    (značky Lidla Cornfarm/Rivercote/Slovenskô/Luccese a reklama „Pozri našu ponuku…“ doplnené do nástrojov).
    Oprava po prvom pohľade v appke: polievky mali typ výťažku „kusy“ (ako koláče) → appka písala „Koľko upiecť … nie časy
    pečenia“. Polievky majú teraz `scale = free` (porcie ½–2×), `navrh.py` dáva „free“ všetkému okrem sladkého a nápis
    „Koľko upiecť“ sa ukáže len pri pečení (forma/kusy).
    **Polievky – dávka 2 (26. 11., `tools/kniha/linka/davka11`, batch 40, pokyn majiteľa „extrémny pozor na správne
    okopírovanie“):** 13 klasík z Apetitu (redakcia, vlastné fotky 1600 px), preklad z češtiny riadok po riadku: vývary 3
    (najjednoduchší kurací, slepačia s rezancami, kurací s pečeňovými knedličkami), krémové 2 (hrášková, brokolicová),
    zeleninové 5 (poctivá zemiaková s hubami = bramboračka, hrachová, hubová, rascová s droždiovými knedličkami, kapustová
    z kyslej kapusty), mäsové 3 (vianočná rybacia z kapra, gulášová, fazuľková s klobásou). Spolu 37 polievok. Vyradené:
    recepty používateľov (kôprová „Marcela“, kôprovka „jance“, valašská kyselica „colin“), karfiolová (fotka Pixabay),
    „koprovka s vajíčkom“ (je to omáčka). Kôprová polievka od redakcie Apetitu nie je → ďalšia dávka z iného zdroja.
    Kontrola: každý riadok surovín ručne vedľa originálu (počet, poradie, čísla, poznámky), linka/overit/presne = 0 chýb
    pred aj po importe. Náročnosť Apetitu: „Velmi snadné“ aj „Snadné“ = 1 (ako v dezertoch). Nástroje: slovník CZ→SK
    doplnený (houby, zelí, kuličky, petrželka = petržlenová vňať…), `presne.py` nájde nadpis rady „NĚCO NAVÍC“/„Tajemství…“,
    ktorý štruktúra stratí, `overit.py` berie rámček „Tajemství…“ ako súčasť receptu. Regresia na celej knihe dezertov:
    žiadne nové hlásenie (jedno falošné ubudlo). 9 nových potravín (sliepka, kuracia pečeň, čedar, suchý hrach…).
    Množstvá, ktoré appka sama dopĺňa do postupu (`stepAmounts`): „hubový vývar“ už nedostane množstvo vývaru (prídavné
    meno od inej suroviny), „uvarenú zeleninu vyhoďte“ ani „divoké korenie“ (zmes) nedostanú číslo. Porovnanie všetkých
    2 002 krokov 388 receptov pred a po: zmenili sa len tieto 4 miesta. Nadpis „Tajomstvo…“ spojený s prvým tipom.
    **Polievky – dávka 3 (26. 11., `tools/kniha/linka/davka12`, batch 41, pokyn „čo najviac polievok“):** 84 polievok –
    všetky zvyšné polievky Kuchyne Lidla (slovenské, bez prekladu; obmeny, zahraničné, studené), okrem ovocných/sladkých a
    jednej s reklamným pruhom na fotke. Spolu 121 polievok (cieľ 120 splnený): krémové 42+, mäsové 20+, zeleninové 19+,
    vývary 3+. Kontroly linka/overit/presne = 0 chýb pred aj po importe. Chyba odhalená kontrolou a opravená pred importom:
    automatické spájanie prerušených viet spájalo aj riadky surovín s nadpisom skupiny (13 receptov) → spája sa len postup.
    Podkategória: rozmixovaná = krémové, s mäsom/rybou = mäsové, „vývar“ v názve = vývary. Mäso: králik = „kuracie“
    (filter nemá králika), polievka na kuracom/hovädzom vývare = to mäso. 23 receptov s menšou fotkou (`male_fotky`).
    ~50 nových potravín (králik, tofu, sójová omáčka, cícer, špargľa, pstruh, morské plody, kel, rukola, koriander…).
    Množstvá v postupe (`stepAmounts`/`leadAmount`): „2 000 ml“ = celé číslo (bolo „2 ks“), jednotka „hlávka/hlavička“,
    prídavné meno „-ový“, ktoré nie je v riadku suroviny („repkovom oleji“ pri červenej repe) nie je zmienka tej suroviny.
    Porovnanie 2 290 krokov 472 receptov pred/po: 13 zmien, všetky zlepšenie (napr. „orieškami (50 g) v čokoláde“).
    **Polievky – dávka 4 (26. 11., `davka13`, batch 42):** 15 zahraničných a regionálnych klasík z Apetitu (redakcia, vlastné
    fotky), preklad riadok po riadku: krémová hubová, kuracia s knedličkami, valašská kyselica, vyprosťovacia a poľská horská
    zelňačka, žurek, halászlé, nórska rybacia, pho bo, tom kha kai, toskánska paradajkovo-chlebová, stracciatella, talianska
    svadobná, pasulj, grécka kuracia s citrónom. Spolu **136 polievok**. Vyradené: 12 kandidátov (recepty používateľov,
    fotky Shutterstock/Pexels/Wikimedia/Olive Magazine, komerčná prezentácia, duplicity) a hovädzí vývar s pečeňovými
    knedličkami (štruktúra stránky stráca odseky). Kontroly 0 chýb okrem 2 posúdených: halászlé – vynechaný redakčný článok
    „Vianoce v Maďarsku“ (dĺžka 0,66×), toskánska – tip „A čo ešte vyskúšať…“ zo stránky (dĺžka 1,56×). „(viz Něco navíc)“
    je preložené ako „(pozri Tip)“, lebo appka rámček ukazuje ako Tip. Kuchyňa zahraničných polievok podľa krajiny (aj pri
    dávke 3: Francúzsko, Taliansko, Thajsko, Bulharsko, Ázia). `presne.py` neberie „ZAJÍMAVOSTI“ (článok) ako krok,
    `overit.py` počíta text pod samostatným nadpisom „NĚCO NAVÍC“. Množstvá v postupe: jednotka „hrsť“ (bolo „1 ks“, 24
    krokov), „chilli papričkou“ už nedostane množstvo červenej papriky; porovnanie 2 355 krokov 487 receptov – 25 zmien,
    všetky zlepšenie (prvé verzie pravidla mali zhoršenia pri „práškom do pečiva“ a „citróna“ – opravené pred commitom).
    **Polievky – dávka 5, chýbajúce klasiky (26. 11., `davka14`, batch 43, pokyn majiteľa):** krkonošské kyselo, krémový
    demikát, ukrajinský boršč, gazpacho, japonská miso s wakame (autorka Hanka Zemanová – profesionálka, nie redakcia; ostatné
    redakcia Apetitu). Spolu **141 polievok**. Kôprová polievka: české „koprovka“ je vždy kôprová omáčka (Apetit aj recepty.cz),
    polievka je len od používateľov (recepty.cz „Markiis“, „David Cwik“) a Dr. Oetker ju nemá → v knihe ostáva kôprová z Lidla
    (s kokosovým mliekom). Kontroly 0 chýb okrem posúdenej výnimky: kyselo má aj „Recepty na kvások“ zo stránky (dĺžka 2,51×,
    overit ich na strane stránky nepočíta). Kontrola celej kategórie (136 v DB pred dávkou 5) presne.py: 134 OK + 2 posúdené.
    Slovník kontroly: druhé porovnanie kroku (naše slová → stránka) teraz používa ekvivalenty CZ↔SK oboma smermi (predtým len
    jedným, gazpacho krok 2 hlásil 0,44 pri správnom preklade); dezerty: 5 hlásení ubudlo, žiadne nepribudlo. Množstvá v postupe:
    „miso“ už nezodpovedá „miske“ (SAID). Kuchyňa: Ukrajina, Španielsko, Japonsko.
    **Mäso – dávka 1 (26. 11., `davka15`, batch 44):** 57 klasík z Kuchyne Lidla (slovenské, bez prekladu): hovädzie 15
    (sviečková, falošná sviečková, guláše, znojemský, roštenka, stroganov, tatarský biftek…), bravčové 23 (segedín, kolená,
    rebierka, krkovička, bratislavské pliecko, vrabec, černohorský a pavlišovský rezeň, perkelt…), mleté 12 (sekaná, fašírky,
    čevapčiči, musaka, chilli con carne, burgre, kelové závitky…), jahňacie a zverina 7. Kategória Mäso má 59 receptov
    (2 staršie). Vyradený steak zo sviečkovice (reklamný pruh na fotke). Lidl `hovadzi_gulas` importovaný ako
    `hovadzi_gulas_klasicky` (staršie `hovadzi_gulas` = iný recept v tlakovom hrnci). Mäso vo filtri: diviak = bravčové,
    jeleň a jahňa = hovädzie (filter nemá zverinu/jahňacie – na rozhodnutie majiteľa). Kontroly 0 chýb okrem 2 posúdených
    (bratislavské pliecko – „Ešte budeme potrebovať“ zo stránky, ktoré štruktúra nevidí; guláš z diviaka – nadpis
    „Karlovarské knedle:“ vnútri zoznamu). Opravy: nadpisy skupín, ktoré návrh dal medzi suroviny (3 recepty), vynechaný
    riadok „Coleslaw šalát“. **Chyby v priradení potravín aj v starších dávkach** (kontrola zhody textu ich nevidí): zemiakový
    škrob → zemiaky, polohrubá múka → hrubá, „1 liter/1,5 litra“ → 1 ks; opravené v 6 polievkach v DB + pravidlá. Úplná kontrola
    priradenia všetkých 141 polievok (pravidlá vs DB): ďalšie 4 opravy (celé korenie, hovädzie predné ×3, surové rebierka).
    ~20 nových potravín (sviečkovica, hovädzie predné, roštenka, mleté hovädzie, rebierka, koleno, panenka, kotleta, pečeň,
    jelenie, diviak, jahňacie, šunka, škvarky, špecle, pohánka, červená kapusta, kapary, ľadový šalát). Množstvá v postupe:
    „1 a ½ lyžičky“ (bolo „1 ks“), zlomok pred slovom („¼ lyžičkou“) je zadané množstvo, „po ¼ pridávame“ nie;
    porovnanie 2 635 krokov 549 receptov – 11 zmien, všetky zlepšenie.
    Čevapčiči: stránka Lidla uvádza „4 min“ a „60 porcií“ (500 g mäsa) – chyba zdroja; čas sa neukazuje (ako keď ho stránka
    neuvádza, inak by recept padol medzi rýchle), porcie ostávajú podľa stránky – na rozhodnutie majiteľa.
    **Mäso – dávka 2 (26. 11., `davka16`, batch 45):** 28 klasík z Apetitu (redakcia, preklad z češtiny) a Recepty.cz
    (Redakce): hovädzie 10 (koprová omáčka s hovädzím, pravý viedenský rezeň, španielsky vtáčik, boeuf bourguignon,
    klasická a znojemská pečienka, rostbíf, maďarský perkelt, ossobuco), bravčové 13 (vyprážané rezne, bravčová pečienka
    s knedľou a kapustou, pečienka v mlieku, na horčici, francúzske ragú, kotlety ×2, rebierka na pive, souvlaki,
    medailónky s camembertom, plnená panenka), mleté 3 (plnené papriky, švédske guľky, hovädzie ragú), jahňacie a zverina 4.
    Mäso má 87 receptov. Vyradené: steak s korenistou omáčkou (postup odkazuje na iný recept), karbonátky a pastiersky koláč
    (fotky z fotobanky Pixabay/Image Professionals), údené s hrachovou kašou (stránka neuvádza porcie), detská paradajková
    omáčka (bez mäsa). Teľacie mäso = hovädzie, srnčie = jelenie. Nové potraviny: teľacie, pesto, gnocchi.
    Kontroly: 0 chýb okrem 2 posúdených (rebierka – vynechaná reklama na pivo pod receptom; klasická pečienka – rámček
    „Pečeně z hrnce“ prevzatý ako tip, kontrola ho nevidí ako súčasť stránky). `overit.py` berie aj rámčeky rád
    „TIPY & TRIKY“, „PRO DOKONALÝ VÝSLEDEK“, „Tipy redakce“; slovník +25 dvojíc CZ→SK. Množstvá v postupe: krok pred
    krokmi skupiny berie surovinu z hlavného zoznamu („krkovičku osoľte“ nie je soľ do knedlí), worcester ≠ „pripravená
    omáčka“, jednotka „hláv“; porovnanie 2 815 krokov 577 receptov – ~35 zmien, všetky ručne prejdené ako zlepšenie
    (doplnené množstvá, kde sa doteraz pre dve rovnaké potraviny v rôznych skupinách nezobrazilo nič).
    Časovač kroku (`linka.py timer`): „1 a 1/2 hodiny“ dávalo 120 min (čítalo „2 hodiny“) – teraz 90; rozumie aj „1,5 hodiny“
    a čas slovom („pol hodiny“, „štvrť hodiny“, „hodinu“) ráta ako ďalší čas (dva časy v kroku = bez časovača). V DB opravené
    3 kroky dávky 45; staršie recepty majú časovače z predchádzajúcej logiky a ostali (~50 rozdielov, väčšinou kroky s dvoma
    časmi). **Rozhodnutie majiteľa (26. 11.): nezjednocovať – každý čas úkonu ukázať zvlášť.** Appka preto berie časy priamo
    z textu kroku (`stepTimers` v `logic.ts`): „nechajte hodinu kysnúť … 20 minút dokysnúť“ = dva časovače „1 h · kysnúť“
    a „20 min · dokysnúť“; zlomky („1 a 1/2 hodiny“), rozpätie (dolná hranica), číslovky slovom („tri až štyri minúty“),
    „hodinu a štvrť“, „pol hodiny“; čas v podmienke („Ak šľaháte ručne…“) sa vynecháva. Uložený `timerMin` ostáva len
    pre kroky bez času v texte (vlastné recepty). Recept ukazuje všetky časy kroku, varenie krok za krokom má pri kroku
    toľko časovačov, koľko úkonov s časom (každý beží zvlášť, aj na pozadí pri inom kroku).
    **Zverina (26. 11., pokyn majiteľa):** nový druh mäsa vo filtri „Zverina“ (`meat = 'zverina'`, migrácia
    `…048_meat_zverina`, nasadená v testovacej DB): 6 receptov s jelením a diviačím mäsom preradených; hľadanie rozumie
    „zverina/divina“. Jahňacie ostáva pod hovädzím (len zverina podľa pokynu). Funkcia `recipe-ai` má „zverina“ v kóde,
    **ešte nie je nasadená** (v testovacej je stále v8 – nasadiť spolu s ďalšou zmenou funkcie).
    **„Robot“ → „kuchynský robot“ (26. 11., pokyn majiteľa):** 21 receptov v testovacej DB („v robote“, „do robota“,
    „v robotovi“) aj zdrojové `davka*/*.txt`; pravidlo v `POSTUP.md`.
    **Mäso – dávka 3 (26. 11., `davka17`, batch 46):** 53 receptov Kuchyne Lidla od šéfkuchárov (Marcel Ihnačák, Roman
    Paulus): bravčové 28 (živánske rebrá, líčka na víne, bigos, frikasé, ragú na pive/smotane, krkovička na tmavom pive,
    bôčik s dusenou kapustou, piccata…), hovädzie 12 (falošná sviečková s paradajkovou, kôprová s falošnou sviečkovou,
    držky na milánsky spôsob, nožina na pive, steak s hubovou omáčkou…), mleté 7 (polpete, fašírky s fetou, plnená
    sekaná roláda, šošovicový prívarok s fašírkou, špecle s mletým mäsom…), jahňacie 3 a zverina 3. **Mäso má 140 receptov.**
    13 receptov s menšou fotkou (600–880 px, pravidlo majiteľa 24. 11.). Kontroly 0 chýb okrem 1 posúdeného (jelenie
    stehno na víne – nadpis skupiny je len názov receptu, podľa pravidiel nie je skupina). Opravy pri ručnej kontrole:
    značky Lidla v surovinách (Baroni, Chira, Duc de Coeur, Argus, Faxe, Primadona…, doplnené do `navrh.py`), eidam
    priradený ako plesňový syr, vínny ocot ako víno, jahňacie kolená ako bravčové, úvodný text stránky medzi surovinami.
    Nové potraviny: jačmenné krúpy, kuskus, tarhoňa. Množstvá v postupe: „pečivo“ už nezachytí sloveso „pečieme“
    (porovnanie 630 receptov – 1 zmena, presne tá chyba).
    **Mäso – dávka 4, uzavretie kategórie (26. 11., `davka18`, batch 47):** 30 receptov – 26 Kuchyňa Lidla (Paulus,
    Ihnačák, Nagy) a 4 Apetit (redakcia, preklad). Zámer: doplniť tenké podkategórie, bežné jedlá aj niečo nové –
    hovädzie 12 (hrachová kaša s roštenkou na víne, hovädzia nožina na cesnaku/mrkve, teľacia špička, teľacia pečeň,
    steak z nízkej roštenky, carpaccio, mexický guláš, tacos s trhaným mäsom, hovädzie rezance so zázvorom a karí…),
    bravčové 3 (panenka teriyaki, plece na červenom karí, guláš na španielsky spôsob), mleté 7 (balkánske špízy,
    grécke guľky, taštičky z lístkového cesta, mexické ragú, veľkonočná fašírka…), jahňacie 5 (koleno, stehno,
    roláda, pliecko na víne, jahňacie s vôňou Orientu) a zverina 3 (jelenie stehno, jelenie medailóniky, zajac na
    šípkovej). **Mäso: 170 receptov** (hovädzie 49, bravčové 67, mleté 29, jahňacie a zverina 25) – kategória hotová.
    Vynechané: hovädzí kebab (blogerka Beautifood), jahňací chrbát (fotka 564 px < 600), Apetit od používateľov.
    Kontroly 0 chýb; opravy pri ručnej kontrole: značky (Goldbrand, El Tequito, Inisvale, Rival, Valey Spire…),
    hovädzie kocky priradené ako bravčové, jahňacie kolená ako bravčové, prášok do pečiva ako pečivo, žltý hrach
    ako hrášok (pravidlá doplnené do mapovania). Nové potraviny: tortilla, teľacia pečeň, borievky. Zajac = zverina
    (potravina jelenie – zverina vo filtri).
    **Hydina – celá kategória (26. 11., `davka19` Kuchyňa Lidla 90 + `davka20` Apetit/Recepty.cz 18, batch 48):**
    kuracie 63 (paprikáš, perkelt, pečené kurča so žemľovou plnkou, kura na zemiakoch, plnené prsia, štvrte na víne,
    kung pao, teriyaki, kari, madrás, zelené kari, fajitas, gyros, souvlaki, satay, buffalo krídelka, pečienky na
    cibuľke, kohút na víne, mamičkino kura na paprike, sliepka na paprike s nokmi…), kačica a hus 23 (pečená kačica
    s lokšami, kačica s kapustou a špeclami, pomaly pečená kačica, konfitované kačacie a husacie stehná, martinská
    hus…), morka 22 (plnené prsia s camembertom, stehná na víne, morčací guláš, pečená plnená morka, vyprážané
    morčacie rezne…). **Hydina: 109 receptov.** Vyradené: fotka z fotobanky (Apetit: kura na paprike – Shutterstock,
    pečené kura s rozmarínom – Unsplash, kačica na pomarančoch – Stockvault, pikantné krídelká – Pexels), fotka pod
    600 px (konfitovaná kačica, morčací segedín), bez porcií (kura na citróne, KFC kura), bez fotky (kuracie
    rezančeky), bez množstiev (pečené krídla). 17 receptov s menšou fotkou (600–880 px). Kontroly: 0 chýb okrem
    posúdených (vynechané odkazy „Pozri si aj…“, odkaz na článok „35 najlepších príloh“, kurací paprikáš – stránka
    má suroviny ako odrážky, štruktúra ich nečíta, ručne sedí). Opravy: nadpis „Varené zemiaky…“ omylom ako krok,
    rozdelený odsek pri sliepke, podnadpisy medzi surovinami pri buffalo krídelkach → skupiny, kačací vývar a masť
    priradené ako kačica, značky Lidla (Biotrend, Majestät, Chêne d´Argent, Marlene…). Nové potraviny: morčacie
    prsia, kuracie krídla, hus, lokše, šúľance, ajvar, chilli omáčka, ustricová omáčka, šalvia, šafran, kari listy,
    píniové oriešky. Množstvá v postupe: „prsia“ už nezachytia „prstom“.
    **Zvyšné hlavné kategórie (27. 11., `davka21`–`davka29`, batch 49–57, Kuchyňa Lidla + Apetit raňajky):**
    Ryby 76 (ryby 67, morské 9), Cestoviny 70 (paradajkové 42, smotanové 13, zapekané 6, ázijské 9), Ryža a obilniny 35
    (rizotá 18, ryžové 8, obilniny 9), Múčne a zemiakové 47 (zemiakové 31, halušky 7, knedle 6, pirohy 3), Bez mäsa 58
    (zeleninové 33, syr a vajcia 14, strukoviny 11), Šaláty 52, Pizza a pečivo 52 (pečivo 38, pizza 10, slané koláče 4),
    Raňajky 39 (sladké 19, slané 14, kaše 6). Recepty s mäsom z výberu „bez mäsa“ presunuté do Mäso/mleté, bravčové,
    hovädzie (holúbky, plnená cuketa, fašírky s baklažánom, cassoulet…, spolu 10 → Mäso 180), duplicity (plnené
    papriky, francúzske zemiaky) a prepelica vyradené. Druh mäsa sa počíta zo surovín (podľa hmotnosti), kuchyňa podľa
    názvu (kľúčové slová + ručné výnimky). Vyradené: stránka „0 porcií“ (zapekaná zelenina, ovsená kaša s jablkom),
    neúplná stránka (špenátové palacinky – „2 lyžice“ bez suroviny), fotka nevyhovuje (karotkari, vyprážané šampiňóny).
    Krupicová kaša z Lidla je `krupicova_kasa_ranajky` (Apetit verzia ostáva v Sladkom). Opravy pri kontrole: značky
    (Nautica, Nixe, Icefield, Valley Spire, Laschinger, Danieli, DeVito, Grill & Fun, Palouček…), podnadpisy medzi
    surovinami → skupiny (ňoky, cícerové placky, ratatouille, farfalle), reklamné odkazy „Video/Trik … nájdete na
    kuchynalidla.sk“ vynechané, údený syr vs. neúdený, sušená šunka, „420 hladkej múky“ (stránka bez jednotky, vnútorne
    gramy). Nové potraviny: treska, tuniak (steak aj konzerva), morský vlk, zubáč, pražma, šťuka, sumček, makrela,
    sardinky, kalmáre, kaviár, quinoa, polenta, halloumi, údený syr, tvarôžky, wasabi, BBQ omáčka, bambusové výhonky,
    bešamel, holandská omáčka, krevetové lupienky, ľad. Množstvá v postupe: „woku“ (panvica) už nedostane množstvo wok
    omáčky, kocky ľadu nie sú voda. Fotky skontrolované na kontaktných hárkoch (pár Lidl fotiek má vianočnú stužku).
    **Spolu 1207 receptov** (Sladké 348, Polievky 141, Mäso 180, Hydina 109 + kategórie vyššie). Tenké podkategórie:
    pirohy 3, slané koláče 4, knedle 6, kaše 6, zapekané cestoviny 6, halušky 7 – Lidl ich viac nemá, doplniť z Apetitu.
    **Oprava: kniha sa čítala len do 1000 receptov** (predvolený limit Supabase) – nad 1000 chýbali kategórie aj recepty.
    `useBookRecipes` teraz číta `book_recipes` aj `book_sources` po stránkach. Overené v testovacej appke: 12 kategórií,
    spolu 1 207 receptov, otvorené recepty z ryby/múčne/raňajky/pizza.
    **Fotky so stužkou a doplnenie tenkých podkategórií (27. 11.):** 5 receptov Lidla s vianočnou stužkou „Vianoce plné
    chutí a zážitkov / Deluxe“ priamo vo fotke (losos so špenátom, krevety v cestíčku, losos v sójovo-zázvorovej marináde,
    krevetový šalát, bruschetty s krevetami) skryté stavom `quarantine` (nič zmazané, dá sa vrátiť). Fotka z iného receptu
    sa nepoužila – ukazovala by iné jedlo a porušila pravidlo „fotky len zo stránky receptu“; Kuchyně Lidlu CZ tie isté
    recepty nemá. Logá orezané (gnocchi s krevetami – „Recept z lásky“, karamelový puding – Dr. Oetker).
    `davka30` (batch 58): 42 receptov z **Kuchyne Lidlu CZ** (kuchynelidlu.cz – šéfkuchári Paulus, Ihnačák, Lucque,
    Böhmová; preklad do slovenčiny): žemľové, chlpaté, karlovarské, hrnčekové, špekové knedle, pirohy s lososom, ravioli,
    taštičky, špecle, noky, hubový quiche, slané koláče, kaše, lievance, smoothie, nátierky, rizotá, srbské rizoto.
    `davka31` (batch 59): 28 redakčných receptov **Apetitu** (pelmene, gyoza, pirohy, lečo pirohy, zemiakový quiche, mac and
    cheese, zapečené cestoviny, overnight oats, bircher müsli, chia puding, bulgur, kuskus, pšeno, polenta, pilaf,
    cestovinové šaláty). Vyradené: duplicity so slovenskými receptami Lidla (porovnanie surovín – taštičky s feniklom,
    špenátové knedle, bulgur s mletým mäsom, morčací cestovinový šalát, zeleninové lasagne), bez porcií, odkaz na iný recept
    (cesto na quiche, ossobuco, „základný recept“), fotobanka/používatelia/reklama na Apetite, rozmazaná fotka (polenta,
    kuracie pirohy), chyby stránky (200 × filé). Kontroly: `overit` 0 chýb; `presne` – zvyšné hlásenia sú vynechané odkazy
    na videá Kulinárskej akadémie Lidla a nadpis = názov receptu. Linka: podpora kuchynelidlu.cz (`struktura.cjs`,
    `overit.py`), voľba `fotka_overena` (hladké jedlo ako knedľa má nízku „ostrosť“, fotka prezretá ručne), slovník CZ→SK.
    **Stav podkategórií:** pirohy 11, knedle 12, halušky 10, slané koláče 12, kaše 15, zapekané 11, cestovinové šaláty 11,
    obilniny 15. **Spolu 1 272 receptov.** Do cieľov z POSTUP.md chýba: cestoviny (75/120), bez mäsa (58/100),
    raňajky (62/80), šaláty (54/70), hydina (109/120).
    **Nové zdroje (26. 11., majiteľ povolil iné profesionálne stránky):** posúdené – Rohlík Chef nevhodný (suroviny sú
    produkty obchodu, postup skrytý za tlačidlom), Dobrú chuť (Aktuality) z veľkej časti recepty čitateľov. BBC Good Food
    (testovacia kuchyňa, angličtina) je kvalitný zdroj pre zahraničné jedlá, ale kontroly (`slovnik.py`, `presne.py`)
    vedia len CZ/SK – pred použitím treba doplniť anglický slovník. Klasiky SK/CZ zatiaľ stačia schválené zdroje.
    **Kniha doplnená do cieľov (27. 11.):** `davka32` (batch 60): 83 receptov Kuchyne Lidlu CZ (cestoviny, bez mäsa,
    raňajky, šaláty, hydina); `davka33` (batch 61): 62 redakčných receptov Apetitu (cestoviny, bezmäsité jedlá, rizotá,
    Caesar, coleslaw, kuracie). Vyradené: 8 duplicít so SK Lidlom (podpis surovín), rozmazané zábery z videa (čakankový,
    tuniakový šalát), chyby stránky (300 × kuracie rezne, nesedí počet jabĺk/porcií, chýba surovina, odkaz na chýbajúci
    recept), fotobanka (pexels, Shutterstock – zachytila linka), nejasný autor („Ben“), takmer rovnaké jedlá, ktoré už kniha má.
    **Architektúra skupín:** nové podkategórie `sendvice` (Pizza a pečivo) a `olejove` (cestoviny s pestom/olejom),
    migrácie 49–50; nové zbierky naprieč kategóriami Vegetariánske (bez mäsa, nie sladké), Prílohy, Na gril, Sviatočné
    (podľa značiek). Kniha sa načítava po stránkach (nad 1000 receptov). Linka: poistka – nový recept s id, ktoré už
    má fotku v gite, sa zastaví (stalo sa pri „spagety_carbonara“, fotka vrátená, id premenované); `presne` neberie ako
    chybu vynechané propagačné tipy Kulinárskej akadémie a „Recept připravila…“.
    **Stav (27. 11.): spolu 1 417 receptov** – Sladké 348, Mäso 179, Polievky 141, Cestoviny 122, Hydina 121, Bez mäsa 104,
    Raňajky 82, Šaláty 71, Ryby 70, Múčne 69, Pizza a pečivo 59, Ryža 51 – všetky ciele z POSTUP.md splnené.
    Tenké podkategórie (<12): chlieb 7, morské plody 7, pizza 10, pirohy 10, vývary 10, ryžové 11, halušky 11,
    cestovinové šaláty 11. 5 receptov so stužkou ostáva v `quarantine`.
    **Rýchlosť (27. 11., sťažnosť majiteľa – pomalý štart, trhané posúvanie v Ochutnávači):** meranie s procesorom
    spomaleným 4×. Príčiny: `useEstimator` vracal pri každom vykreslení nový objekt → ceny a „mám doma“ všetkých
    1 417 receptov sa prepočítavali pri každom posune Ochutnávača (záseky 3,4 s, snímok až 700 ms); kniha sa sťahovala
    celá (`select *`, 5,8 MB vrátane kontrolných údajov linky); spájanie fotiek „každý s každým“; rozmazané pozadie
    (`filter: blur`) pri 7 kartách naraz. Opravy: `useEstimator` v `useMemo`; kniha len potrebné stĺpce
    (`BOOK_COLS`, z `verification` len `page`); kniha uložená v zariadení (IndexedDB, `lib/bigCache.ts`) – pri štarte
    sa porovná odtlačok (počet, posledná zmena, počet zdrojov) a stiahne sa len pri zmene, pri odhlásení sa maže;
    rozmazané pozadie len pri aktuálnej a susedných kartách. Výsledok: Recepty 8,4 → 7,1 s (prvý štart) a 3,5 s
    (ďalšie), Ochutnávač 6,3 → 2,8 s, záseky pri posúvaní 3 390 → 271 ms. Pri zmene `BOOK_COLS` zvýšiť `BOOK_CACHE`.
    **Revízia výkonu celej appky (27. 11., druhá sťažnosť):** meranie všetkých obrazoviek (CPU 4×, 4G, Playwright +
    profil procesora). Nálezy a opravy: „Všetky recepty“ 13 s a hľadanie 4,8 s – kreslilo sa naraz 1 417 kariet/riadkov
    → `components/useIncremental.tsx` (po 24, ďalšie pri posúvaní, pamätá počet pre návrat; funguje aj v okne Sheet);
    ceny/„mám doma“ (`useRecipeFacts`) počítané pre celú knihu pri každom otvorení → lenivo len zobrazené karty,
    zvyšok vo voľnom čase (requestIdleCallback), triedenie podľa už spočítaných; spoločná pamäť cien sa medzi
    obrazovkami nezdieľala (každá mala vlastné `find`/`est`/`isHome`) → jednotné inštancie (`recipeIndex`,
    `estimatorFor`, `isHomeFor`); okno plánovania triedilo celú knihu pri každom vykreslení stránky (aj zatvorené);
    odporúčania podľa nákupov vo voľnom čase + pamäť podľa potraviny; úvodná obrazovka sťahovala knihu hneď
    (`useRecipes(…, { defer: true })`); `formatNumber` rýchla cesta (overená na 2 mil. prípadoch = Intl); hlavička
    číta posun najviac raz za snímok; kniha pri návrate do appky bez zmeny nespracúva nič (`heldFp`);
    `backdrop-filter` zo zoznamov/kariet v posúvanom obsahu preč (`styles/perf.css`, ostáva na lištách a nad fotkami);
    servisný program čaká na sieť pri štarte 1,2 s namiesto 3,5 s (VERSION nezmenená, aby ostali fotky);
    `vite:preloadError` → jedno obnovenie. **Oprava chyby:** zoznam v okne plánovania sa scvrkol na výšku okna
    a nedal sa posúvať (vidno ~10 receptov) – `.sh-body > * { flex-shrink: 0 }`. Výsledky (pred → po):
    Všetky recepty 13,1 s → 0,26–0,57 s, hľadanie 4,8 s → 0,04–0,25 s, Recepty 2,4 s → 0,3–0,4 s (bez sťahovania),
    detail receptu 1,1 → 0,3 s, Ochutnávač 1,8 → 0,3 s, obsah po štarte viditeľný za ~0,7–0,95 s.
    Fotky (meranie na nasadenej adrese: prvé posúvanie „Všetkých receptov“ stiahlo 11 MB náhľadov): 1 682 náhľadov
    `-1s.webp` prekódovaných na 560 px / kvalita 72 (133 → 45 MB, ~23 kB namiesto ~72 kB), 716 plných fotiek
    širších ako 1 400 px zmenšených na 1 400 px / 85 (199 → 106 MB); linka robí odteraz rovnaké veľkosti.
    Neurobené (malý prínos/riziko): zmenšenie CSS 373 kB a rozdelenie hlavného balíka 742 kB (React 202 kB, ikony 64 kB).
    **Ochutnávač – zásek medzi kartami na iPhone (27. 11., snímka majiteľa):** feed na okamih zastal v polovici medzi
    receptami a potom docvakol. Príčiny: aktuálnu kartu menil IntersectionObserver (60 %) uprostred pohybu – appka
    prestavala feed počas dobehu a Safari prerušilo docvaknutie; `filter: blur(30px)` na celej obrazovke pod fotkou;
    rozmazané pozadie tlačidiel na karte. Opravy: karta sa určí až po dobehnutí (`scrollend`, inak 160 ms ticha
    a kontrola, že karta docvakla); pozadie z maličkej 20 px kópie fotky roztiahnutej na plochu (`tinyBg.ts`, bez
    filtra); prednačítanie a rozbalenie (`decode()`) fotiek susedných receptov vopred; tlačidlá a štítky na karte
    s tmavým polopriehľadným pozadím namiesto rozmazania (`styles/perf.css`).
    **Ochutnávač – nový vzhľad (27. 11., pokyn majiteľa: vrátiť rozmazané pozadie, výkon, profesionálny dizajn):**
    pozadie je znova rozmazaná kópia fotky (vzhľad blur(30px) brightness(.8) saturate(1.15)), ale vypočíta sa raz
    v `tinyBg.ts` (96 px plátno v tvare obrazovky, trojitý box blur ≈ Gauss, úprava jasu/sýtosti) pri prednačítaní
    a zobrazuje sa ako hotový obrázok – pri posúvaní žiadny filter; z fotky aj prevládajúca farba (`--tint`), do ktorej
    prechádza spodok karty pod textom; fotka na šírku s rozpitým horným a dolným okrajom (mask-image), tvar fotky
    známy vopred (bez poskočenia). Rozhranie: typografia (krajina, názov max. 3 riadky, údaje v riadku s bodkami),
    jednotné tlačidlá vpravo a v lište bez rozmazania, väčšie „Celý recept“, skryté „1/1“.
    **Ochutnávač – okraj fotky a priblíženie (27. 11.):** prechod fotky do pozadia len na samom okraji (~6 % výšky,
    plynulá krivka); pozadie sa skladá podľa polohy fotky a nad/pod ňou sa fotka zrkadlovo predĺži, jas sa stmavuje až
    ďalej od fotky – pri okraji farby nadväzujú. Priblíženie fotky spúšťa IntersectionObserver (40 % karty) cez triedu
    `.tst-in` priamo na karte (bez Reactu), nie až po dobehnutí posúvania. Pozor: trieda `.live` je v appke bodka
    „naživo“ (design.css) – nepoužívať ju na iné prvky.
    **Ochutnávač – čierne pozadie pri niektorých receptoch (27. 11.):** na iPhone sa pozadie z fotky niekedy nevypočítalo
    (karta ostala tmavá) – Safari nedovolí čítať farby z obrázka podaného servisným programom z pamäte (už videné fotky),
    nové fotky zo siete fungovali. Oprava: ak výpočet zo zobrazenej fotky zlyhá, `requestBackdrop` stiahne dáta
    náhľadu `-1s.webp` (fetch → blob → createImageBitmap, inak Image z blob URL) – z vlastných dát sa farby čítať
    dajú vždy; prednačítanie susedných receptov ide rovno touto cestou. Overené zostavou s vypnutou rýchlou cestou.
    **Na upratanie:** v testovacej DB ostala pomocná tabuľka `_upload_steps` (kópia nahraných krokov, nič iné ju nepoužíva) – zmazať:
    `drop table public._upload_steps;` (čaká na potvrdenie majiteľa).
    **Nič vymyslené – čistenie (21. 11., pokyn majiteľa):** z 406 tipov a upozornení pri krokoch ostalo 133, ktoré sú na
    stránke zdroja (porovnanie po vetách `tipy_vety.py` v scratchpade + ručná kontrola hraničných); 273 vlastných rád
    zmazaných, 5 skrátených na znenie originálu. Čas práce (`active_minutes`) zmazaný všade – žiadny zdroj ho neuvádza.
    Čas a náročnosť len zo stránky (`verification.page`): 164 receptov má čas (Apetit pásmo „< 90 min“, ostatní „N min“),
    139 náročnosť (Apetit, Recepty.cz, Toprecepty); Víkendové pečení, Vaření (náročnosť) a užívateľské recepty Apetitu
    ich neuvádzajú → v appke sa neukážu. `minutes`/`difficulty` ostávajú len na triedenie. Recepty mimo sladkých
    (hlavné jedlá a i.) zatiaľ `page` nemajú, takže čas ani náročnosť neukazujú – doplniť rovnakou kontrolou.
    **Prepočet lyžíc ako v kuchyni (21. 11.):** `scaleSpoon` – zlomky namiesto desatinných čísel (½, ¼, ¾, ⅓, ⅔), menej než
    lyžica → lyžičky (1 lyžica = 3 lyžičky), lyžičky v celých/polovičných lyžiciach → lyžice, lyžica na ½, lyžička na ¼ alebo ⅓,
    menej než pätina lyžičky = štipka. Pri riadku s lyžicou sa pod ním ukáže „≈ X g“ (hmotnosť z `foods.ts`, lyz/lyzk).
    Štipka, vajcia, žĺtky a bielky sa pri prepočte zaokrúhlia na celé (najmenej 1) a podstatné meno sa vyskloňuje.
    **Fotky receptov – PLATNÉ pravidlo (21. 11., pokyn majiteľa, nahrádza staré „2–3 fotky aj z iných receptov“):**
    recept smie mať LEN fotky zo stránky svojho pôvodného receptu (ten istý koláč/torta, aj viac záberov z toho istého
    článku). Fotka iného koláča toho istého druhu sa nepoužíva, ani keď je krajšia. Vyššie rozlíšenie len z toho istého
    originálu: Vaření `-velky.jpg` (~840 px) a Toprecepty (677×508) sú maximum, Apetit originál = adresa bez
    `/styles/…/public/`, Recepty.cz `h1200w2000t`. Čistenie `len_originaly.py` (sada `<id>_o-N.webp`, nový `image_path`):
    138 receptov zostalo s 1 originálnou fotkou, 18 má viac záberov z vlastného článku, gaštanová torta a tvarohový krém
    nemajú originálnu fotku (bez fotky). `dopln_fotky.py`, `zahranicie.py` a `uloz_zahranicne.py` sa už na fotky NEPOUŽÍVAJÚ
    (zahraničie len na porovnanie receptu).
    **Ochutnávač:** fotka na šírku sa na obrazovke na výšku orezávala na úzky pás (vyzerala extrémne priblížená) – teraz sa
    ukáže celá (`object-fit: contain`, trieda `wide` podľa rozmerov) a pozadie vyplní rozmazaná kópia (`--bg`).
    **Meranie webov (19. 11. 2026):** 15 náhodných receptov z každého webu + cielený test 13 klasických jedál (najlepší
    recept s ★≥4, ≥10 hodnoteniami, ≥60 % surovín s množstvom). Hlavné (JSON-LD, hodnotenia, celý katalóg zo sitemap):
    **Vaření.cz** 47 794 receptov, víťaz pri 13/13 jedál, medián 146 hodnotení, 91 % surovín s množstvom, ~130 slov postupu,
    kroky zvlášť; **Apetitonline.cz** 12 152 (redakčné), 11/13, medián 204 hodnotení, najdlhšie postupy (do 254 slov), málo
    dlhých odsekov; **Toprecepty.cz** 78 171, 12/13, medián 40; **Recepty.cz** 32 472, 8/13, medián 550 hodnotení, ale krátke
    postupy (~90 slov, často jeden odsek). Slovenské (bez prekladu): **Kuchyňa Lidla** 2 980 (kuchári, uvádza aj náradie;
    suroviny v JSON-LD ako jeden text → treba upraviť čítanie, hodnotenie 0–100 a málo hlasov, server občas vráti 500),
    **Varecha** (najdlhšie postupy, medián 210 slov, ale žiadne hodnotenia v dátach; robots.txt zakazuje ClaudeBot/GPTBot,
    Claude-User povoľuje), **Receptár.sk** 12 712 (mikrodáta, hodnotenia nesedia, ~84 slov), **recepty.aktuality.sk**
    (pekne štruktúrované, ale bez sitemap a hľadanie je cez JS – adresy len z kategórií, málo hlasov). Len s vlastnou
    čítačkou HTML: Víkendové pečení (581, JSON-LD bez surovín), Kuchařka pro dceru (505), Bonviváni (bez dát a sitemap).
    Nepoužiteľné: Labužník (medián 1 hodnotenie), Cooky.cz (12/15 bez receptu v dátach), fitrecepty.sk (403), kuchynelidla.cz
    (nedostupné). **Zoznam jedál zo sitemap:** 184 tis. adries zo 6 webov → 873 názvov jedál na ≥4 weboch, 3 310 na ≥3
    (treba zlúčiť CZ/SK názvy a obmeny, napr. jablkový/jablečný koláč). Skripty merania boli len v scratchpade.
    **Pred hromadným napĺňaním opraviť:** appka sťahuje celú knihu naraz (`useBookRecipes`: všetky recepty aj zdroje;
    `book_sources` má 497 riadkov pre 29 receptov a Supabase vráti najviac 1 000 → okolo 60 receptov sa zdroje stratia) –
    zoznam bez surovín/krokov + detail po otvorení; `light.py` berie z každého webu len 5 najkratších adries a víťaza len
    podľa počtu hlasov; kategórie receptov sú natvrdo v `previest.py` (`META`).
- **Recepty 2.0 (31. 10. 2026):** AI dnes recepty vymýšľa (rýchly model, bez opravy textu, fotka podľa slov v názve) –
  preto zlé výsledky („paprikas“). Plán verzia 2: jedna kniha bez delenia na krajiny, ~1 000 receptov (prvá várka 500),
  vyrobená raz výrobnou linkou (silný model píše → kritik porovná so zdrojmi → majiteľ schvaľuje), fotky od AI
  s kontrolou a označením „ilustračná“, jednorazovo do ~380 $. Cudzie API (Spoonacular, Edamam) neodporúčam –
  drahé pri tisícoch domácností a nesmie sa z neho stavať vlastná kniha. AI za behu len chápe dopyt:
  ~0,20–0,40 $ na domácnosť mesačne, z 3 € ostane ~1,7 € po DPH a poplatku obchodu. Ochutnávač len ako TikTok
  (rodinná zhoda). Verzia 3 (obsah): Varechu ani iné weby nekopírujeme (autorský zákon § 135–140, ochrana databázy);
  preberáme len štruktúru (skupiny surovín, kroky s „Hotové je, keď / Pozor / Tip“). Texty píšeme po várkach v Claude Code
  v rámci predplatného + kontrolný program + schválenie majiteľom; import receptu z odkazu (schema.org, Varecha ho má)
  súkromne pre domácnosť; skutočné fotky cez licenciu/vlastné/od rodín, bez AI fotiek; ~40 kariet „ako na to“ a režim
  „varím“ namiesto AI videí; Mapa knihy (čo chýba, „hľadali a nenašli“).
  Verzia 4 (podľa majiteľa): žiadni blogeri ani licencie. Recepty píše Claude po várkach (predplatné Pro, prípadne
  dočasne Max), 3 AI fotky na recept v jednotnom „domácom“ štýle cez existujúci Gemini kľúč (~180–360 $ za 1 000),
  označené „ilustračná fotka“. Varechu nesťahujeme: ich AI Content Policy (máj 2026) výslovne zakazuje hromadné
  sťahovanie a budovanie konkurenčnej appky či databázy; ponúkajú licenciu (redakcia@varecha.sk). Import z odkazu
  vypadol (ich pravidlá zakazujú appku ako zdroj obsahu). V dokumente je ukážka segedína podľa štandardu.
  Verzia 5 (systém knihy): Plán knihy v DB (jedlo → obmena, max 5 obmien, stavy, číslo várky), kategória + pevné
  značky, minimum 12 jedál na zobrazenie kategórie, priorita z bodov (hľadané bez výsledku +3/domácnosť, kategória
  pod minimom +10, sezóna +6, top 200 +8), várka 20 (max 4 z kategórie), z hľadania vzniká návrh (automaticky pri
  3 domácnostiach) a správa „recept je tu“, stráž proti duplicitám (názov + 70 % rovnakých surovín), Mapa knihy,
  ročný plán (200 → 500 a otvorenie → 1 000 → 1 500–2 000). Ukážka segedína sa majiteľovi páčila.
  https://claude.ai/artifact/XUqh2Un6H1ZgSbk9Q7m6xj (kópia: `prototyp/recepty-plan.html`) – čaká na 4 rozhodnutia v kap. 12.
  Skúšobná várka v prototype (31. 10.): 5 receptov podľa štandardu (segedín, kurací paprikáš s haluškami, medovník,
  kulajda, lasagne bolognese), každý s 3 AI fotkami (hlavná, porcia, detail) z `gemini-3.1-flash-image` cez kľúč
  testovacieho projektu – jednotný „domáci“ štýl (denné svetlo zľava, dubový stôl, biela keramika, šalvijová utierka).
  Fotky boli vytvorené dočasnou funkciou `proto-images` (chránená heslom, po použití vypnutá – vracia 410; dá sa zmazať
  v Supabase → Edge Functions). Recepty sú v `prototyp/src/book.js`, fotky v `prototyp/fotky-recepty/`. V prototype sú
  označené „AI recept · test“ a dajú sa ohodnotiť (Dobrý / Opraviť / Chyba). Ochutnávač (TikTok): zvislé listovanie,
  fotky do strany, dvojité ťuknutie = chcem, rodinná zhoda s Luciou, koniec po 15 receptoch. Hľadanie už recepty
  nevymýšľa – čo v knihe nie je, ide do plánu („hľadali a nenašli“). Mapa knihy: Viac → Mapa knihy receptov.

- **Basket Harmony 2.0 (26. 10. 2026):** vzhľad podľa mockupu z ChatGPT („Spíž“) na našom motore, 13 náhľadov
  obrazoviek, nová logika cien (medián posledných 3 × množstvo, základný názov produktu, ceny z dokladu späť k položkám),
  hlas, recepty zo 4 zdrojov, zoznam chýb, náklady AI, plán a 9 rozhodnutí: https://claude.ai/artifact/BegfzERBxhK4uRe1f3ubW9
  Po schválení: interaktívny mockup celej appky, potom fázy 0–4. Zistené chyby (nič z toho ešte nie je opravené):
  odhad ceny ignoruje množstvo, `list_price_hints` páruje „Mlieko“ na telové mlieko, `recipe-ai`/`parse-voice` bez
  kontroly domácnosti a limitu, `_auto_match_receipt`/`_receipt_list_score` volateľné prihláseným, testovacia DB má
  `store_key` prázdny pri všetkých dokladoch.

- **Nový vzhľad (29.–30. 10. 2026):** majiteľ si z viacerých návrhov vybral témy **Teplá kuchyňa** a **Fotky a sklo**
  (porovnanie tém: https://claude.ai/artifact/XV1Un8LGjhdSXRFasBDpVk). Interaktívny prototyp celej appky v oboch
  témach (svetlý/tmavý, prepínanie v časti Viac): https://claude.ai/artifact/RWbKSpqYnYPv2R2PQ2qfYT – zoznamy s odhadom
  ceny (medián posledných 3 nákupov × množstvo, značka obchodu), nákup so žiadosťou od Lucie, bloček → skutočné ceny
  späť k položkám, hlas a recepty cez Claude (bez neho miestne rozpoznávanie), výdavky z testovacej DB.
  Prototyp s appkou ani DB nesúvisí. Zdroj je v `prototyp/` (React bez balíčkovača; `python3 prototyp/build.py` zostaví
  `prototyp/dist/basket-harmony-prototyp.html`, ten sa publikuje na adresu vyššie). Ikony a obrázky sú už vložené
  v `prototyp/gen/`; nové ikony/emoji vie pridať `build_full.py` (potrebuje zdrojové obrázky a balík @phosphor-icons/core).
  1. 11. (schválené majiteľom, len v prototype): košík na karte zoznamu v Nákupoch (spustí nákup; pri rozbehnutom
  nákupe zelené „pokračovať“), pripnutá hlavička nákupu s pásikom – dielik = položka, vždy aj pri 50 položkách
  (namiesto kruhu), Hlasový nákup 2.0 (`prototyp/src/voicetalk.jsx`; návrh https://claude.ai/artifact/NHecpUar1srDgRvWcuwF3F):
  cieľ hore („Do: Lidl · zajtra“, dá sa povedať), živý prepis „Počujem“, padajúce položky, zlúčenie rovnakých,
  viditeľná oprava (mlieka → Mlieko polotučné, 500 g → 1 kg), neistota „syr“ s voľbami, ťuk = úprava hlasom
  („radšej kilo“, „zmaž“), „zmaž pivo“, Hotovo → uloží rovno (ak cieľ zaznel) alebo panel „Kam pridať?“,
  potom prechod do Nákupov s pulzom a „Späť“, rozdiktovaný koncept sa ukladá. Majiteľ ho neskôr upresní.
  Ďalej: sklo a veľkosti podľa iOS (`prototyp/css/polish.css`), nápovedy pre nových používateľov (`coach.jsx`),
  animácia odškrtnutia a zvýraznenie novej žiadosti. Do skutočnej appky zatiaľ nič z toho.
  1. 11. večer: v nákupe ikona produktu vľavo a fajka priamo v nej (bez krúžku). Rozpoznávanie pri písaní: slovo patrí
  k produktu len pri rovnakom slove alebo inej koncovke (mlieka/mlieko), nie pri spoločnom začiatku („silikon“ ≠
  „Silikónová lyžička“); všeobecné „syr“, „mäso“ nevyberú konkrétny produkt; preklep („zemaky“) ponúkne bublinu
  „Zemiaky? Preklep?“, nič sa nevymení samo. Skutočná appka to nemá (Enter tam pridá text tak, ako je).
  Po odškrtnutí poslednej položky sa samo otvorí „Nákup dokončený?“ s „Vrátiť sa k nákupu“. „Teraz nie“ zapíše
  nákup bez bločku (`missingReceipts`): červené číslo pri Výdavkoch na lište, karta „Chýba bloček“ vo Výdavkoch
  (Odfotiť / Bloček nemám) a na Domove. Uložený bloček sa spáruje sám: rovnaký zoznam, alebo rovnaký obchod do 3 dní.
  Lokalizácia (jazyk a krajina pri prvom spustení, pravopis podľa nej) – majiteľ ešte doriesi.
  Nápovedy 2.0 (`coach.jsx`): uvítanie pri prvom spustení (Ukážte mi to / Zvládnem to sám), nápovedy po obrazovkách
  s „1 z 3“, Ďalej, Preskočiť, nič nezmizne samo; „?“ vpravo hore na Domove, Nákupoch, zozname, Receptoch a Výdavkoch
  ich prehrá znova; Viac → Nápovedy (zap./vyp.) a Ukázať všetky znova; aj v nákupe a hlasovom nákupe. Oprava: na
  počítači je telefón zmenšený (scale) – poloha sa delí mierkou, čaká sa na dobehnutie animácie, sleduje sa pohyb.
  Ukončenie nákupu: kúpené idú do Histórie nákupov (`history`), zoznam sa zavrie (ostane len s nekúpenými, ak sa
  nechajú), appka skočí na Domov; Nákupy → História nákupov → detail (bloček/chýba, Odfotiť, Nakúpiť znova).
  „Mám doma“ v recepte: každá surovina sa dá prepnúť (aj bežne doma / z Nastavení) len pre daný recept
  (`recipeHave`; od 14. 12. len pre najbližšie pridanie, pozri začiatok), Nastavenia sa nemenia. „Čo mám doma“ v Nastaveniach: mriežka 2 stĺpce s vysvetlením.
  Domov – variant A (schválený z `prototyp/domov-varianty-navrh.html`): skupiny s nadpismi Treba vybaviť (chýbajúce
  bločky, len keď nejaké sú) / Nákupy (Lucia nakupuje, najbližší zoznam s Nakupovať) / Dnes večer (recept, ▶ Variť)
  / Rýchlo (3 dlaždice). Každý riadok má jednu hlavnú akciu vpravo. „Dnes večer“ premenované na „Naplánované
  recepty“: max. 2 najbližšie neuvarené z plánu (aj z posledných 3 dní, ak sa ešte nevarili; uvarené = `cooked`).
  Bloček: len Odfotiť / Z galérie. História nákupov v Nákupoch je tichší, priehľadný riadok.
  Návrh „Ukážka a sprievodca“ (`prototyp/ukazka-sprievodca-navrh.html`) čaká na súhlas majiteľa: Vitajte s 3 možnosťami,
  ukážková domácnosť na kópii údajov, 8 kapitol s kartou sprievodcu a „Ukáž mi to“, koniec → prázdna appka s Prvými
  krokmi, „?“ s ponukou (nápovedy / kapitola / celá ukážka), Viac → Pomoc a ukážka. Otvorené: meno domácnosti, dĺžka.
  Sprievodca je od 1. 11. spojený s hlavným prototypom (`prototyp/src/tour.jsx`; samostatná kópia zrušená):
  Vitajte, 8 kapitol s krokmi a „Ukáž mi to“, prestávka, pokračovanie po zavretí, koniec → prázdna appka (bez Lucie
  a bez reálnych bločkov) s Prvými krokmi, „?“ ponuka, Viac → Pomoc a ukážka. Okná nápovedy majú obrátený povrch.
  Pravidlo majiteľa: nápovedy a ukážka sa samy ukážu len pri prvom spustení (ukážka, alebo pri „Začať naprázdno“ tipy
  na Domove); potom nič samo – len cez „?“ (nápovedy obrazovky / kapitola / celá ukážka). Vitajte nemá „Mám pozvánku“:
  pozývanie je odkazom, ktorý hlavný člen pošle z appky a pozvaný ho len potvrdí (Viac → Pozvať do domácnosti → Poslať).
  Revízia rozhrania (`prototyp/revizia-rozhrania.html`, 2. 11.): 6 kritických a 10 dôležitých nálezov (kontrast tlačidiel
  v téme Fotky a sklo, ťukacie plochy < 44, písmo < 13 px, 2 tipy sa ukazujú samy, upozornenia bez vstupu, 2 chybné texty),
  návrh systému pohybu (5 dĺžok, 3 krivky), písma (8 veľkostí), upozornení a plán Fáza 1 (prototyp) / Fáza 2 (appka).
  Fáza 1 v prototype HOTOVÁ (2. 11.): tokeny pohybu `--dur-1…5`, `--ease-out/in/spring` (polish.css), písmo 12,5–34 + veľké sumy,
  rohy 8/12/16/22/28/plné, kontrast (--sec/--ter, tlačidlá #DC5A1C→#BF440D), ťukacie plochy 44, avatar s bodkou → Viac → Upozornenia
  (`src/notif.js`), „?“ aj v nákupe, hlase, sledovaní, varení, Ochutnávači, Histórii a Viac (+14 nápoved), žiadne samé tipy,
  sledovanie bez falošných tlačidiel, hlas do najbližšieho zoznamu, porovnanie v €, „Vrátiť“ pri odstránení odškrtnutých,
  slovník „V košíku“, „Recept od AI“, sprievodca pri prvom spustení „Základy“ (3 kapitoly, ~2 min) + „Ukážte mi aj zvyšok“.
  Pridávanie položiek (3. 11., pravidlo majiteľa): appka nič nedomýšľa – 3 úrovne podľa napísaného textu (`resolveName` v logic.js):
  všeobecná „pivo/smotana/chlieb/mlieko“ → virtuálna položka `g:<slovo>` s názvom ako napísané, cena = priemer nákupov všetkých
  druhov danej kategórie za 120 dní (druh bez bločku sa počíta orientačnou cenou); druh („kyslá smotana“, „pivo 12°“) len keď sú
  napísané všetky rozlišujúce slová; značka z bločkov („plzeň“, „radegast“, „kozel“) → `b:<značka>`, cena len z jej nákupov.
  Synonymá sa zjednotia („chleba“ = chlieb), široké slová (ovocie, mäso…) ostanú ako text bez ceny. PRODUCTS je Proxy, ktorá
  virtuálne položky dopočíta. Návrhy nad poľom sú zoznam riadkov (Enter ↵, druhy, značky, preklep); v detaile položky „Spresniť
  druh alebo značku“. Bloček páruje všeobecnú položku s ktorýmkoľvek jej druhom (`covers`). Do skutočnej appky treba preniesť
  rovnaké pravidlo (dnes Enter pridá text tak, ako je). Sprievodca: bezpečné okraje displeja, nezlomiteľné medzery, menšie displeje.
  Návrh jednej témy „Teplé sklo“ (`prototyp/tema-teple-sklo-navrh.html`) – spojenie Teplej kuchyne a Fotiek a skla:
  sklo nad fotkou trhu s teplým závojom, Fraunces + DM Sans, paprika = akcia, bazalka = hotovo, med = pozor, 3 hrúbky skla,
  overený kontrast. Čaká na súhlas; nič nie je implementované.
  30. 10.: prerobené rozloženie podľa pripomienok – 4 záložky s popisom (Domov, Nákupy, Recepty, Výdavky), bez
  záhadného akčného tlačidla; každá akcia má jedno miesto (hlas = mikrofón v poli zoznamu, bloček = Výdavky/Domov).
  Recepty ako kniha: Kniha receptov (kategórie, rýchly výber, zdroje) / Moje (obľúbené, pridané) / Plán týždňa,
  detail s listovaním Predchádzajúci/Ďalší. 38 receptov v 7 kategóriách.
  Do prototypu prenesené skutočné bločky z testovacej DB (snímka k 30. 10.): 66 bločkov aug–okt, 523 položiek,
  334 produktov; október 34 bločkov za 880,99 €. Výdavky, kategórie, obchody, história cien, ceny v zoznamoch,
  časté položky a „Oplatí sa vedieť“ sa počítajú z nich. Zoznamy a recepty ostávajú ukážkové.
  Návrat späť aj potiahnutím z ľavého okraja doprava (obrazovka ide za prstom, pod ňou predchádzajúca).
  Nový zoznam: obchod nie je predvolený, názov je presne ten napísaný; dlaždice obchodov (sklenené, podľa počtu nákupov),
  „Vybrať dátum“ a voľba Blahovci (predvolené) / Iba ja. Karty zoznamov bez ikon potravín a štvorcov s písmenom.
  Téma Fotky a sklo: všetky obrazovky majú rovnaké pozadie ako Nákupy (rozmazaná fotka trhu so závojom).
  Hlasový asistent ako sklenené tlačidlo v strede spodnej lišty. Písanie položiek: produkt sa vyberie len vtedy,
  keď k nemu patrí každé napísané slovo (inak nová položka presne podľa textu, doplní sa len diakritika);
  náhľad nad poľom ukazuje, čo pridá Enter. Pravidlo treba preniesť aj do skutočnej appky.
  Domov bez úvodnej hlavičky (fotka jedla, dátum, pozdrav); začína nadpisom Domov a rýchlymi akciami.
  Karty zoznamov: avatary skupiny pri názve, súkromný zoznam len so zámkom, bez nápisu „Spoločný“.
  Recept: v surovinách len „mám doma“; Pridať → predvolene nový zoznam s menom receptu, potom plynulo do Nákupov
  s rozsvietenou kartou (pulzuje ~5 s); karta zoznamu ukazuje recepty. Nový zoznam z receptu sa volá „Nákup k receptu“
  (názov sa dá zmeniť), názov receptu je v bubline na karte. Karty zoznamov sú užšie a kompaktnejšie.
  Recepty: každý má skutočnú fotku (aj nové z AI/importu – vyberie sa podľa názvu jedla, 33 nových fotiek z Openverse,
  licencie CC0/CC BY, autori v prototype v Nastaveniach → Zdroje fotiek). AI hľadanie receptov má animáciu čakania
  (krok sa mení, časovač, kostry kariet s plávajúcimi surovinami) a výsledky naskakujú postupne. Pri prenose do skutočnej
  appky treba vyriešiť zdroj fotiek (licencie) – v prototype sú vložené priamo.
  Posúvanie: zvislý ťah, ktorý začne na spodnej lište alebo v doku (karta „Kúpiť…“, pole zoznamu), posúva obsah pod nimi
  aj so zotrvačnosťou; vodorovný ťah po dlaždiciach a ťuk na tlačidlá fungujú ako predtým. Treba preniesť aj do appky. Výdavky: Kategória → Druh → Značka/výrobok → bloček so zvýrazneným riadkom.
  Množstvá (rozhodnutie majiteľa): číslo bez jednotky = počet kusov (kus, balík, strapec), nikdy sa neprepočítava;
  g/dkg/kg/ml/dl/l sa uložia presne, len keď ich niekto napíše („500g“, „pol kila“, „2 deci“). Kusy a presné množstvo
  sa nespájajú. Vážené veci v kusoch: pri položke cena za kg, do súčtu bežný nákup z bločkov (pri 3+ kusoch váha kusa).
  V detaile položky prepínač Kusy / Váha (Litre). Treba preniesť do skutočnej appky (položka má quantity + unit).
- Audit celej appky s plánom vo 4 fázach a návrhom tém Biela / Čierna / Farebná:
  https://claude.ai/artifact/6A4vJaWWJ7jEJrDTxqiztq
- Revízia zoznamov a nákupu (17 zistení): https://claude.ai/artifact/WgLwB1rLdQ8orYdv9Kv8Hv
- Návrhy dizajnu doku (plátno s mockupmi): https://claude.ai/code/artifact/6c26f3fa-644e-4fff-9edb-c171a81fb037
- Push upozornenia (iOS 16.4+ v appke z plochy) – majiteľ sa ešte nevyjadril.
- Známe nezrovnalosti: Obľúbené dlaždice „z 12“ vo Viac vs. max 11 v doku; nepoužité grafy
  `CumulativeChart`, `BarChart` (`features/analytics/charts.tsx`).

## Ako overovať

- `npm run check` (typy, testy, build) musí prejsť; `tsconfig.tsbuildinfo` po ňom vráť (`git checkout`).
- UI: postav `npx vite build --mode staging`, spusti `vite preview` a fotografuj Playwrightom
  (Chromium je v `/opt/pw-browsers`). Prihlásenie a odpovede Supabase sa dajú podvrhnúť cez
  `page.route` – nič sa vtedy nezapisuje do DB.
- Na skutočný iPhone (klávesnica, zvuky, vibrácie) treba majiteľa – tvrď len to, čo si overil.
