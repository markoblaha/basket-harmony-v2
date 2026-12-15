# Priebeh auditu a checkpoint

## Checkpoint – 2. 12. 2026, neskoré popoludnie (schválené návrhy v testovacej appke)

Rozhodnutie majiteľa: „Vykonaj všetky opravy okrem čísla 3 – nadpisy nebudeme riešiť.“
- **V testovacej appke** (`design/v2-mobile-redesign`): `d3b42e9` UI-018/UX-007/UX-006, `762840f` UX-008, `568138c` UX-012,
  `5957945` UI-028, `3ba09ea` UI-026 → Verified. **UI-021** späť na Confirmed – veľké nadpisy zamietnuté (náhľad vrátený
  `3b682cc`), zostáva etapa 3 (hlavičky Párovania a Hľadania, jednotné „Späť“).
- Overené na nasadenej adrese: nahlad.cjs 14/14 kontrol schválených návrhov, témy (Jantár/Smaragd/Indigo tmavá, Grafit svetlá),
  preklikanie 10 × 36 obrazoviek 0, audit-ui 11 × 36 obrazoviek 0 (aj axe; jednorazová 404 pri 360 px sa nezopakovala),
  panely svetlé/tmavé 0, nákup 10/10, pridávanie 14/14.
- Pozor: paralelná relácia v ten istý deň upravila bubliny „Často kupuješ“ (`0f54b1d`, `5d58b75`, `39da19f`) aj test
  `testy/pridavanie.cjs` – starý test proti novej appke hlási „bublina neukazuje 3“, nová verzia prejde. Náhľadová vetva
  je s testovacou zlúčená.

### Ďalší konkrétny krok
1. Rozhodnutie k FUNCTIONAL-004 a k času receptu slovami.
2. Etapa 3: jeden panel + zameranie VoiceOver (A11Y-007), jednotné hlavičky detailov (UI-021).
3. Overiť na skutočnom iPhone (Safari: písmo, sklo hlášky, plynulosť konca nákupu).

## Checkpoint – 2. 12. 2026, popoludní (etapa 1 a náhľad návrhov)

Pokyn majiteľa: „sprav to profesionálne a všetko skontroluj“ – zvolený postup: neviditeľné opravy rovno do testovacej appky,
viditeľné návrhy len v náhľadovej vetve s porovnaním Pred/Po (stav a tabuľky v `UI_UX_AUDIT.md`, kap. 4).
- **Etapa 1** (`97833af`, testovacia): UX-010, UX-011, UX-013, A11Y-008, A11Y-009 → Verified; UX-009 Verified s inou opravou
  (dôvod v registri); UI-021 len časť (320 px, „Späť“). Overené na nasadenej adrese: overenie1.cjs 24/24, preklikanie
  10 vzhľadov × 36 obrazoviek 0, audit-ui 11 veľkostí × 36 obrazoviek 0 (aj axe), panely svetlé/tmavé 0, nákup 10/10, pridávanie 13/13.
- **FUNCTIONAL-003** (`c7f1d80`, testovacia, Verified): varenie – „0 undefined“ a čipy z inej skupiny surovín.
  **FUNCTIONAL-004** (nové, Requires Approval): čipy pri kroku bez skupiny / pri ďalšej zmienke.
- **Náhľad** (vetva `claude/quirky-ride-fzrike`, commity `f0c9a5c`–`37998a5`): UI-018, UX-006, UX-007, UI-021, UX-008, UX-012,
  UI-028, UI-026 → Requires Approval. `npm run check` 510 testov; každý commit samostatne prejde `tsc`.

### Ďalší konkrétny krok
1. Majiteľ prejde porovnanie Pred/Po a povie, ktoré návrhy prevziať → `git cherry-pick` do `design/v2-mobile-redesign`.
2. Rozhodnutie k FUNCTIONAL-004 a k času receptu slovami; potom etapa 3 (jeden panel + zameranie VoiceOver, A11Y-007).

## Checkpoint – 2. 12. 2026 (audit dizajnu celého frontendu)

