# Odhad ceny nákupu – ako funguje, ako ho overiť, kam ďalej

Stav 13. 12. 2026. Vetva `claude/shopping-list-pricing-logic-m1xfev` (PR #4 do `design/v2-mobile-redesign`).
Zadanie: plán z posudku dokumentov ChatGPT (etapy 1–5), pokyn majiteľa 13. 12. „implementuj celé, s dokumentáciou,
otestuj na ostrých dátach“.

Tento dokument je pre majiteľa (čo appka robí a prečo jej veriť) aj pre ďalšiu reláciu (kde je čo v kóde).
Prvé tri kapitoly sú bez programovania.

---

## 1. Čo zákazník vidí

- **Pri položke** odhad ceny, napr. „Maslo · ~2,49 €“. Po ťuknutí vysvetlenie, z čoho je: výrobok
  („Pilos 250 g“), obchod, dátum poslednej ceny a ako vzniklo množstvo („potrebné 50 g → 1 balenie“).
- **Pri zozname** súčet „~31 €“. Ak niektoré položky cenu nemajú, súčet to povie: „~31 € za 9 z 23“.
  Neznáma cena sa nikdy nepočíta ako nula.
- **Rozpätie** (najlacnejší až najdrahší výrobok toho druhu, ktorý domácnosť kupovala) appka drží pri každej položke.
  Hovorí, aký veľký môže byť rozdiel, keď v obchode siahneš po inom výrobku.
- **Vo Výdavkoch** (nové) karta „Presnosť odhadu“. Po nákupe s bločkom ukáže, o koľko sa odhad líšil od toho, čo si
  za tie isté položky naozaj zaplatil. Veci kúpené navyše ukáže zvlášť.

Ceny sú **z bločkov tejto domácnosti**. Čo domácnosť ešte nekúpila, má štartovaciu cenu z e-shopu (kapitola 11). Ceny iných domácností sa nepoužívajú.
Keď si niečo nikdy nekúpil s bločkom, cenu nevie a povie to.

## 2. Ako sa počíta cena položky (pravidlá)

Pravidlá schválil majiteľ 12. a 13. 12. 2026. Každé má v kóde „zlatý príklad“ (`src/features/lists/pricing.test.ts`).
Ak niekto výpočet zmení, test zlyhá.

### 2.1 Čo znamená napísaný názov
- **„Maslo“** (všeobecná položka): všetky výrobky druhu Maslo, ktoré domácnosť kupovala.
- **„Kuracie párky“** (druh): výrobky s týmto názvom.
- **„Pilos maslo“** (značka): len výrobky tej značky.
- Druh s ďalšími slovami nie je to isté: „jahody“ ≠ „jahody sušené mrazom“ (pokyn 2. 12.). Takú cenu appka sama
  nepriradí, len ju ponúkne na výber.

### 2.2 Ktorý výrobok a ktorá cena
1. **Výrobok:** ten, ktorý domácnosť kupuje najčastejšie, prednostne v obchode zoznamu (za posledných 120 dní).
2. **Keď jasný obľúbený nie je** (3 a viac výrobkov kúpených rovnako často, typicky každý raz): výrobok s prostrednou
   cenou. *Prečo:* naposledy kúpený môže byť výnimka (teľacie párky za 12 € namiesto bežných za 2 €). Na ostrých
   bločkoch bolo 84 % chyby odhadu pri „Párkoch, Pive, Klobáse“ práve v tom, že sa vzal iný výrobok druhu.
3. **Cena:** posledný nákup toho výrobku bez akcie v obchode zoznamu. Ak taký nie je, posledný bez akcie inde. Až potom
   posledná akciová cena.
4. **Stará cena:** ak sa výrobok 120 dní nekúpil, použije sa posledná cena do roka. Odhad sa označí „~“ (stará cena).
5. **Strážca nezmyselných cien:** pri 3 a viac nákupoch sa cena mimo 0,5–2× mediánu nepoužije. Typicky ide o zle
   prečítanú jednotku na bločku (vajcia raz ako 1 balenie, inokedy ako 10 ks).

### 2.3 Koľko kusov / balení sa platí
Platí sa za **celé balenia**, nie za pomernú časť:

| Na zozname | Appka počíta | Príklad |
|---|---|---|
| bez množstva (alebo „1“ z bubliny) | 1 balenie; vážený tovar = tvoj bežný nákup (medián posledných 3) | „Banány“ → 1,2 kg |
| počet („maslo 2“) | 2 balenia | 2 × 2,49 € |
| kusy potraviny predávanej po viac kusoch | celé balenia | 10 vajec = 1 balenie po 10 |
| kusy váženej zeleniny | kusy × hmotnosť kusu × cena za kg | „cibuľa 2“ = 2 × 120 g |
| potreba v g/ml (aj lyžice z receptu) | toľko balení, koľko ju pokryje | 50 g masla = 1 balenie; 580 ml smotany = 3 kelímky po 250 ml |
| presná váha váženého tovaru | váha × cena za kg | 0,5 kg × 7,99 € |

- Veľkosť balenia je z bločkov (výrobok). Ak ju appka nepozná, vezme bežné balenie potraviny z databázy potravín
  (`foods.ts`) a odhad označí „~“. Veľkosť sa dá spresniť (15. 12.): v obchode odpoveďou „koľko je v balení“
  (zapíše sa k výrobku po bločku), vo Výdavkoch → Spresniť výrobky a v detaile položky („Spresniť veľkosť balenia“).
  Odkiaľ je veľkosť, pamätá `products.size_source` (`user` / `trip` / null = bloček, AI).
- **Surovina z receptov** (15. 12., návrh 2): zoznam ukazuje presný súčet z receptov („750 g“), nie počet balení.
  Odhad počíta z tej istej presnej potreby (`priceQty` v `amounts.ts`: `needs` → množstvo, jednotka, potravina) a
  na celé balenia ju prepočíta sám. Ručne zmenené množstvo (`qty_manual`) a vlastné položky idú ako napísané.
- Jednotky receptu, ktoré sa nedajú prepočítať (vetvička, list), sa rátajú ako 1 balenie s označením „~“.
- **Záloha za obal** (plechovka 0,15 €, fľaša 0,15–0,30 €) sa pripočíta, ak ju mala väčšina posledných nákupov
  výrobku. Na bločku je to riadok zálohy hneď za nápojom.

### 2.4 Súčet zoznamu
Súčet = odhady položiek, ktoré cenu majú (`listTotals`). Text „~31 € za 9 z 23“ (`estLabel`).

## 3. Recepty → zoznam

- Suroviny receptov sa spoja (`mergeIngredients`) a prepočítajú na nákup (`buyPlan`): celé balenia a v poznámke,
  koľko recept naozaj potrebuje („Smotana na varenie 3 ks · potrebné 580 ml · na Segedínsky guláš, Bigos“).
  Množstvo z receptu sa teda neprepisuje na „580 ml“ (to by v obchode nedávalo zmysel). Ostáva vidieť v poznámke
  a odhad ceny vie pracovať s oboma.
- **Cherry paradajky a čerstvý tymian** sú samostatné výrobky (`shopVariant`): nie paradajky na váhu, nie sušený tymian
  zo skrinky. Dôvod: v knihe je 110 riadkov cherry a 29 vetvičiek tymianu.
- **Presné prepojenie položky s receptami** (nové): v DB sa pri položke ukladá zoznam receptov (`recipe_keys`).
  Predtým sa to hádalo z textu poznámky a „Palacinky“ a „Palacinky s džemom“ sa mohli pomiešať.
- **Ručne zmenené množstvo ostane** (`qty_manual`). Keď v zozname prepíšeš „3 ks“ na „1 l“, ďalší recept zmení už len
  poznámku, nie tvoje množstvo.
- **Súčasné úpravy** (dvaja členovia pridávajú recepty naraz): appka pošle, čo videla (`merge_expect`). Ak sa medzitým
  zoznam zmenil, databáza zmenu odmietne (`STALE_LIST`) a appka to skúsi znova s čerstvým stavom. Používateľ dostane
  hlásenie „Zoznam medzitým zmenil niekto iný…“.

## 4. Kvalita dát z bločkov

Odhad je presne taký dobrý ako bločky. Čo sa overilo na ostrých dátach 13. 12. (iba čítanie):

- **Jednotky na bločkoch sú čisté.** Vajcia sú „1 balenie po 10 ks“. Z 82 riadkov s počtom kusov v názve len 1 mal
  počet zapísaný ako množstvo (záloha PLZ 6×). Preto sa čítanie bločkov (AI prompt) nemenilo.
- **Záloha:** z 53 riadkov zálohy na ostrých bločkoch sa 51 správne priradí k nápoju pred nimi. Zvyšné dva sú správne
  vylúčené: „Záloha za fľaše 0,50“ za taškami a „Záloh PET 0,30“ za plienkami.
  Pravidlo (`item_catalog`): riadok hneď za položkou, kategória záloha (alebo nápoj za 0,15/0,30 €/ks), 0,10–0,35 € za kus,
  položka je nápoj či alkohol alebo má rovnaký počet kusov. Hranica 0,35 € vznikla po tom, čo sa ako záloha
  zachytila „Nákupná taška 0,50 €“.
- **Veľkosť balenia** sa dopĺňa na existujúcej obrazovke Výdavky → „Doplň veľkosť balenia pri N výrobkoch“
  (`analytics/SizesPage.tsx`), takže nový dialóg sa nepridával.

## 5. Meranie presnosti (etapa 4, nové)

Bez merania by appka len tvrdila „~31 €“ a nikto by nevedel, či to sedí.

1. **Pri začatí nákupu** appka uloží odhad zoznamu (`save_list_estimate`): súčet, rozpätie, koľko položiek malo cenu
   a odhad každej položky. Ku každej položke uloží aj výrobky, z ktorých počítala (vybraný + ďalšie výrobky druhu,
   najviac 10). Počíta sa presne tak isto ako súčet, ktorý človek vidí (`estimateSnapshot.ts`). Pri pokračovaní
   v nákupe sa započítajú aj položky už kúpené v tomto nákupe. Jeden odhad na zoznam; ďalšie začatie ho prepíše.
2. **Keď sa k nákupu pripojí bloček**, `estimate_accuracy` porovná odhad **len so spárovanými riadkami bločku**:
   - riadok bločku patrí položke, ak je to jeden z jej výrobkov, alebo sa zhoduje slovo názvu (rovnako ako pri
     párovaní bločku s nákupom);
   - k riadku sa pripočíta záloha hneď za ním (tak ako v odhade);
   - zvyšok bločku = „mimo zoznamu“ (to, čo si kúpil navyše);
   - položky s cenou, ktoré sa na bločku nenašli = „chýba“ (nekúpené alebo nespárované).
3. **Výdavky → Presnosť odhadu:** typická (stredná) odchýlka za posledné nákupy, koľko z nich bolo v ±15 %, a posledných
   5 nákupov: „odhad 12,30 € · skutočne 13,10 € · 5,20 € mimo zoznamu“ so značkou +6 % (zelená do ±15 %, inak oranžová).

Uloženie odhadu beží na pozadí. Keď zlyhá (výpadok siete), nákup ide ďalej a chyba sa zapíše do hlásení chýb
(`client_errors`). Zámerne sa neukazuje hláška, lebo človek práve nakupuje a uloženie merania si nevyžiadal.

## 6. Prečo sa na to dá spoľahnúť

### 6.1 Automatické testy (bežia pri každom `npm run check`)
- `pricing.test.ts` – 39 zlatých príkladov pravidiel (balenia, kusy, záloha, strážca, výber výrobku, súčet).
- `recipes/logic.test.ts` – 33 testov receptov (spájanie, prepojenie s receptami, cherry/tymian, odstránenie a Vrátiť).
- `estimateSnapshot.test.ts` – 6 testov: uložený odhad = zobrazený súčet; pokračovanie nákupu; bez cien sa nič
  neukladá; chyba servera nákup nezastaví; súhrn presnosti.
- Spolu 581 testov v 29 súboroch, všetky prešli (13. 12.).

### 6.2 Databázové pravidlá (`supabase/tests/core_test.sql`, 162 kontrol)
Spustené na testovacej DB 13. 12.: všetky kontroly prešli okrem jednej. Tá zlyhala len preto, že bola vynechaná časť
s príkazom `delete` (pravidlo CLAUDE.md). Bez nej v DB ostal testovací bloček a ďalší test ho dostal ako duplikát
skôr, než sa dostal ku kontrole limitu. Nové kontroly:
- prepojenie s receptami, odmietnutie zastaraného zlúčenia (`STALE_LIST`), ručné množstvo ostane, priamy zápis
  `recipe_keys`/`qty_manual` zakázaný, staršia appka funguje ako doteraz;
- záloha v cenníku (plechovka 0,15 € k pivu, k rožku nič);
- odhad sa porovná len so spárovanými riadkami, „mimo zoznamu“ a „chýba“ sedia na cent, prepísanie odhadu,
  nezmyselný vstup odmietnutý, priamy zápis zakázaný, cudzí odhad nezapíše ani nevidí.

### 6.3 Spätný test na ostrých bločkoch (13. 12., iba čítanie)
Dáta ostrej appky: 606 výrobkov, 934 nákupov, 133 bločkov, 261 položiek zoznamov. Pre každý bloček sa odhad počítal
**len z histórie pred dňom nákupu** (ako keby appka v ten deň nič ďalšie nevedela). Porovnaná je stará verzia
(pred touto prácou) a nová.

| Test | Čo meria | Stará | Nová |
|---|---|---|---|
| A – presný výrobok, množstvá z bločku (20 nákupov, 45 % hodnoty bločkov) | nákupy v ±15 % | 95 % | 90 % |
| | stredná odchýlka nákupu | 2,3 % | 1,8 % |
| | riadky v ±15 % | 81 % | 82 % |
| A2 – napísaný druh („párky“), realistické (32 nákupov, 74 % hodnoty) | nákupy v ±15 % | 47 % | 53 % |
| | nákupy v ±25 % | 69 % | 75 % |
| | stredná odchýlka nákupu | 17,6 % | 14,7 % |
| B – zoznam → pripojený bloček (13 spárovaných položiek) | položky v ±25 % | 54 % | 62 % |
| | súčet (skutočne 17,15 €) | 19,09 € | 18,82 € |
| C – dnešné otvorené položky (62) | majú cenu | 35 | 37 |

Ako to čítať, aj s tým, čo nevyšlo:
- **Pri známom výrobku je odhad veľmi presný** (stredná odchýlka 1,8 %). Jeden nákup v Tescu vyšiel horšie len preto,
  že nová verzia správne pripočíta zálohu a pivo v ten deň zlacnelo z 1,29 € na 0,89 €. Preto v A klesol podiel
  nákupov v ±15 % z 95 na 90 %.
- **Cieľ posudku (≥ 80 % nákupov v ±15 %) je splnený pre známy výrobok, ale nie pre napísaný všeobecný druh (53 %).**
  Príčina je obsahová, nie chyba výpočtu. Pri „párkoch“ nikto vopred nevie, ktoré párky v obchode zoberieš. Na to je
  rozpätie lo–hi. Číslo 63 % v posudku bolo iné meranie, takže sa s týmito číslami nedá priamo porovnávať.
- Skutočná presnosť sa odteraz meria priamo v appke (kapitola 5). Po pár týždňoch bude vidieť na vlastných nákupoch.

### 6.4 Overenie v nasadenej testovacej appke (13. 12.)
- Nový zoznam „Mlieko, Maslo, Banány, Pivo 6, Celkom neznáma vec“: appka ukázala „~12 € za 4 z 5“. Po ťuknutí
  na Nakupovať bol v DB uložený odhad 12,42 €, 4 z 5 s cenou. Neznáma položka je uložená bez ceny, nie ako 0 €.
  Pivo 6 = 7,80 € (6 × 1,15 € + záloha 6 × 0,15 €).
- `estimate_accuracy` cez REST funguje. Cudzia domácnosť dostane NOT_FOUND, priamy zápis do tabuľky je odmietnutý (403).
- Karta „Presnosť odhadu“ vo Výdavkoch je v poriadku vo svetlom aj tmavom vzhľade. Odpoveď servera bola podstrčená,
  aby sa do DB nezapisovali vymyslené nákupy. Výpočet servera overuje `core_test.sql`.
- `testy/recepty.cjs` 12/12. Položky z receptov majú v DB `recipe_keys`. Po odobratí receptu sa spoločné riadky
  prepočítajú späť a kľúč druhého receptu zmizne.

### 6.5 Ochrany v databáze
- Všetko čítanie a zápis ide cez funkcie s kontrolou členstva domácnosti (RLS + `SECURITY DEFINER` s `search_path=''`).
- Odhad nemožno zapísať priamo do tabuľky ani do cudzej domácnosti. Vstup má limity: súčet do 100 000 €, najviac
  500 položiek a 300 riadkov, text do 200 kB.
- Nič z tejto práce nič nemaže. Odhady zoznamu sa zmažú len spolu so zoznamom (cudzí kľúč).

## 7. Čo sa zámerne urobilo inak ako v posudku

- **Množstvo z receptu sa na zozname neprepisuje na jednotky receptu** („580 ml“). Ostávajú celé balenia
  a „potrebné 580 ml“ v poznámke (rozhodnutie z 10. 12.). Odhad počíta s oboma.
- **Namiesto samostatnej tabuľky „príspevkov receptov“** je pri položke zoznam receptov (`recipe_keys`) a príznak
  ručného množstva. Je to jednoduchšie, rovnako presné a bez ďalšej tabuľky na synchronizáciu.
- **Čítanie bločkov (AI prompt) sa nemenilo** – ostré dáta ukázali, že jednotky sú čisté.
- **Nový dialóg na veľkosť balenia sa nerobil** – už existuje vo Výdavkoch.

## 8. Škálovanie: 1 000 a 10 000 domácností

Každý výpočet je **v rámci jednej domácnosti**. Počet domácností preto nezvyšuje prácu jednej požiadavky, len počet
požiadaviek.

| | Dnes | Prečo to vydrží |
|---|---|---|
| Cenník (`item_catalog`) | najväčšia domácnosť v testovacej DB: 395 výrobkov, 161 ms, 138 kB | čítanie cez index `receipts(household_id, purchased_on)` len za 365 dní, najviac 12 nákupov na výrobok, takže cenník po rokoch nerastie |
| Ako často | 1× za 10 min na zariadenie (pamäť appky), nie pri každom ťuknutí | 10 000 domácností × ~5 otvorení/deň ≈ 50 000 volaní/deň ≈ 0,6/s v priemere; špička ~10/s je pre Supabase malá |
| Výpočet odhadu | v telefóne (`estimate`), bez servera | rastie len s veľkosťou zoznamu |
| Uloženie odhadu | 1 zápis na začatie nákupu | ~2 nákupy/týždeň na domácnosť |
| Presnosť (`estimate_accuracy`) | posledných 20 nákupov, indexy `list_estimates(household_id, created_at)`, `receipt_items(receipt_id, position)` | stály počet riadkov na volanie |

**Čo treba urobiť pred 10 000 domácnosťami** (pri 1 000 netreba nič):
1. **Udržiavanie `list_estimates`.** Riadok má 2–7 kB (najviac miesta zaberú id výrobkov). 10 000 domácností × ~100
   nákupov ročne ≈ 1 milión riadkov ≈ 2–7 GB ročne. Treba pravidlo typu „po roku nechať len súčty, riadky položiek
   vymazať“ (mesačná úloha v `pg_cron`). Je to `delete`, takže **vyžaduje súhlas majiteľa**. Pri 1 000 domácnostiach
   je to ~0,2–0,7 GB ročne a netreba nič.
2. **Predpočítaný cenník** (etapa 5 posudku). Dnes sa cenník skladá pri každom načítaní (161 ms). Pri veľkom počte
   používateľov je lacnejšie mať tabuľku cien na výrobok, ktorá sa prepočíta len pri uložení bločku. Výpočet
   v telefóne by ostal rovnaký.
3. **Veľkosť odpovede cenníka** (138 kB dnes, cez sieť skomprimovaná) je v poriadku. Ak by domácnosti mali tisíce
   výrobkov, posielať len výrobky kúpené za 120 dní a staršie doťahovať na požiadanie.
4. **Pravidlá z CLAUDE.md** („aplikácia je pre jednu domácnosť“) a verejný repozitár – pred platenou verziou rozhodnutie
   majiteľa (súkromný repozitár, GDPR: bločky sú osobné údaje, zmluva so Supabase o spracovaní, mazanie účtu už existuje).

Čo škálovanie **nezlepší**: presnosť pri nových domácnostiach. Kým domácnosť nemá bločky, appka ceny nepozná.
Zdieľanie cien medzi domácnosťami (cenník obchodu z bločkov všetkých) by pomohlo, ale je to nové rozhodnutie
o súkromí a nie je súčasťou tejto práce.

## 9. Kde je čo (pre ďalšiu reláciu)

| Čo | Súbor |
|---|---|
| Rozpoznanie názvu, výber výrobku a ceny, odhad položky | `src/features/lists/itemCatalog.ts` (`resolveName`, `unitPrice`, `estimate`, `depositPer`, `clean`) |
| Hmotnosť kusu, bežné balenie, lyžice → gramy | `src/features/lists/foodHint.ts` (dáta z `recipes/foods.ts`) |
| Súčet a text súčtu | `src/features/lists/totals.ts` |
| Spoločný odhadovač pre obrazovky | `src/features/lists/estimate.ts` (`estimatorFor`, `useListEstimate(s)`) |
| Uloženie odhadu pri začatí nákupu | `src/features/lists/estimateSnapshot.ts`, volá `useStartShopping` v `lists/api.ts` |
| Karta presnosti vo Výdavkoch | `src/features/analytics/accuracy.tsx`, `useEstimateAccuracy` v `analytics/api.ts` |
| Recepty → zoznam | `src/features/recipes/logic.ts` (`mergeIngredients`, `shopVariant`, `buyPlan`, `listEntries`, `sharedRecount`, `isForRecipe`) |
| Cenník z bločkov | migrácie `20261213110000_item_catalog_deposit_history.sql`, `20261213120000_price_facts_since.sql` |
| Prepojenie s receptami | migrácia `20261213100000_list_item_recipe_keys.sql` |
| Meranie presnosti | migrácia `20261213130000_list_estimates.sql` |
| Presné množstvo z receptov (zoznam, nákup, odhad) | `src/features/lists/amounts.ts` (`recipeAmount`, `priceQty`) |
| Spresňovanie balení (otázka v nákupe, Spresniť výrobky) | `src/features/lists/packAsk.ts`, `PackQuestion.tsx`, `analytics/SizesPage.tsx`, migrácia `20261215100000_pack_sizes.sql` |

**Migrácie:** všetky štyri sú nasadené v testovacej DB. **V ostrej nie sú.** Nasadiť pri zlúčení do `main`, až na pokyn
majiteľa, a **pred** nasadením appky. Inak nová appka volá funkcie, ktoré v ostrej DB ešte nie sú. Appka to prežije
(karta presnosti sa neukáže a uloženie odhadu sa len zapíše ako chyba), ale je to zbytočné.

## 10. Ako to overiť znova

- `npm run check` – typy, všetky testy, build.
- `supabase/tests/core_test.sql` na testovacej DB – hľadaj `fails=0`. Obsahuje dva `delete` (mazanie testovacieho
  bločku v rámci testu, všetko sa vráti späť); pred spustením celej verzie upozorni majiteľa.
- Spätný test na ostrých dátach (iba čítanie): stiahnuť výrobky, nákupy, bločky a položky zoznamov domácnosti (SELECT),
  pre každý bloček postaviť katalóg len z nákupov pred jeho dňom a porovnať `estimate` s riadkami bločku. Metódu
  opisuje kapitola 6.3. Dáta sa do repozitára neukladajú (osobné údaje, repozitár je verejný).
- V appke: začni nákup → nahraj bloček k nákupu → Výdavky → „Presnosť odhadu“.

## 11. Štartovacie ceny z e-shopu (1. 1. 2027)

**Zadanie majiteľa:** nová domácnosť má hneď vidieť, koľko ju nákup približne vyjde. Ceny z e-shopu sú len na začiatok;
skutočné ceny z bločkov ich postupne nahrádzajú každej domácnosti zvlášť. Rovnako sa má dať odhadnúť cena receptu.

- *Zdroj:* Košík.sk, lebo jeho dáta nesú cenu, bežnú cenu, veľkosť, zálohu, výživu aj alergény. Tesco a Kaufland automat odmietajú – neobchádzame.
- *Tok:* `tools/ceny/druhy.txt` (mapa asi 960 druhov, od 2. 1. 2027) → `do-sql.py` → migrácia → `shop_kinds`. Cron `shop-prices` každých 20 minút overí dva druhy
  (funkcia `shop-prices`, celé kolo asi týždeň) a zapíše `shop_products`. Appka číta `shop_catalog()` spolu s `item_catalog`; keď cenník zlyhá, odhad beží ďalej z bločkov.
- *Spoločný cenník sa neprepisuje.* Cena z bločku má prednosť v `estimate.ts` (`own ?? shop`), takže nákup jednej domácnosti nezmení cenu inej.
- *Výber výrobku* (`shopPrices.ts`): lacnejšia značka (10. percentil) v bežnom balení, bežná cena bez akcie, bez BIO a veľkobalení.
- *Cenová hladina:* od 8 druhov, ktoré má domácnosť na bločku aj e-shop v ponuke, sa ceny e-shopu násobia mediánom pomeru (0,6–1,1).
- *Názov s ďalším slovom* („Jahody sušené mrazom“, „Telové mlieko“) cenu nedostane, kým to slovo nie je v názve výrobku.

**Recepty.** `recipeRows` cení z presnej potreby (`needs`) – to isté číslo ako v zozname po pridaní. Kusy bez hmotnosti majú bežnú porciu
(`PORTION` vo `foodHint.ts`, len na cenu, nie na výživu); žĺtok, bielok, kôra, varená ryža a vývar sa rátajú z vajca, citróna, ryže a bujónu (`PART_OF`).
Zberná potravina receptu (`UMBRELLA` v `estimate.ts`: ovocie, cestoviny, orechy, cukor…) dostane cenu presného druhu podľa názvu („ananás“, „tagliatelle“);
husacie prsia a stehná sa rátajú váhou z celej husi (`BY_WEIGHT`). Surovina bez množstva sa ráta ako jeden nákup. Cena je za **celé balenia**, ktoré treba kúpiť, nie za spotrebovanú časť.

**Meranie (1. 1. 2027):**

| Čo | Výsledok |
|---|---|
| Recepty s cenou, len bločky skúšobnej domácnosti | 3 z 1 423 |
| Recepty s cenou, nová domácnosť so štartovacími cenami | 1 347 z 1 423 (95 %) |
| Cena druhu oproti ostrým bločkom (67 druhov) | do ±25 %: 42 %; s cenovou hladinou 51 % (merané na tej istej vzorke) |
| Súčet tých istých druhov s cenovou hladinou | 1,06× skutočnosti |

**Všeobecný názov pri pridávaní** („korenie“, „syr“, „mäso“): okno `GeneralPick.tsx` ponúkne druhy z `generalKinds.ts` – prvý je ten, čo domácnosť
kupuje najčastejšie, inak bežne najčastejší; dole „Nechať len …“. Ťuk mimo, Esc aj Enter nechá názov, ako bol napísaný. Nový všeobecný názov = riadok v `GENERAL`.
Tvar je iný výrobok (pokyn majiteľa 2. 1. 2027): celé ≠ mleté ≠ drvené, čerstvé ≠ sušené, solené ≠ nesolené. Každý má vlastný druh, cenu aj možnosť v okne
a recept s mletou rascou kupuje mletú (`VARIANTS` v `logic.ts`). Poradie slov („čierne korenie celé“) tvar nemení.

Poradie učí len skutočný nákup v aspoň dvoch rôznych dňoch (bloček alebo odškrtnutá vlastná položka, `bought_names`). Zápis bez nákupu, jeden nákup
ani surovina z receptu poradie nemenia; značka piva stačí kúpená raz.

Učenie (`optionsFor`): body za nákup na bločku (po 90 dňoch polovičné) a polovičné za deň odškrtnutého nákupu (180 dní). Kúpené ide prvé, pri značkovom tovare
značky („pivo“ → Radegast, Kozel). Značka sa ponúkne sama, len keď domácnosť pod ňou kupuje iba túto vec. Názov mimo `GENERAL` („maslo“) sa začne
pýtať, keď domácnosť kupuje aspoň dve jeho značky či druhy.

**Slabé miesta:** husacie prsia a stehná majú cenu za kilo celej husi, naozaj sú drahšie; olivy, maliny, mandarínky a cottage sa líšia viac; sezónne druhy (slivky, čerešne, višne, kaleráb, rebarbora) nemajú v zime cenu a doplnia sa samy;
asi 50 zriedkavých surovín Košík nemá. E-shop vracia najviac 30 výrobkov na kategóriu. Výživa a alergény výrobkov sú uložené, appka ich zatiaľ neukazuje.