Podnet majiteľa: skontrolovať dizajn všetkých kariet, notifikácie, animácie a celkový vzhľad – či je na úrovni veľkého štúdia
– a spísať, čo vylepšiť. Výsledok: **`UI_UX_AUDIT.md`** (verdikt, silné stránky, 23 zistení v 8 oblastiach, postup v 5 etapách,
5 rozhodnutí pre majiteľa). V registri UI-018–UI-028, UX-006–UX-013, A11Y-007–A11Y-009, FRONTEND-003 (stav realizácie v checkpointe vyššie).
- Overené na testovacej appke: `audit-ui.cjs` 36 obrazoviek × 320/390/1440 px (0 nálezov rozloženia, axe len
  label-content-name-mismatch 37×), `panely.cjs` svetlé aj tmavé 0 nálezov, `nakup.cjs` 10/10, `pridavanie.cjs` 13/13,
  vlastný skript stavov a prechodov (snímky po 60–150 ms), Smaragd tmavá / Grafit svetlá / Indigo tmavá bez nálezov.
- Neoverené: Safari na iPhone, VoiceOver naživo, plynulosť na telefóne.

### Ďalší konkrétny krok
1. Odpovede majiteľa na 5 rozhodnutí v `UI_UX_AUDIT.md` (kap. 4).
2. Etapa 1 (rýchle opravy bez zmeny vzhľadu) – dá sa začať hneď po súhlase.

## Checkpoint – 1. 12. 2026 (kontrola backendu pred zlúčením do `main`)

Podnet majiteľa: skontrolovať celý backend testovacej appky, napojenie na frontend, AI, nahrávanie bločkov – podklad
na zlúčenie do `main`. Výsledok: **`RELEASE_READINESS_REPORT.md` – PODMIENEČNE ÁNO** (5 podmienok, postup v 10 krokoch).
- Overené: napojenie (typy z DB vs. `database.types.ts`, oprávnenia na stĺpce), RLS a oprávnenia funkcií, záznamy 24 h,
  všetky AI funkcie naživo, bloček cez obrazovku (`testy/blocek.cjs` – nový, `BIG=1`), nákup 8/8, pridávanie 13/13, hlas 13/13,
  `npm run check`, `deno check`, advisor oboch DB.
- Ostrá DB = presne migrácie repozitára po 20. 10. (rozdiely len komentáre a `\r`); skúška nanečisto (`supabase/tests/skuska_migracii.sh`)
  → 33 migrácií na schéme ostrej DB = testovacia DB (99/99 skupín `odtlacok.sql`), `core_test.sql` 158/0 (opravené 3 zastarané kontroly),
  `price_model_test.sql` 16/0.
- Nové zistenia: FUNCTIONAL-002 (opravené, overené), DEVOPS-009 (042 auto_size – rozhodnutie majiteľa), DEVOPS-010 (overené),
  DEVOPS-011 (staršie `_shared` v 6 funkciách testu), BACKEND-001 (kredit Gemini).

### Ďalší konkrétny krok
1. Odpoveď majiteľa na DEVOPS-009 (042) a pokyn na nasadenie do ostrej → postup v `RELEASE_READINESS_REPORT.md`.
2. Pred tým majiteľ: automatické dobíjanie kreditu Gemini (BACKEND-001).

## Checkpoint – 29. 11. 2026, neskoro večer (posledný stav)

Podnet majiteľa: názvy receptov v bublinách skrátené „…“ pôsobia amatérsky; náhľad návrhu „jeden riadok na produkt“.
- **UI-008** hotové: nový skript `tools/trunc.cjs` (scratchpad) prejde všetky obrazovky a nájde skrátený text – 42 → 6 (zámerné:
  malý nadpis lišty, náhľad kroku pri varení). Názvy sa zalamujú, karta plánu širšia, zdvojený názov zoznamu a receptu sa neopakuje.
- **UI-009** Domov prepracovaný podľa snímky majiteľa (jedna hlavná akcia, celé názvy, jasné ikony, bez opakovania), **A11Y-005**.
  Na telefóne majiteľa bola ešte stará verzia (service worker použije uloženú kópiu, keď sieť neodpovie do 1,2 s) – stačí appku zavrieť a otvoriť.
- **Kontrola typografie a dizajnu** (pokyn majiteľa): inventár 4 612 textov (`tools/typo.cjs`), kontrolné hárky všetkých obrazoviek, opravy UI-010–012, CONTENT-005, A11Y-006.
- **N-10 Dizajn 2.0:** prvý mockup (artefakt) odmietnutý – robený bez vizuálnej kontroly (poučenie: nikdy neposielať dizajn bez vlastných fotiek). Nový náhľad `/dizajn` (src/features/dizajn) nad skutočnými dátami, 3 témy, overený fotkami; čaká na názor majiteľa.
- **UI-015 téma Bistro** (Ľan / Noc) v celej appke – Viac → Vzhľad; testy preklikania majú 6 vzhľadov.
- **CONTENT-003** spresnené (dopísanie sčíta, recept po vlastnej položke = 2 riadky); náhľad návrhu poslaný – čaká na súhlas (zmena DB).

### Ďalší konkrétny krok
1. Po súhlase s CONTENT-003: migrácia (add_item spojí riadok, hodnota používateľa hlavná, potreby receptov v poznámke), core_test, UI upozornenie.
2. Funkčný audit: bloček, plán týždňa, Ochutnávač, zmena hesla; ESLint (70 chýb prístupnosti).

## Checkpoint – 29. 11. 2026, večer

Podnet majiteľa (snímky z iPhonu): text mimo bublín a krivé prvky. Opravené a nasadené do testovacej appky:
- **UI-003** prepínač – rovnaké šírky, text v strede posuvnej plochy (predtým až 11 px vedľa), písmo clamp(13–15 px).
- **UI-004** tlačidlá s dlhým textom sa zalomia (panel Pridať suroviny).
- **UI-005** Plán týždňa pri 320 px, **UI-006** riadok jazyka pri 320 px.
- **DEVOPS-008** nová kontrola „text mimo bubliny“ v preklikaní + `testy/panely.cjs` (8 panelov). Celá appka: 36 obrazoviek
  × 320/390/430 px + Sklo tmavé 360/430 px a 8 panelov × 320/390 px = **0 nálezov**.
- Overené na testovacej appke: prepínač zarovnaný, tlačidlo panela drží text, tok nákupu 8/8.

Obmedzenie: kontroly bežia v Chromiu, nie v Safari na iPhone – písmo môže byť na iPhone o pár pixelov širšie. Ak majiteľ nájde
ďalšie miesto, stačí snímka.

### Ďalší konkrétny krok
1. Funkčný audit: bloček (1 volanie AI), plán týždňa (Určiť deň, Odstrániť), Ochutnávač (Chcem), zmena hesla.
2. ESLint – 70 chýb prístupnosti po obrazovkách. CONTENT-003 čaká na rozhodnutie majiteľa.

## Checkpoint – 29. 11. 2026, popoludní

- **Opravené (lokálne overené, nasadené do testovacej appky v tomto pushi):** PERFORMANCE-007 (varenie – preload písma Fraunces,
  CLS 0,46 → 0; Recepty – „Načítavam…“ namiesto „0 receptov“, CLS 0,29 → 0), UX-004 (História po znovunačítaní – nakup.cjs 3/3).
- UI-002 = falošný nález (detektor porovnáva už po riadkoch textu).
- **Funkčný test recept → nákup:** nový zoznam na zajtra s 18 položkami, plán receptu, Domov so štítkom Nové; otázka CONTENT-003
  (spájanie a zaokrúhľovanie množstiev).
- Pushe po väčších celkoch (po označení GitHub účtu 28. 11.).

### Ďalší konkrétny krok
1. Funkčný audit: bloček (1 volanie AI), plán týždňa (Určiť deň, Odstrániť z plánu), Ochutnávač (Chcem), zmena hesla (bez odoslania e-mailu).
2. ESLint – 70 chýb prístupnosti (klikateľné div/span bez klávesnice) postupne.
3. Edge funkcie s novým guard.ts nasadiť pri ďalšej zmene AI; nákladové limity rieši majiteľ na konci.

## Checkpoint – 29. 11. 2026 (ráno)

GitHub opäť funguje (majiteľ účet odblokoval a pripojil). Všetko odoslané: `claude/elegant-faraday-o3dy12` aj testovacia appka
`design/v2-mobile-redesign` = `4428c57` + tento checkpoint. Testovacia appka nasadená (index-CzgLiDMu.js, ~3 min po pushi), hlavičky OK,
preklikanie 4 vzhľady × 36 obrazoviek 0 nálezov, tok nákupu 8/8 (2 z 3 behov krok 8 – UX-004, načasovanie po znovunačítaní).

### Ďalší konkrétny krok
1. PERFORMANCE-007 (Recepty 0,29, varenie 0,46), UI-002 (varenie 320 px), UX-004.
2. Funkčný audit: bloček, recepty → nákup, plán týždňa, zmena hesla, výpis z banky.
3. ESLint: 70 chýb prístupnosti postupne; edge funkcie s novým guard.ts nasadiť pri ďalšej zmene AI.
4. Menej pushov (po väčších celkoch) a upratať staré vetvy `claude/…` – po označení účtu GitHubom (28. 11.).

## Checkpoint – 28. 11. 2026, relácia 1 – štvrtá časť

**BLOKOVANÉ: GitHub účet majiteľa je označený (flagged)** – „This account is flagged, and therefore cannot authorize a third party
application“. Push aj čítanie z GitHubu vracia 403, testovaciu appku nejde aktualizovať. Majiteľ píše podpore GitHubu; dovtedy sa
pracuje lokálne a commity sa zálohujú do balíka (`git bundle`, posielaný majiteľovi). Rozhodnutie majiteľa: počkať, nie obchádzať cez
Cloudflare API.

- Neodoslané commity od `37ddac8` (posledný na GitHube): N-2 (CI, ESLint, testy v zostavení), N-1 (strop AI, 3 domácnosti), N-3
  (client_errors + mazanie po 30 dňoch, súhlas majiteľa), PERFORMANCE-006 (kategória receptov CLS 0), dokumentácia.
- Testovacia appka (`design/v2-mobile-redesign`) dostala push `37ddac8`, ale Cloudflare ho nepostavil (rovnaký commit už postavený pre
  auditnú vetvu) – stále beží ranná verzia. Prvý ďalší push by mal spustiť zostavenie; overiť `index-*.js` na testovacej adrese.
- Databáza (testovacia) už má: `20261128125237_ai_global_cap_household_limit`, `20261128125441_client_errors`,
  `20261128131722_client_errors_retention`. Edge funkcie s novým `guard.ts` (AI_GLOBAL_LIMIT) ešte nenasadené.
- Náklady AI: majiteľ rieši na konci (cca 5 €/mesiac na domácnosť); poistka N-1 zatiaľ ostáva.

### Ďalší konkrétny krok
1. Po odznačení GitHubu: `git push origin claude/elegant-faraday-o3dy12` a `git push origin HEAD:design/v2-mobile-redesign`, počkať na nové
   `index-*.js` na testovacej adrese, spustiť `testy/nakup.cjs` a preklikanie; ak Cloudflare nestavia, majiteľ pozrie Workers → Deployments.
2. PERFORMANCE-007 (Recepty 0,29, varenie 0,46), UI-002 (varenie 320 px).
3. Funkčný audit: bloček, recepty → nákup, plán týždňa, zmena hesla, výpis z banky.
4. ESLint: 70 chýb prístupnosti (klikateľné prvky bez klávesnice) postupne opraviť.

## Checkpoint – 28. 11. 2026, relácia 1 – tretia časť

Majiteľ: „Pokračuj“ (bez pokynu na prenos do testovacej appky, 2. účet ani core_test → nerobené).

### Hotovo
- **FRONTEND-001** ErrorBoundary pre appku aj obrazovku – overené na náhľade (podstrčený pád → hláška, lišta, Domov).
- **PERFORMANCE-005** Výdavky: obsah pod súhrnom sa ukáže naraz → CLS 0,000 vo všetkých obdobiach (náhľad) – Verified.
- **PERFORMANCE-004** react-dom/client v balíku `react`: hlavný súbor 784 → 573 kB (gzip 257 → 191 kB); Lighthouse prvé
  načítanie bez zmeny (LCP 3,5 s) – úspora pri aktualizáciách. Ďalej návrh N-5.
- **PERFORMANCE-006** (nové) kategória receptov CLS až 0,71 – príčina nie sú ceny (overené a vrátené), treba snímky.
- `PROJECT_INVENTORY.md` (routy, roly, dáta, siroty), `PROPOSED_CHANGES.md` (N-1 až N-9 na schválenie), FRONTEND-002.
- Register: 42 zistení – stav v `ISSUE_REGISTER.md`.
- Regresia na náhľadovej adrese po všetkých zmenách: preklikanie 4 vzhľady × 36 obrazoviek **0 nálezov**, tok nákupu 8/8,
  `npm run check` 471 testov. Texty mimo `t()`: len názov značky a vzor adresy (pravidlo dodržané). `PRIVACY_AUDIT.md` – prvá verzia.

### Ďalší konkrétny krok (relácia 2)
1. Čakať na rozhodnutia k `PROPOSED_CHANGES.md` (najmä N-1 strop AI, N-2 CI, N-3 hlásenie chýb, N-7 druhý účet) a k prenosu
   do testovacej appky; schválené vykonať.
2. PERFORMANCE-006 (snímky prvej sekundy kategórie receptov), PERFORMANCE-002.
3. Funkčný audit: bloček (nahratie súboru v testovacej DB – stojí 1 volanie AI), recepty → nákup, plán týždňa, zmena hesla,
   pozvánka (po N-7), výpis z banky.
4. Hlbšia kontrola kódu frontendu: texty mimo `t()`, chyby bez hlášky v mutáciách, cleanup efektov, mŕtvy kód (siroty z inventára).
5. Súkromie (`PRIVACY_AUDIT.md`): spracúvané údaje, Gemini, vymazanie účtu, export; otázky pre právnika.

## Checkpoint – 28. 11. 2026, relácia 1 – druhá časť

**Rozhodnutie majiteľa:** cieľ je produkt pre tisíce ľudí; teraz sa pracuje len na testovacej verzii, zlúčenie do `main`
až keď bude spokojný. Vetva `claude/elegant-faraday-o3dy12`, náhľad: https://claude-elegant-faraday-o3dy12-basket-harmony-v2.markoblaha.workers.dev
(testovacia DB). Testovacia appka `design-v2-mobile-redesign…` zatiaľ zmeny nemá – prenesú sa, keď ich majiteľ schváli.

### Hotovo v pokračovaní
- **Nezlúčená vetva `claude/focused-dijkstra-j60n2h` (13.–15. 11.)** – zdroj kódu, ktorý bežal v testovacej DB, ale nie v appke
  (hlas: len nákup, slovník domácnosti, lacnejší model, „Kam uložiť“; rozpočet AI; zmena hesla; opravy z kontroly backendu).
  Na pokyn majiteľa zlúčená do auditnej vetvy, konflikty vyriešené, zdvojené migrácie odstránené (DEVOPS-005 → Fixed).
- Overené na náhľadovej adrese: hlas 13/13 (podvrhnutá AI, bez nákladov), nákup 8/8, pridávanie 13/13, preklikanie
  4 vzhľady × 36 obrazoviek 0 nálezov, `npm run check` 471 testov.
- **Opravy overené na náhľadovej adrese:** A11Y-001 karty (tlačidlo v tlačidle), A11Y-002 kontrast tmavého Skla,
  A11Y-003 galéria fotiek a klávesnica, UI-001 prekryv pri 320 px, DEVOPS-007 detektor prekrytí.
- **Čiastočne:** PERFORMANCE-005 Výdavky CLS 0,63–0,69 → 0,12–0,20 (cieľ 0,1; zvyšok = bloky pod grafom mesiacov).
- Register: 39 zistení (P1 4, P2 10, P3 21, P4 4); Verified 9, Fixed 3, In Progress 2, Requires Approval 9, Open/Confirmed 16.

### Ďalší konkrétny krok (relácia 2)
1. PERFORMANCE-005 dokončiť (rezervovať výšku grafu mesiacov a karty kategórií; kategória receptov CLS 0,26 – obrázky bez rozmerov?).
2. Inventár (`PROJECT_INVENTORY.md`) a kontrola kódu frontendu (chyby bez hlášky, texty mimo `t()`, mŕtvy kód, cleanup efektov).
3. PERFORMANCE-004: čo je v hlavnom balíku 780 kB (zdrojové mapy) a návrh rozdelenia.
4. Funkčný audit ďalších tokov: bloček, recepty → nákup, pozvánka, plán týždňa, zmena hesla (nová z vetvy 15. 11.).
5. Návrhy na schválenie (`PROPOSED_CHANGES.md`): CI + ESLint, hlásenie chýb, úplná CSP, globálny strop AI a limit domácností
   (SECURITY-004 – pre tisíce používateľov dôležité), kontrolný zoznam pre iPhone.

## Checkpoint – 28. 11. 2026, relácia 1 (prvá časť)

**Vetva:** `claude/elegant-faraday-o3dy12` (vychádza z `design/v2-mobile-redesign` @ `caf9a3a`). Bez Pull Requestu, bez
zmien v ostrej DB, nič nenasadené do Supabase. Push vetvy postaví v Cloudflare vlastnú náhľadovú adresu
(testovacia appka `design-v2-mobile-redesign…` sa nemení, kým majiteľ vetvu nezlúči).

### Hotovo (fázy 1–2 čiastočne, 4–5 pre prvé opravy)

- Zadanie uložené (`MASTER_AUDIT_INSTRUCTIONS.md`), výklad a rozpory (`MASTER_AUDIT_PLAN.md`), pravidlo v `CLAUDE.md`.
- Register `issues.json` → `ISSUE_REGISTER.md` (**39 zistení**: P0 0, P1 4, P2 10, P3 21, P4 4).
- Baseline: `npm run check`, E2E nákup a pridávanie, preklikanie 11 veľkostí × 36 obrazoviek, axe (2 vzhľady), klávesnica,
  Lighthouse 3×, volania Supabase, stavy offline/500/401/pomalá sieť → `TEST_RESULTS_2026-11-28.md`.
- Bezpečnosť + DB (nezávislý recenzent): izolácia domácností drží, 25 zistení → `SECURITY_AUDIT.md`.
- Dáta knihy receptov: 1 422 receptov, všetky so zdrojom/postupom/surovinami; CONTENT-001, CONTENT-002.
- **Opravy (overené):** UX-001 prázdne varenie, UX-002 vypršané prihlásenie bez cesty, UX-003 „0 €“ počas načítania.
- **Overené na náhľadovej adrese vetvy** (`claude-elegant-faraday-o3dy12-basket-harmony-v2.markoblaha.workers.dev`):
  UX-001, UX-002, bezpečnostné hlavičky (5/5), recept a varenie v preklikaní (DEVOPS-003). Nové: A11Y-004, DEVOPS-007.
- **Opravy (len lokálne overenie):** DEVOPS-004 `.env.development` → testovacia DB; SECURITY-005 čiastočne
  (`public/_headers` bez úplnej CSP); DEVOPS-003 id receptu v preklikaní; DEVOPS-005 + SECURITY-003 obnovené 3 migrácie
  (zhoda MD5 s testovacou DB) a read-statement s poistkou AI + text `error.AI_MONTH_LIMIT`.

### Neotestované / blokované

- WebKit (Safari), Firefox, skutočný iPhone – nie sú v prostredí (kontrolný zoznam pre majiteľa: ďalšia relácia).
- Viac členov jednej domácnosti (žiadosti, sledovanie nákupu, súkromné zoznamy, realtime) – čaká na O-3.
- `core_test.sql` – čaká na O-2. Ostrá DB – len advisors.
- Inventár obrazoviek a kontrola kódu frontendu: recenzent spadol na limit používania → `PROJECT_INVENTORY.md`
  a `ARCHITECTURE_REVIEW.md` ešte nevznikli.
- Čítačka obrazovky, zväčšené písmo, 200 % zoom, predplatné a obchody s appkami (zatiaľ neexistujú – budúce).

### Otázky pre majiteľa

- ~~O-1~~ **Rozhodnuté 28. 11.:** konečný produkt pre tisíce ľudí; teraz len testovacia verzia, zlúčenie neskôr.
- **O-2** Smiem spustiť `supabase/tests/core_test.sql` v testovacej DB? (obsahuje `delete` vo vnútri bloku, ktorý sa vráti späť)
- **O-3** Smiem v testovacej DB vytvoriť 2. testovací účet ako člena testovacej domácnosti?
- **O-4** Ostrá DB: majiteľ teraz pracuje len na testovacej verzii – SECURITY-001/002 sa riešia pri zlúčení (alebo skôr na jeho pokyn).
- **O-5** Pridať GitHub kontrolu pred nasadením + ESLint (DEVOPS-001)? Hlásenie chýb z prevádzky (DEVOPS-002)?

### Ďalší konkrétny krok (relácia 2)

1. DEVOPS-005 dokončiť: porovnať nasadené `parse-voice` v13 a `voice-live-token` v9 s repozitárom (get_edge_function →
   súbor v scratchpade → `diff`), pôvod tabuľky `_upload_steps`.
2. Inventár (`PROJECT_INVENTORY.md`) a kontrola kódu frontendu (chyby bez hlášky, texty mimo `t()`, mŕtvy kód, cleanup efektov).
3. A11Y-001 (karty zoznamov), A11Y-002 (kontrast v prototype + `do-appky.py`), UI-001 (320 px), PERFORMANCE-005 (CLS Výdavkov).
4. Funkčný audit ďalších tokov: bloček, recepty → nákup, pozvánka, plán týždňa (cez UI → DB → refresh).
