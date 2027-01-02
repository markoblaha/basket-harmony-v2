# Register zistení

Vygenerované z `issues.json` (`python3 docs/product-audit/register.py`) – **needitovať ručne**. Stav k 2026-12-02.

| Závažnosť | P0 | P1 | P2 | P3 | P4 | Spolu |
|---|---|---|---|---|---|---|
| Počet | 0 | 7 | 39 | 48 | 7 | 101 |

Stavy: Open 15, Confirmed 11, In Progress 2, Fixed 32, Verified 28, Requires Approval 12, Not Applicable 1.  
Kategórie: UI 28, UX 13, A11Y 9, FRONTEND 3, BACKEND 2, DATABASE 3, SECURITY 11, PERFORMANCE 8, FUNCTIONAL 4, PRIVACY 3, CONTENT 6, DEVOPS 11.

| ID | Záv. | Stav | Názov | Istota |
|---|---|---|---|---|
| [BACKEND-001](#backend-001) | P1 | Open | Došiel predplatený kredit Gemini – celá AI (bločky, hlas, recepty) prestala fungovať v oboch DB | confirmed |
| [DEVOPS-005](#devops-005) | P1 | Fixed | Kód a migrácie nasadené v testovacej DB nie sú v gite (mesačný rozpočet AI, poistka read-statement) | confirmed |
| [DEVOPS-009](#devops-009) | P1 | Requires Approval | Migrácia 20261113000042_auto_size nie je v žiadnej DB – rozpracovaná, nikdy netestovaná | confirmed |
| [PERFORMANCE-010](#performance-010) | P1 | Fixed | Pomalý štart (tmavá obrazovka), trhanie pri posúvaní a prepínaní | confirmed |
| [PRIVACY-001](#privacy-001) | P1 | Requires Approval | Zásady súkromia nemajú prevádzkovateľa ani kontakt; nepotvrdený platený plán Gemini API | confirmed |
| [SECURITY-001](#security-001) | P1 | Requires Approval | OSTRÁ DB: vnútorné funkcie párovania bločkov môže volať ktokoľvek prihlásený (zápis do cudzej domácnosti) | confirmed |
| [SECURITY-002](#security-002) | P1 | Requires Approval | OSTRÁ DB: AI funkcie pravdepodobne chráni len prihlásenie – ktokoľvek s účtom míňa Gemini | hypothesis |
| [A11Y-001](#a11y-001) | P2 | Verified | Karty zoznamov: tlačidlo v tlačidle a aria-label prekrýva obsah karty | confirmed |
| [A11Y-007](#a11y-007) | P2 | Confirmed | Panely a dialógy nepresunú zameranie, nedržia ho vnútri ani ho nevrátia; pozadie nie je inert | confirmed |
| [BACKEND-002](#backend-002) | P2 | Fixed | Celkový mesačný rozpočet AI domácnosti (aj bločky a zjednotenie produktov) blokuje hlas a recepty – deň s veľa bločkami na začiatku mesiaca vypne hlas na 1–2 dni | confirmed |
| [CONTENT-005](#content-005) | P2 | Fixed | Texty: dátum „19. 9.“ rozdelený na dva riadky, „každých 2.4 dní“ s bodkou, „Sviečka zdražel“ (zlý rod), „1150 %“ bez medzery | confirmed |
| [CONTENT-006](#content-006) | P2 | Fixed | Recept → nákup: „4 strúčiky cesnaku“ kúpi 4 hlavičky; pri presnom množstve (4 cibule, 750 g mäsa) chýba „potrebné“ | confirmed |
| [DEVOPS-001](#devops-001) | P2 | Fixed | Chýba automatická kontrola pred nasadením (CI) a lint | confirmed |
| [DEVOPS-002](#devops-002) | P2 | Verified | Žiadne hlásenie chýb z prevádzky (frontend ani edge funkcie) | confirmed |
| [DEVOPS-004](#devops-004) | P2 | Fixed | `npm run dev` sa pripájal na OSTRÚ databázu | confirmed |
| [DEVOPS-010](#devops-010) | P2 | Verified | core_test.sql nikdy nebežal celý – 3 zastarané kontroly; teraz 158 OK na kópii schémy ostrej DB | confirmed |
| [DEVOPS-011](#devops-011) | P2 | Open | 6 z 8 edge funkcií v testovacej DB beží so staršími spoločnými súbormi než repozitár | confirmed |
| [FRONTEND-001](#frontend-001) | P2 | Verified | Chýbal ErrorBoundary – chyba jednej obrazovky by zhodila celú appku (biela obrazovka) | confirmed |
| [FUNCTIONAL-001](#functional-001) | P2 | Fixed | Odhad ceny „Maslo“ z výrobku „Bageta s maslom a cesnakom“ | confirmed |
| [FUNCTIONAL-002](#functional-002) | P2 | Verified | Po bločku sa zjednotilo najviac 20 nových produktov – zvyšok ostal so surovým názvom z pokladne | confirmed |
| [FUNCTIONAL-003](#functional-003) | P2 | Verified | Varenie: čip suroviny „0 undefined“ a množstvá pri kroku z inej časti receptu | confirmed |
| [PERFORMANCE-004](#performance-004) | P2 | In Progress | Prvé načítanie na mobile: LCP 3,2–3,5 s (cieľ ≤ 2,5 s), hlavný JS 257 KiB a CSS 82 KiB blokuje vykreslenie | confirmed |
| [PERFORMANCE-005](#performance-005) | P2 | Verified | Výdavky: obsah pri načítaní poskakoval (CLS 0,52–0,69, cieľ ≤ 0,1) | confirmed |
| [PERFORMANCE-006](#performance-006) | P2 | Fixed | Kategória receptov: karty po otvorení preskočia (CLS Polievky 0,71, Všetky 0,06–0,26) | confirmed |
| [PERFORMANCE-007](#performance-007) | P2 | Fixed | Recepty (pri prvom načítaní) a varenie: obsah poskakuje (CLS 0,29 a 0,46) | confirmed |
| [SECURITY-003](#security-003) | P2 | Fixed | read-statement v repozitári nemá poistku AI (12 MB volania Gemini bez limitu) | confirmed |
| [SECURITY-004](#security-004) | P2 | Requires Approval | Limity AI a úložiska sú na domácnosť – otvorená registrácia a neobmedzené domácnosti ich násobia | hypothesis |
| [SECURITY-005](#security-005) | P2 | In Progress | Appka neposiela bezpečnostné hlavičky (CSP, clickjacking, nosniff, Referrer/Permissions-Policy) | confirmed |
| [UI-003](#ui-003) | P2 | Fixed | Prepínač (Z toho, čo mám | Najrýchlejšie | Najlacnejšie a ďalšie) krivý – zvolená plocha nesedí na texte | confirmed |
| [UI-004](#ui-004) | P2 | Fixed | Dlhý text v tlačidle vyteká mimo tlačidla (Vytvoriť zoznam „…dlhý názov receptu…“) | confirmed |
| [UI-008](#ui-008) | P2 | Fixed | Názvy receptov, zoznamov a produktov skrátené „…“ (pôsobí neprofesionálne) | confirmed |
| [UI-009](#ui-009) | P2 | Fixed | Domov: karty preplnené a neprehľadné (tlačidlo Nakupovať pri každom zozname, písmená ako avatary, názov nákupu zopakovaný pri recepte, ▶ bez významu) | confirmed |
| [UI-010](#ui-010) | P2 | Fixed | Hľadanie receptov: všetky výsledky s rovnakou ikonou hrnca, hoci recepty z knihy majú fotky | confirmed |
| [UI-013](#ui-013) | P2 | Fixed | Postup a varenie: surovina podfarbená, množstvá inou farbou a menším písmom, zvýraznené aj v náhľade ďalšieho kroku | confirmed |
| [UI-015](#ui-015) | P2 | Fixed | Nová skupina tém Bistro (Ľan / Noc) – dospelý editoriálny vzhľad | confirmed |
| [UI-016](#ui-016) | P2 | Fixed | 5 farebných tém (Jantár, Oceán, Smaragd, Indigo, Grafit) namiesto Teplej kuchyne, Skla a Bistra | confirmed |
| [UI-017](#ui-017) | P2 | Fixed | Jednotné nadpisy a zvýraznenie potreby do receptu vo farbe témy | confirmed |
| [UI-018](#ui-018) | P2 | Verified | Hláška (toast) je v starom dizajne a má farbu hlavného tlačidla – vyzerá ako tlačidlo, bez ikony | confirmed |
| [UI-020](#ui-020) | P2 | Confirmed | Tri rôzne spodné panely a zdvojené súčiastky (Seg, Stepper, Toggle, 5 avatarov, Button/Btn) – viditeľné rozdiely | confirmed |
| [UI-021](#ui-021) | P2 | Confirmed | Päť druhov hlavičiek, nejednotné „Späť“ a hlavné záložky bez nadpisu | confirmed |
| [UI-026](#ui-026) | P2 | Verified | Žiadne kostry obrazoviek (skeleton) – pri prvom načítaní tri bodky na prázdnej ploche | confirmed |
| [UI-028](#ui-028) | P2 | Verified | Varenie: krok je stena tučného písma s hustým riadkovaním | confirmed |
| [UX-002](#ux-002) | P2 | Verified | Vypršané/zrušené prihlásenie: výzva „Prihlás sa znova“ bez tlačidla na prihlásenie | confirmed |
| [UX-006](#ux-006) | P2 | Verified | Hláška po vytvorení zoznamu je zbytočná (bez slovesa) a ~4 s zakrýva bubliny Často kupuješ | confirmed |
| [UX-008](#ux-008) | P2 | Verified | Chýbajúce bločky: tri rôzne čísla (59 / 60 / 9+) a červené upozornenia na 4 miestach | confirmed |
| [UX-010](#ux-010) | P2 | Verified | Pomlčka „–“ namiesto sumy pôsobí ako chyba | confirmed |
| [A11Y-002](#a11y-002) | P3 | Verified | Tmavé Sklo: slabý kontrast počtu v nadpise a červeného odznaku | confirmed |
| [A11Y-003](#a11y-003) | P3 | Verified | Ochutnávač: galéria fotiek sa nedá ovládať klávesnicou | confirmed |
| [A11Y-004](#a11y-004) | P3 | Open | Varenie vo vzhľade Sklo: oranžové množstvá surovín na fotke sú ťažko čitateľné | hypothesis |
| [A11Y-005](#a11y-005) | P3 | Fixed | Dolná lišta: odznak „9+“ nesedí s textom pre čítačku („Výdavky, 27 čaká“) | confirmed |
| [A11Y-006](#a11y-006) | P3 | Fixed | Typografia: najmenšie písmo 10,5 px, sivý text ilustrácie bločku s kontrastom 3,4:1 | confirmed |
| [A11Y-008](#a11y-008) | P3 | Verified | Obľúbený obchod sa líši len farbou hviezdy (ružová vs. čierna, obe plné) | confirmed |
| [A11Y-009](#a11y-009) | P3 | Verified | Hlasový názov sa nezhoduje s viditeľným textom (axe label-content-name-mismatch, 37×) | confirmed |
| [CONTENT-001](#content-001) | P3 | Requires Approval | Rovnaký zdroj receptov pod rôznymi názvami (Apetit / apetitonline.cz …) | confirmed |
| [CONTENT-004](#content-004) | P3 | Fixed | Suroviny bez množstva mali v nákupe poznámku „potrebné 0 undefined“ | confirmed |
| [DATABASE-001](#database-001) | P3 | Open | Chýbajú kontroly (CHECK) na sumy a množstvá bločkov a nákladov AI | confirmed |
| [DATABASE-002](#database-002) | P3 | Open | Cudzie kľúče bez indexu (31 test / 25 ostrá) a RLS politiky s `auth.uid()` vyhodnocovaným pre každý riadok (11 / 4) | confirmed |
| [DEVOPS-003](#devops-003) | P3 | Verified | Preklikanie netestovalo detail receptu ani varenie (zastarané id receptu) | confirmed |
| [DEVOPS-006](#devops-006) | P3 | Open | npm audit: zraniteľnosti len vo vývojových knižniciach (vitest/tinypool, undici cez wrangler) | confirmed |
| [DEVOPS-008](#devops-008) | P3 | Fixed | Automatická kontrola nevidela text mimo bubliny (tlačidlá, štítky, prepínače) | confirmed |
| [FRONTEND-003](#frontend-003) | P3 | Confirmed | 22 súborov štýlov (~430 kB) závislých od poradia, 136× !important, mŕtve štýly zrušených tém | confirmed |
| [FUNCTIONAL-004](#functional-004) | P3 | Requires Approval | Varenie: krok bez skupiny ukazuje pri čipe množstvo z niektorej skupiny (voda na varenie = voda do cesta) | confirmed |
| [PERFORMANCE-001](#performance-001) | P3 | Confirmed | Nákupy: samostatný dotaz na položky za každý zoznam (N+1) | confirmed |
| [PERFORMANCE-002](#performance-002) | P3 | Confirmed | Pri štarte sa domácnosti načítajú dvakrát | confirmed |
| [PERFORMANCE-003](#performance-003) | P3 | Confirmed | Prvé spustenie stiahne celú knihu receptov (~4,9 MB údajov) už na Domove | confirmed |
| [PRIVACY-002](#privacy-002) | P3 | Open | Súkromný zoznam: iný člen domácnosti môže cez `list_price_hints` vidieť jeho položky | hypothesis |
| [PRIVACY-003](#privacy-003) | P3 | Open | Po odchode posledného člena ostanú fotky bločkov v úložisku navždy | hypothesis |
| [SECURITY-006](#security-006) | P3 | Requires Approval | Predvolené práva: nové tabuľky dostanú ALL pre anon aj authenticated, nové funkcie EXECUTE | confirmed |
| [SECURITY-007](#security-007) | P3 | Open | Testovacia DB: pomocná tabuľka `_upload_steps` s plnými právami pre anon, mimo migrácií | confirmed |
| [SECURITY-008](#security-008) | P3 | Open | Edge funkcie vracajú klientovi vnútorný text chyby (`detail`) | confirmed |
| [SECURITY-009](#security-009) | P3 | Open | Import receptu z odkazu: ochrana pred SSRF len podľa mena servera, presmerovania sa sledujú pred kontrolou | hypothesis |
| [SECURITY-010](#security-010) | P3 | Requires Approval | Vypnutá ochrana pred uniknutými heslami (test aj ostrá) | confirmed |
| [UI-001](#ui-001) | P3 | Verified | Šírka 320 px: orezané texty na Domove a v poli zoznamu | confirmed |
| [UI-002](#ui-002) | P3 | Not Applicable | Varenie pri 320 px: zvýraznené suroviny v kroku sa prekrývajú medzi riadkami | hypothesis |
| [UI-005](#ui-005) | P3 | Fixed | Plán týždňa pri 320 px: názov receptu sa láme uprostred slova, podnadpis 9 riadkov | confirmed |
| [UI-006](#ui-006) | P3 | Fixed | Viac pri 320 px: názov riadku jazyka skrátený na „J a…“ | confirmed |
| [UI-007](#ui-007) | P3 | Fixed | Položka z receptu: mätúce dve čísla („250 g · potrebné 65 g“), cena za jednotku len pri vážených | confirmed |
| [UI-011](#ui-011) | P3 | Fixed | Nákupy: dlhý názov zoznamu zalomený do 5 riadkov (vedľa avatar, cena a košík) | confirmed |
| [UI-012](#ui-012) | P3 | Fixed | Zoznam (Sklo): dlhý názov receptu VEĽKÝMI PÍSMENAMI na 3 riadky | confirmed |
| [UI-019](#ui-019) | P3 | Requires Approval | Štyri rodiny upozornení s rôznym vzhľadom (bublina, hláška hore/dole, banner, plochý pásik Bez signálu) | confirmed |
| [UI-022](#ui-022) | P3 | Confirmed | Nadpisy sekcií v dvoch štýloch (VEĽKÉ riedke písmená vs. tučná veta) | confirmed |
| [UI-023](#ui-023) | P3 | Confirmed | Dve sady ikon vedľa seba (Phosphor + Lucide) | confirmed |
| [UI-024](#ui-024) | P3 | Requires Approval | Farba „hotovo“ a „vybrané“ nemá pravidlo (zelená vs. farba témy vs. čierna) | confirmed |
| [UI-025](#ui-025) | P3 | Confirmed | Dizajnové hodnoty sa nepoužívajú: 38 veľkostí písma, 24 hrúbok, 47 zaoblení, 257 tieňov, 34 vrstiev, ~1 470 farieb natvrdo | confirmed |
| [UI-027](#ui-027) | P3 | Confirmed | Animácie bez spoločného rytmu: 86 dĺžok, 32 kriviek, 383 dĺžok natvrdo | confirmed |
| [UX-001](#ux-001) | P3 | Verified | Varenie neznámeho receptu = prázdna obrazovka bez cesty späť | confirmed |
| [UX-003](#ux-003) | P3 | Verified | Výdavky počas načítania ukazujú „Minuté 0 €“ | confirmed |
| [UX-004](#ux-004) | P3 | Fixed | Po znovunačítaní stránky História chvíľu neukazuje práve dokončený nákup | confirmed |
| [UX-005](#ux-005) | P3 | Fixed | Domov ukazoval len jeden zoznam – majiteľ musel prechádzať do Nákupov | confirmed |
| [UX-007](#ux-007) | P3 | Verified | Naraz len jedna hláška – nová prepíše starú (aj chybu) | confirmed |
| [UX-009](#ux-009) | P3 | Verified | Upozornenia: prepínače svietia naplno, hoci telefón upozornenia zakázal | confirmed |
| [UX-011](#ux-011) | P3 | Verified | Chybové a prázdne obrazovky každá iná; súhrny pôsobia rozporne | confirmed |
| [UX-012](#ux-012) | P3 | Verified | Koniec nákupu trvá ~3,5 s do použiteľných tlačidiel | confirmed |
| [UX-013](#ux-013) | P3 | Verified | Zlúčenie výrobkov sa pýta systémovým oknom prehliadača (window.confirm) | confirmed |
| [CONTENT-002](#content-002) | P4 | Open | Dva recepty s rovnakým názvom (Hrášková polievka, Krupicová kaša) | confirmed |
| [CONTENT-003](#content-003) | P4 | Requires Approval | Suroviny z receptu sa v nákupe spájajú a zaokrúhľujú (2 mrkvy + 75 g → 0,25 kg) | confirmed |
| [DATABASE-003](#database-003) | P4 | Open | Údržba DB: duplicitná pozícia v `favorite_tiles`, search_path `recipe_subcategory_ok`, siroty súkromných zoznamov, Realtime DELETE bez filtra | confirmed |
| [DEVOPS-007](#devops-007) | P4 | Verified | Kontrola prekrytí v preklikaní hlási falošný nález pri texte orezanom posuvnou oblasťou | confirmed |
| [FRONTEND-002](#frontend-002) | P4 | Open | Volania servera mimo `api.ts` (log_voice_live, push) | confirmed |
| [SECURITY-011](#security-011) | P4 | Open | Drobnosti edge funkcií a RPC: idempotencia `add_item` pred kontrolou prístupu, CORS *, service-role kľúč ako apikey, prevzatie push endpointu, pozvať môže každý člen | hypothesis |
| [UI-014](#ui-014) | P4 | Fixed | Prepínače zelené (iOS) mimo farby témy; svetlé Sklo: cena receptu pri nadpise skupiny s kontrastom 3,4:1 | confirmed |


## BACKEND-001

**Došiel predplatený kredit Gemini – celá AI (bločky, hlas, recepty) prestala fungovať v oboch DB** · BACKEND · P1 · Open · istota: confirmed

- **Oblasť / komponent:** Google AI Studio (Billing), edge funkcie
- **Aktuálne:** 30. 11. 2026 15:02 (test) a 21:44–21:49 (ostrá): GEMINI_402 „Your prepayment credits are depleted“ – v ostrej zlyhali 3 bločky, hlas vrátil 502. 1. 12. ráno už AI funguje (kredit dobitý, bločky prečítané znova). Upozornenie nikomu neprišlo; hláška bločku hovorí „Dobi kredit v Google AI Studio“ – pre majiteľa dobré, pre cudzích používateľov nevhodné.
- **Dopad:** Všetky AI funkcie naraz.
- **Oprava:** Majiteľ: v Google AI Studio zapnúť automatické dobíjanie alebo upozornenie na nízky zostatok. Pred verejným spustením: všeobecná hláška pre používateľov + upozornenie prevádzkovateľovi.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** záznamy edge funkcií 30. 11. 2026

## DEVOPS-005

**Kód a migrácie nasadené v testovacej DB nie sú v gite (mesačný rozpočet AI, poistka read-statement)** · DEVOPS · P1 · Fixed · istota: confirmed

- **Oblasť / komponent:** Testovacia DB (3 migrácie z 15. 11.), edge funkcia read-statement v4, `_shared/guard.ts`, `_shared/gemini.ts`
- **Aktuálne:** Zlúčenie „nasadiť všetko z repozitára“ by do ostrej poslalo read-statement bez limitu a bez mesačného rozpočtu AI; ďalšie nasadenie do testovacej by poistku potichu vrátilo späť. Appka nemá text pre AI_MONTH_LIMIT.
- **Súbory:** `supabase/migrations/20261114000043_ai_household_budget.sql`, `supabase/migrations/20261115000044_ai_daily_refill.sql`, `supabase/migrations/20261115000045_ai_cost_guards.sql`, `supabase/functions/*`, `src/features/voice/*`
- **Dôkaz:** SECURITY_AUDIT.md – DEV-01
- **Oprava:** Obnoviť presný SQL z histórie migrácií testovacej DB a nasadený kód funkcií do repozitára (nič sa nenasadzuje) + texty chyby. Robí to implementačný agent, kontroluje hlavný.
- **Riziko opravy:** nízke
- **Poznámky:** 28. 11.: nájdená nezlúčená vetva `claude/focused-dijkstra-j60n2h` (13.–15. 11.) – zdroj kódu nasadeného v testovacej DB; na pokyn majiteľa zlúčená do auditnej vetvy (5 konfliktov, mockup.css vygenerovaný znova). Migrácie: ponechané originály vetvy 20261114000043/20261115000044/45 (SQL = história testovacej DB), obnovené kópie odstránené. voice-live-token = nasadená v9 (overené kľúčové riadky), read-statement/guard/gemini = nasadené. parse-voice v13 bajtovo neporovnaný. Overené na náhľadovej adrese: test hlasu 13/13 (podvrhnutá AI), nákup 8/8, pridávanie 13/13, preklikanie 4 vzhľady × 36 obrazoviek 0 nálezov; npm run check 471 testov. Otvorené: tabuľka _upload_steps (SECURITY-007).

## DEVOPS-009

**Migrácia 20261113000042_auto_size nie je v žiadnej DB – rozpracovaná, nikdy netestovaná** · DEVOPS · P1 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** `supabase/migrations/20261113000042_auto_size.sql`
- **Aktuálne:** Commit 09989f9 (13. 11.) ju uvádza „zatiaľ nepotvrdené nasadenie v testovacej DB“. V testovacej ani ostrej DB nie je (`size_from`, `_fill_sizes`, spúšťače `products_fill_sizes`/`products_size_manual` chýbajú), appka ju nevolá. Pri hromadnom nasadení migrácií by do ostrej DB prišla netestovaná zmena dát (doplnenie veľkostí balení všetkým výrobkom) a nová verzia `set_product_size`.
- **Dôkaz:** Odtlačok schémy: repozitár bez 042 = testovacia DB (99/99 skupín).
- **Dopad:** Dáta výrobkov v ostrej DB.
- **Oprava:** Pri zlúčení ju VYNECHAŤ (odporúčanie) alebo najprv nasadiť a vyskúšať v testovacej DB. Rozhodnutie majiteľa.
- **Riziko opravy:** stredné
- **Náročnosť:** S
- **Zdroj:** audit 1. 12. 2026

## PERFORMANCE-010

**Pomalý štart (tmavá obrazovka), trhanie pri posúvaní a prepínaní** · PERFORMANCE · P1 · Fixed · istota: confirmed

- **Oblasť / komponent:** `features/auth/AuthProvider.tsx`, `index.html` (#splash), `public/sw.js`, `styles/palettes.css`, `styles/live.css`, `styles/recipes.css`, `components/navMotion.tsx`, `styles.css`, `main.tsx`
- **Aktuálne:** Majiteľ 30. 11.: appka je extrémne pomalá, pri štarte dlho tmavá obrazovka, prepínanie seká. Meranie: pri prepadnutom prihlásení a pomalej sieti 3 s prázdna obrazovka (čakanie na obnovenie tokenu); 11–21 vrstiev backdrop-filter na obrazovke; nekonečné animácie tieňa (prekresľovanie každý snímok); pri štarte sa sťahovali nepoužívané písma Fraunces a DM Sans; prechod medzi záložkami čakal na snímku obrazovky (až 700 ms).
- **Oprava:** Prihlásenie z pamäte telefónu hneď (obnova tokenu na pozadí, bez signálu ostáva) – 3 s → 0,16 s; úvodná animácia značky v index.html, kým sa načíta prvá obrazovka (až po 0,3 s); obal stránky zo siete max 0,5 s, potom z pamäte; rozmazanie len na lište, hlavičke a poli pridávania, karty plné; animácie tieňa nahradené priehľadnosťou/posunom (grafický čip); záložky bez View Transition (okamžite); odstránené nepoužívané písma.
- **Riziko opravy:** stredné – zmena štartu prihlásenia; pri odmietnutom tokene príde SIGNED_OUT ako doteraz
- **Náročnosť:** M

## PRIVACY-001

**Zásady súkromia nemajú prevádzkovateľa ani kontakt; nepotvrdený platený plán Gemini API** · PRIVACY · P1 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** /privacy, /terms (`src/i18n/sk/legal.ts`)
- **Aktuálne:** `legal.operator` = „doplní sa pred zverejnením“. Komentár v kóde: overiť platený plán Gemini API (pri bezplatnom pláne môže Google obsah použiť na zlepšovanie služieb – fotky bločkov a nahrávky hlasu).
- **Dôkaz:** src/i18n/sk/legal.ts:4, :9
- **Dopad:** Blokuje verejné vydanie (GDPR čl. 13 – totožnosť a kontakt prevádzkovateľa). Pre jednu domácnosť nevadí.
- **Oprava:** Majiteľ doplní prevádzkovateľa a kontakt; overí plán Gemini API. Právne posúdenie mimo technického auditu.
- **Riziko opravy:** –
- **Náročnosť:** S
- **Zdroj:** GDPR čl. 13 (EUR-Lex 32016R0679); Gemini API Additional Terms

## SECURITY-001

**OSTRÁ DB: vnútorné funkcie párovania bločkov môže volať ktokoľvek prihlásený (zápis do cudzej domácnosti)** · SECURITY · P1 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** Ostrá DB – `_auto_match_receipt(uuid)`, `_receipt_list_score(uuid,uuid)` (SECURITY DEFINER)
- **Aktuálne:** Bezpečnostný poradca Supabase v ostrej DB ich hlási ako spustiteľné pre `authenticated`; funkcia bez kontroly členstva priradí cudzí bloček k nákupu. Treba poznať UUID cudzieho bločku (neuhádnuteľné), preto nie P0.
- **Reprodukcia:** Len popis, v ostrej DB sa nespúšťalo (zákaz testovania na ostrých dátach).
- **Dôkaz:** SECURITY_AUDIT.md – SEC-01 | 1. 12. 2026: stále platí v ostrej DB (advisor). Opraví ho zlúčenie: migrácia 030 (overené nanečisto – po migráciách sú vnútorné funkcie zamknuté rovnako ako v testovacej DB) + nasadenie edge funkcií s guard.ts.
- **Oprava:** Oprava už existuje (`20261102000030_ai_guard.sql:45-48`), v ostrej DB nie je. Hneď: jednoriadkový `revoke execute … from public, anon, authenticated` v ostrej DB – produkčná zmena, čaká na súhlas majiteľa.
- **Riziko opravy:** nízke
- **Zdroj:** https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable; OWASP A01 Broken Access Control

## SECURITY-002

**OSTRÁ DB: AI funkcie pravdepodobne chráni len prihlásenie – ktokoľvek s účtom míňa Gemini** · SECURITY · P1 · Requires Approval · istota: hypothesis

- **Oblasť / komponent:** Ostrá DB + edge funkcie parse-voice, recipe-ai, read-statement
- **Aktuálne:** V ostrej DB chýba `ai_allow` (poistka AI); registrácia je otvorená (e-mail aj Google). Nový účet tak môže volať AI na účet majiteľa bez limitu. Verzie funkcií v ostrej neoverené (zákaz).
- **Dôkaz:** SECURITY_AUDIT.md – SEC-02 | 1. 12. 2026: stále platí v ostrej DB (advisor). Opraví ho zlúčenie: migrácia 030 (overené nanečisto – po migráciách sú vnútorné funkcie zamknuté rovnako ako v testovacej DB) + nasadenie edge funkcií s guard.ts.
- **Oprava:** Pri zlúčení nasadiť poistku AI. Hneď a zadarmo: v ostrej Supabase vypnúť registráciu nových používateľov (appka je pre jednu domácnosť) – krok pre majiteľa.
- **Riziko opravy:** nízke
- **Zdroj:** OWASP API4:2023 Unrestricted Resource Consumption

## A11Y-001

**Karty zoznamov: tlačidlo v tlačidle a aria-label prekrýva obsah karty** · A11Y · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** Nákupy (`ShoppingHub` .lcard), Domov (karta zoznamu, upozornenie .warn)
- **Očakávané:** Čítačka prečíta názov, deň, odhad a počet položiek; vnorené tlačidlo Nakupovať je samostatne dostupné.
- **Aktuálne:** Karta je `div role=button` s `aria-label=„Lidl, otvoriť zoznam“` (čítačka nepočuje cenu, deň ani počet) a obsahuje `<button>` Nakupovať → axe `nested-interactive` (serious): Nákupy 16 prvkov, Domov 2.
- **Reprodukcia:** testy/audit-ui.cjs (axe-core 4.10, 390×844).
- **Súbory:** `src/features/lists/ShoppingHub.tsx:251`, `src/features/home/HomePage.tsx`
- **Dôkaz:** axe: nested-interactive – `.lcard[aria-label="Lidl, otvoriť zoznam"][role="button"]` „Element has focusable descendants“.
- **Príčina:** Celá karta je klikateľná cez role=button, aby fungoval ťuk aj dlhé podržanie (`lp`).
- **Oprava:** Karta ako bežný kontajner; názov zoznamu ako skutočné tlačidlo/odkaz roztiahnuté cez kartu (::after), tlačidlo Nakupovať nad ním; aria-label odstrániť. Vzhľad sa nemení. Treba zachovať dlhé podržanie.
- **Riziko opravy:** stredné (dotyk a dlhé podržanie na karte)
- **Náročnosť:** M
- **Zdroj:** WCAG 2.2 SC 4.1.2 Name, Role, Value; ARIA APG – no interactive content inside role=button; https://dequeuniversity.com/rules/axe/4.10/nested-interactive
- **Poznámky:** Karta má tlačidlo `.hit` cez celú plochu pod obsahom (HomePage HRow, ShoppingHub). Overené (náhľadová adresa vetvy 28. 11.): ťuk otvorí zoznam raz (+1 v histórii), Enter otvorí, rámček fokusu, dlhé podržanie otvorí ponuku, axe na Domove/Nákupoch/Uvítaní 0 nálezov.

## A11Y-007

**Panely a dialógy nepresunú zameranie, nedržia ho vnútri ani ho nevrátia; pozadie nie je inert** · A11Y · P2 · Confirmed · istota: confirmed

- **Oblasť / komponent:** `mockup/Sheet.tsx`, `components/kit.tsx` (BottomSheet, ConfirmDialog), `components/ui.tsx` (Sheet), Help, Coach
- **Aktuálne:** Po otvorení ostane zameranie na tlačidle za panelom; VoiceOver môže čítať obsah za panelom.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Vzor ARIA APG Dialog v jednotnom paneli: zameranie na nadpis, inert na zvyšok appky, návrat zamerania.
- **Riziko opravy:** nízke
- **Náročnosť:** M

## BACKEND-002

**Celkový mesačný rozpočet AI domácnosti (aj bločky a zjednotenie produktov) blokuje hlas a recepty – deň s veľa bločkami na začiatku mesiaca vypne hlas na 1–2 dni** · BACKEND · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** ai_allow, _ai_month_share, _ai_month_cap (migrácie 043–045)
- **Aktuálne:** 1. 12. 2026 (ostrá DB, hneď po nasadení): domácnosť Blahovci ráno nahrala ~30 bločkov – čítanie 12 c + zjednotenie produktov 22 c = 34 c. Povolený podiel 1. dňa je 2 $ × 5/31 = 32 c, takže ai_allow vracia AI_MONTH_LIMIT aj pre hlas a recepty (hlas sám minul 0 c). Odblokuje sa 2. 12. (podiel 38,7 c), ak nepribudne ďalšia veľká dávka bločkov. Bločky samé blokované nie sú (register_receipt kontroluje celý mesačný strop). Jednorazové doplnenie druhov pri nasadení (~15 c) je preúčtované ako systémový náklad (ai_usage.household_id = null), aby rodine neubralo.
- **Dopad:** Hlas a recepty s AI nedostupné 1–2 dni po veľkom importe bločkov; písanie funguje.
- **Oprava:** Opravené 1. 12. 2026 na pokyn majiteľa (kredit Gemini dopĺňa ručne): migrácia 20261201130000_remove_ai_month_budget zrušila mesačný rozpočet domácnosti v ai_allow, register_receipt a queue_receipt a jeho pomocné funkcie. Ostali poistky proti zneužitiu: počty volaní za hodinu/deň na domácnosť, 40 bločkov a 80 čítaní za 24 h, denný strop celej appky 10 $ (AI_GLOBAL_LIMIT). Overené: skúška nanečisto + core_test fails=0, testovacia aj ostrá DB (Blahovci: hlas, živý prepis, recepty, výpis povolené), funkcie oboch DB zhodné (120).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** kontrola ostrej DB po nasadení 1. 12. 2026 (ai_usage, _ai_month_cost)

## CONTENT-005

**Texty: dátum „19. 9.“ rozdelený na dva riadky, „každých 2.4 dní“ s bodkou, „Sviečka zdražel“ (zlý rod), „1150 %“ bez medzery** · CONTENT · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `i18n/core.ts` (formatDateTime, formatCalendarDate), `analytics/MoneyPage.tsx`, `i18n/sk/analytics.ts`
- **Aktuálne:** Kontrolný hárok obrazoviek (Výdavky – produkty, Oplatí sa vedieť).
- **Oprava:** Pevná medzera v dátumoch v celej appke; čísla cez formatNumber (2,4 · 1 150); text bez rodu „{názov}: o {pct} % drahšie / lacnejšie“.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Test dátumov upravený na pevnú medzeru.

## CONTENT-006

**Recept → nákup: „4 strúčiky cesnaku“ kúpi 4 hlavičky; pri presnom množstve (4 cibule, 750 g mäsa) chýba „potrebné“** · CONTENT · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `recipes/logic.ts` (shopUnit, buyPlan)
- **Aktuálne:** Snímka majiteľa 29. 11. (Znojemský guláš): Cesnak 4 ks, Cibuľa 4 ks bez potreby; kniha ukladá strúčiky ako ks (~670 riadkov).
- **Oprava:** Kusy cesnaku = strúčiky (okrem hlávky) → 1 hlavička, „potrebné 4 strúčiky“; „potrebné …“ pri každej surovine z receptu. Testovací zoznam majiteľa opravený (cesnak 1 ks, doplnené potreby).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Nové testy v logic.test.ts.

## DEVOPS-001

**Chýba automatická kontrola pred nasadením (CI) a lint** · DEVOPS · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** Nasadenie (Cloudflare Workers Builds), `package.json`
- **Aktuálne:** Repozitár nemá `.github/workflows` ani ESLint. Cloudflare pri pushi spúšťa build (tsc + vite), nie testy (458) – vetva sa nasadí aj s padajúcim testom. Definition of Done v zadaní vyžaduje lint.
- **Dôkaz:** `ls .github` – neexistuje; package.json bez eslint; skripty: dev/build/preview/typecheck/test/check.
- **Oprava:** Návrh: GitHub Action `npm ci && npm run check` na každý push (zadarmo pre súkromný repozitár v rámci minút) + ESLint s pravidlami react-hooks a jsx-a11y (najprv len hlásenie). Nový nástroj → na schválenie.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** Zadanie §24, §33; https://docs.github.com/actions
- **Poznámky:** N-2 schválené 28. 11.: npm run build = typy + testy + zostavenie (Cloudflare nenasadí verziu s padajúcim testom), .github/workflows/kontrola.yml (check + ESLint ako hlásenie), ESLint 9 – 70 chýb prístupnosti a 13 varovaní na postupné opravy. Commit čaká na odoslanie (GitHub 403). Nasadené v testovacej appke 29. 11. (index-CzgLiDMu.js).

## DEVOPS-002

**Žiadne hlásenie chýb z prevádzky (frontend ani edge funkcie)** · DEVOPS · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** Celá appka
- **Aktuálne:** Chyby JS u používateľov (biela obrazovka, výnimka) sa nikam nehlásia – v kóde nie je window.onerror / unhandledrejection ani služba typu Sentry.
- **Dôkaz:** grep `onerror|unhandledrejection|sentry|reportError` v src – len lokálne handlery (WebSocket, FileReader).
- **Dopad:** Chyby po vydaní ostanú nepovšimnuté, kým sa niekto nesťažuje.
- **Oprava:** Návrh: najlacnejšie – tabuľka `client_errors` + RPC s limitom (bez novej služby), alebo Sentry free tier. Nová služba/tabuľka → na schválenie.
- **Riziko opravy:** nízke
- **Náročnosť:** S–M
- **Zdroj:** Zadanie §24
- **Poznámky:** N-3 schválené 28. 11.: tabuľka client_errors + log_client_error (migrácia 20261128125441, testovacia DB), src/lib/errorReport.ts, hlásenie z ErrorBoundary a window error/unhandledrejection. Overené: lokálny build zapísal pád obrazovky aj chybu mimo Reactu; prístup len pre majiteľa. Čistenie: majiteľ schválil 28. 11. – migrácia 20261128131722, pg_cron „purge-client-errors“ denne 03:17 UTC maže záznamy staršie ako 30 dní (test v bloku vrátenom späť: 31-dňový zmazaný, 29-dňový ostal). Nasadené v testovacej appke 29. 11. (index-CzgLiDMu.js).

## DEVOPS-004

**`npm run dev` sa pripájal na OSTRÚ databázu** · DEVOPS · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `.env.development`
- **Aktuálne:** Súbor mal adresu ostrého projektu – lokálny vývoj či AI asistent mohli čítať a zapisovať ostré údaje (v rozpore s CLAUDE.md: každá vetva okrem main = testovacia DB).
- **Súbory:** `.env.development`
- **Dôkaz:** SECURITY_AUDIT.md – DEV-02
- **Oprava:** `.env.development` = hodnoty z `.env.staging` (testovacia DB). Ostrá zostáva len pre zostavenie main (`.env.production`). Pozor: `vite build` bez `--mode staging` stále berie ostrú (tak to má byť pre main).
- **Riziko opravy:** nízke

## DEVOPS-010

**core_test.sql nikdy nebežal celý – 3 zastarané kontroly; teraz 158 OK na kópii schémy ostrej DB** · DEVOPS · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `supabase/tests/core_test.sql`, `supabase/tests/skuska_migracii.sh`
- **Aktuálne:** Plán týždňa (migrácia 33) nechal PENDING plán, ktorý rátala staršia kontrola plan_recipes; 40 testovacích volaní recipe-ai blokovalo kontrolu „limit hlasu nezastaví recepty“; mesačný strop čakal starý kód AI_LIMIT namiesto AI_MONTH_LIMIT (od 15. 11.). Chyby v teste, nie v DB.
- **Dôkaz:** 1. 12. 2026: fails=0, 158 kontrol; price_model_test na testovacej DB ok=16 fails=0.
- **Oprava:** Kontroly opravené; lokálna skúška (`skuska_migracii.sh`) zostaví čistý PostgreSQL s náhradami Supabase, prehrá migrácie a spustí core_test – bez zápisu do testovacej či ostrej DB.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** audit 1. 12. 2026

## DEVOPS-011

**6 z 8 edge funkcií v testovacej DB beží so staršími spoločnými súbormi než repozitár** · DEVOPS · P2 · Open · istota: confirmed

- **Oblasť / komponent:** `supabase/functions/_shared/guard.ts`, `gemini.ts`, `receipt.ts`; recipe-ai v8
- **Aktuálne:** parse-voice, voice-live-token, read-statement: guard bez AI_GLOBAL_LIMIT (pri dennom strope appky 500 namiesto 429 a všeobecná chyba namiesto správy); recipe-ai: guard bez AI_MONTH_LIMIT a bez „zverina“; extract-receipt a normalize-products: gemini.ts bez zmeny cien 3.6/3.8 Flash od 1. 1. 2027 (ai_usage by ukazovalo polovičné náklady). normalize-products už nasadená (v5).
- **Dôkaz:** Porovnanie nasadeného kódu s repozitárom 1. 12. 2026 (get_edge_function + diff).
- **Oprava:** Na začiatku zlúčenia nasadiť všetky funkcie z repozitára najprv do testovacej DB, overiť (blocek, hlas, recepty), potom do ostrej. Najneskôr do 31. 12. 2026.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** audit 1. 12. 2026

## FRONTEND-001

**Chýbal ErrorBoundary – chyba jednej obrazovky by zhodila celú appku (biela obrazovka)** · FRONTEND · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `src/main.tsx`, `src/components/AppShell.tsx`
- **Aktuálne:** V kóde nebol žiadny ErrorBoundary ani errorElement. React 19 pri nezachytenej chybe vykresľovania odstráni celý strom – používateľ vidí prázdnu obrazovku bez cesty ďalej a chyba sa nikam nenahlási (DEVOPS-002).
- **Reprodukcia:** Podstrčiť obrazovke padajúci kód (crash.cjs: page.route na chunk MorePage, service worker blokovaný).
- **Súbory:** `src/components/ErrorBoundary.tsx`, `src/components/AppShell.tsx`, `src/main.tsx`, `src/i18n/*/common.ts`
- **Dôkaz:** Po oprave lokálne: „Niečo sa pokazilo · Táto obrazovka sa nedala zobraziť… · Obnoviť“, lišta viditeľná, prechod na Domov funguje. Overené aj na náhľadovej adrese vetvy 28. 11.
- **Oprava:** ErrorBoundary okolo celej appky a okolo obrazovky v AppShell (kľúč obrazovky ho po prechode obnoví).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary

## FUNCTIONAL-001

**Odhad ceny „Maslo“ z výrobku „Bageta s maslom a cesnakom“** · FUNCTIONAL · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `itemCatalog.ts` – všeobecná položka bez druhu hľadala slovo v celom názve výrobku
- **Aktuálne:** Snímka majiteľa: Maslo ~0,56 € so štítkom „Bageta s maslom a ce…“ (domácnosť bez výrobku Maslo).
- **Oprava:** Pri hľadaní v názvoch výrobkov sa berú len slová pred prvou predložkou (s, so, z, na, bez…): bageta s maslom je bageta. Regresný test v itemCatalog.test.ts.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## FUNCTIONAL-002

**Po bločku sa zjednotilo najviac 20 nových produktov – zvyšok ostal so surovým názvom z pokladne** · FUNCTIONAL · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `supabase/functions/normalize-products/index.ts`, `extract-receipt` (volanie po bločku), `features/analytics/api.ts` (`useProductNormalization` – nikde nepoužité)
- **Očakávané:** Všetky nové produkty z bločku dostanú čistý názov, značku, balenie a druh.
- **Aktuálne:** normalize-products spracuje jednu dávku (20) a dokončenie robila obrazovka Prehľadov, ktorá pri prerobení Výdavkov (Fáza 7) zanikla. Prvý bloček nového používateľa (40+ nových produktov) by ostal z väčšej časti nezjednotený, druhy by sa nedoplnili.
- **Reprodukcia:** `BIG=1 node testy/blocek.cjs` (26 nových produktov) – pred opravou by sa zjednotilo 20/26.
- **Dôkaz:** 1. 12. 2026: bloček 26 položiek → 26/26 zjednotených s druhom (2 dávky 20+6), `testy/blocek.cjs` 7/7.
- **Príčina:** Regresia prestavby: zrušená obrazovka niesla slučku dávok (`useProductNormalization`).
- **Dopad:** Výdavky, ceny a druhy pri nových produktoch.
- **Oprava:** normalize-products pri volaní po bločku (tajný kľúč) spracuje na pozadí všetky dávky (najviac 10 kôl, rozpočet času), odpovie hneď 202. Nasadené v testovacej DB (v5).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** audit 1. 12. 2026

## FUNCTIONAL-003

**Varenie: čip suroviny „0 undefined“ a množstvá pri kroku z inej časti receptu** · FUNCTIONAL · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** Recepty → Varenie (`/recipes/r/:id/cook`), čipy surovín pod textom kroku
- **Očakávané:** Pri kroku len suroviny tej časti receptu, ku ktorej krok patrí, s ich množstvom; riadok bez množstva bez čísla.
- **Aktuálne:** Pirohy so zemiakovo-tvarohovou plnkou, krok 1 (plnka): „čierne korenie 0 undefined“ a „soľ 1 lyžička (6 g)“ – to je soľ do cesta. Rovnako krok „Krém“ v Alpskej kysnutej knedli ukazoval mlieko 250 ml z cesta namiesto 600 ml z krému.
- **Reprodukcia:** Otvoriť varenie receptu s viacerými skupinami surovín (napr. pirohy_s_bramborovo_tvarohovou_naplni), krok 1.
- **Súbory:** `src/features/recipes/logic.ts`, `src/features/recipes/kniha.ts`, `src/features/recipes/CookPage.tsx`
- **Dôkaz:** Snímka náhľadu 2. 12. (varenie.png); porovnanie starých a nových čipov na všetkých 1417 receptoch testovacej DB: 476 krokov v 282 receptoch správne množstvo alebo odobratý čip z neskoršej časti, žiadna surovina nepribudla; nahlad.cjs „suroviny bez undefined“ OK.
- **Príčina:** formatAmount(0, undefined) skladal „0 undefined“; stepFoods nepoznal skupinu kroku (ingGroup), ktorú už rešpektovalo zvýraznenie množstiev v texte (stepAmounts).
- **Oprava:** formatAmount pri nulovom množstve vráti prázdny text (čip ho vynechá); stepFoods berie skupinu kroku ako kontext a vynechá suroviny skupín, ktoré prídu až neskôr – rovnaké pravidlá ako stepAmounts. Testy v logic.test.ts a kniha.test.ts.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** Kontrola náhľadu UI-028 (2. 12.)
- **Poznámky:** Commit c7f1d80 v testovacej appke (design/v2-mobile-redesign); overené na nasadenej adrese 2. 12.: krok 1 pirohov „zemiaky 250 g | soľ | čierne korenie | cibuľa 2 ks | maslo | tvaroh“ (predtým „soľ 1 lyžička (6 g) | voda 140 ml | … | čierne korenie 0 undefined“).

## PERFORMANCE-004

**Prvé načítanie na mobile: LCP 3,2–3,5 s (cieľ ≤ 2,5 s), hlavný JS 257 KiB a CSS 82 KiB blokuje vykreslenie** · PERFORMANCE · P2 · In Progress · istota: confirmed

- **Oblasť / komponent:** Štart appky (Lighthouse na /auth – jediná verejná obrazovka)
- **Aktuálne:** Lighthouse 12.6 mobil (simulovaný pomalý 4G, 4× CPU), 3 merania: výkon 85/88/85, FCP 3,0 s, LCP 3,5/3,2/3,5 s, TBT 50–110 ms, CLS 0,016, spolu ~655 KiB. Hlavný JS (index-*.js) 257 KiB prenos / 780 kB, z toho ~119 KiB nepoužitých na prihlásení; CSS 395 kB (82 KiB prenos) – všetkých 20 súborov štýlov sa načíta naraz, 69 KiB nepoužitých; 2 písma × 2 sady znakov (~217 KiB). Prístupnosť 100, best practices 100.
- **Reprodukcia:** npx lighthouse <testovacia adresa>/auth --only-categories=performance,accessibility,best-practices (CHROME_PATH=/opt/pw-browsers/…/chrome)
- **Dôkaz:** lh-auth-1..3.json (scratchpad), build log `npm run check` 28. 11.
- **Oprava:** Najprv zistiť, čo je v hlavnom balíku (pravdepodobne katalóg/mockup ikony a recepty), presunúť do lenivých častí; štýly obrazoviek načítať s obrazovkou. Merať pred/po rovnakým postupom. Zmena štruktúry balíčkov → návrh.
- **Riziko opravy:** stredné
- **Náročnosť:** M
- **Zdroj:** https://web.dev/articles/vitals (LCP ≤ 2,5 s na 75. percentile)
- **Poznámky:** Rozbor zdrojových máp (28. 11.): hlavný súbor obsahoval react-dom/client (~180 kB min., v balíku react chýbal – samostatný vstup), ďalej ikony mockupu (icons.ts 65 kB zdroj), databázu potravín foods.ts (61 kB), kniha.ts, logic.ts, slovník receptov, lucide-react, ListParts, ShopScreen, itemCatalog – veľa kódu receptov a zoznamu sa sťahuje už na prihlásení. Hotovo: react-dom/client do balíka react → hlavný súbor 784 → 573 kB (gzip 257 → 191 kB), lepšie ukladanie medzi nasadeniami (prvé načítanie rovnako veľké). Ďalej (návrh): recepty (foods, kniha, logic) a ikony načítať lenivo; CSS rozdeliť podľa obrazoviek. Lighthouse po zmene ešte nezmeraný. Lighthouse po zmene (náhľad, 3×): výkon 83–85, LCP 3,5–3,6 s, CLS 0 – prvé načítanie podľa očakávania bez zmeny; úspora je pri aktualizáciách.

## PERFORMANCE-005

**Výdavky: obsah pri načítaní poskakoval (CLS 0,52–0,69, cieľ ≤ 0,1)** · PERFORMANCE · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `/analytics` (všetky obdobia)
- **Aktuálne:** Performance API (layout-shift) v Chromiu 390×844 po prihlásení: analytika 0,518, analytika minulý mesiac 0,476, recepty-kategoria 0,263. Ostatných 33 obrazoviek ≤ 0,032. Medián LCP 36 obrazoviek 654 ms (rýchla sieť), najpomalší Domov 1 748 ms s 21 volaniami Supabase.
- **Reprodukcia:** testy/audit-ui.cjs – report.json → perf
- **Oprava:** Rezervovať miesto pre karty/graf, kým prídu údaje (skeleton s rovnakou výškou), obrázkom kategórií dať rozmery. Over pred/po rovnakým skriptom.
- **Riziko opravy:** nízke
- **Náročnosť:** S–M
- **Zdroj:** https://web.dev/articles/cls
- **Poznámky:** Súhrn mesiaca rezervuje miesto (`.an-sumr.wait`) a obsah pod súhrnom sa pri prvom načítaní ukáže naraz (`ready`), pri zmene obdobia ostávajú predchádzajúce údaje. cls.cjs lokálne, 2 behy: mesiac 0,63–0,69 → 0,000; minulý mesiac, týždeň, rok 0,000; vzhľad overený fotkami (mesiac, týždeň, rok). Na náhľadovej adrese overiť po pushi. Kategória receptov presunutá do PERFORMANCE-006. Overené na náhľadovej adrese vetvy: mesiac, týždeň, rok CLS 0,000.

## PERFORMANCE-006

**Kategória receptov: karty po otvorení preskočia (CLS Polievky 0,71, Všetky 0,06–0,26)** · PERFORMANCE · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `/recipes/c/cat/:id` (CollectionPage)
- **Aktuálne:** cls.cjs (lokálne, 2 behy): Polievky 0,706 – ~0,7 s po otvorení sa karty posunú o ~420 px nadol a zmenšia (obrázok 200 → 178 px, karta 196 → 164 px); Všetky 0,061 – po ~3,5 s sa karta posunie o 190 px. Preklikanie na nasadenej adrese: 0,263.
- **Reprodukcia:** node cls.cjs <adresa> "/recipes/c/cat/polievky" (scratchpad tools) – Layout Instability API so zdrojmi posunu.
- **Príčina:** Snímky prvých sekúnd: (1) kým sa kniha načíta z IndexedDB, „0 receptov · Zatiaľ prázdne“; (2) riadok podkategórií sa vloží nad karty ~0,75 s; (3) poradie „Z toho, čo mám“ sa po dopočítaní surovín na pozadí (facts.peek → done) zmení ~1,2 s.
- **Oprava:** Zaznamenať sériu snímok počas prvej sekundy a zistiť, čo pribudne nad mriežkou; potom rezervovať miesto.
- **Riziko opravy:** nízke
- **Náročnosť:** S–M
- **Zdroj:** https://web.dev/articles/cls
- **Poznámky:** Oprava v CollectionPage: podkategórie od začiatku z pevného zoznamu SUBCATS, mriežka až po načítaní a facts.done (pri triedení podľa času hneď). Lokálne (staging build): Polievky, Sladké, Všetky CLS 0. Na nasadenej adrese overiť po pushi (GitHub blokovaný). Nasadené v testovacej appke 29. 11. (index-CzgLiDMu.js).

## PERFORMANCE-007

**Recepty (pri prvom načítaní) a varenie: obsah poskakuje (CLS 0,29 a 0,46)** · PERFORMANCE · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `/recipes`, `/recipes/r/:id/cook`
- **Aktuálne:** audit-ui.cjs lokálne 390 px: recepty 0,285 (prvá obrazovka po prihlásení – kniha sa ešte načítava), varenie 0,46. Predtým neotestované (varenie malo v preklikaní neplatný recept).
- **Oprava:** Rovnaký postup ako PERFORMANCE-005/006: snímky prvých sekúnd (frames.cjs), rezervovať miesto alebo ukázať obsah naraz.
- **Riziko opravy:** nízke
- **Náročnosť:** S–M
- **Poznámky:** Varenie: písmo Fraunces sa po „Načítavam…“ stiahlo neskoro a text sa prelomil → preload pri štarte (CLS 0,46 → 0, 2 behy bez cache). Recepty: prázdne nadpisy a „0 receptov“ počas sťahovania knihy → „Načítavam…“ (CLS 0,29 → 0, so aj bez cache). Lokálny staging build.

## SECURITY-003

**read-statement v repozitári nemá poistku AI (12 MB volania Gemini bez limitu)** · SECURITY · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `supabase/functions/read-statement/index.ts:121-149`
- **Aktuálne:** Overí len členstvo, potom volá Gemini pri každej požiadavke. V testovacej DB už nasadená verzia s `guardAi` (pozri DEVOPS-005).
- **Dôkaz:** SECURITY_AUDIT.md – SEC-03
- **Oprava:** Súčasť obnovy DEVOPS-005.
- **Riziko opravy:** nízke
- **Poznámky:** Repozitár = nasadená verzia v4 (guardAi); zhodné s vetvou focused-dijkstra. Do ostrej až pri zlúčení.

## SECURITY-004

**Limity AI a úložiska sú na domácnosť – otvorená registrácia a neobmedzené domácnosti ich násobia** · SECURITY · P2 · Requires Approval · istota: hypothesis

- **Oblasť / komponent:** `ai_allow`, `create_household`, Storage politika bločkov
- **Aktuálne:** N účtov × N domácností = N-násobný rozpočet AI a neobmedzené úložisko; globálny strop chýba.
- **Dôkaz:** SECURITY_AUDIT.md – SEC-04
- **Oprava:** Pre jednu domácnosť: vypnúť registráciu (pozvánky fungujú). Pre komerčnú appku: globálny denný/mesačný strop v `ai_allow`, limit domácností na účet, nahrávanie len do registrovaných ciest. Závisí od otázky O-1.
- **Riziko opravy:** stredné
- **Poznámky:** ROZHODNUTIE MAJITEĽA 28. 11.: náklady AI sa budú riešiť na konci (rozpočet na domácnosť cca 5 €/mesiac podľa prepočtu nákladov a zisku). Dovtedy ostáva v testovacej DB poistka z N-1 (migrácia 20261128125237): globálny strop 10 $/deň a najviac 3 vlastné domácnosti – nič nestojí a chráni účet Gemini pri testovaní; dá sa odstrániť jednou migráciou. Konečné limity na domácnosť a globálny strop nastaviť pri riešení nákladov.

## SECURITY-005

**Appka neposiela bezpečnostné hlavičky (CSP, clickjacking, nosniff, Referrer/Permissions-Policy)** · SECURITY · P2 · In Progress · istota: confirmed

- **Oblasť / komponent:** Cloudflare – odpovede appky
- **Aktuálne:** `curl -sI` testovacej adresy: len content-type, cache-control, x-robots-tag. Token prihlásenia je v localStorage → prípadné XSS = prevzatie účtu; súčasné XSS miesto sa nenašlo.
- **Súbory:** `public/_headers`
- **Dôkaz:** SECURITY_AUDIT.md – SEC-05
- **Oprava:** Pridané `public/_headers`: nosniff, X-Frame-Options SAMEORIGIN + frame-ancestors 'self' (vlastná ukážka v iframe ostáva), Referrer-Policy, Permissions-Policy (mikrofón/fotoaparát len appka). Úplná CSP (script-src, connect-src) → návrh, najprv v režime Report-Only.
- **Riziko opravy:** nízke (bez úplnej CSP)
- **Zdroj:** OWASP Secure Headers Project; https://developers.cloudflare.com/workers/static-assets/headers/
- **Poznámky:** Overené 28. 11. na náhľadovej adrese vetvy (`curl -sI`): všetkých 5 hlavičiek prítomných. Úplná CSP zostáva → návrh.

## UI-003

**Prepínač (Z toho, čo mám | Najrýchlejšie | Najlacnejšie a ďalšie) krivý – zvolená plocha nesedí na texte** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `Seg` (všetky prepínače mockupu), prototyp finish.css + polish.css
- **Aktuálne:** Snímky majiteľa z iPhonu 29. 11.: text zvolenej voľby mimo bielej plochy. Meranie v Chromiu 430 px: posuvná plocha 150–280 px, tlačidlo 164–289 px, text 180–273 px (stred o 11 px vedľa).
- **Príčina:** Posuvná plocha (finish.css, ::before) má šírku 1/n, tlačidlá mali flex: 1 1 auto (šírka podľa textu).
- **Oprava:** polish.css: tlačidlá flex: 1 1 0 (rovnaké šírky), text v strede, písmo clamp(13–15 px), „…“ ako poistka. Po oprave stred textu = stred plochy na pixel pri všetkých voľbách.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** Apple HIG – Segmented controls (rovnaké šírky segmentov)

## UI-004

**Dlhý text v tlačidle vyteká mimo tlačidla (Vytvoriť zoznam „…dlhý názov receptu…“)** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `.btn` (všetky hlavné tlačidlá), panel Pridať suroviny
- **Aktuálne:** Snímka majiteľa z iPhonu: text tlačidla orezaný na oboch stranách. Príčina: .btn height 50 px + white-space: nowrap.
- **Oprava:** polish.css: .btn sa zalomí (min-height 50 px, malé .btn.sm 44 px ostávajú). Overené: tlačidlo panela 2 riadky vnútri, text v hraniciach tlačidla.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## UI-008

**Názvy receptov, zoznamov a produktov skrátené „…“ (pôsobí neprofesionálne)** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** Nákupy (karta, bublina receptu), zoznam (nadpis skupiny, položky), Domov, Recepty (kniha, plán, hľadanie, Ochutnávač), Výdavky (produkty, druh), hlas, žiadosti, tlačidlo Späť
- **Aktuálne:** Nový nástroj (prejde 36 obrazoviek a nájde text skrátený „…“ alebo orezaný na počet riadkov) našiel 42 miest; v karte naplánovaného receptu bol názov zoznamu odrezaný aj bez troch bodiek.
- **Oprava:** Názvy sa zalomia do riadkov (CSS: polish/finish → mockup.css, adapt.css, kniha.css, voice.css, analytics-v2.css; nová trieda `.wrap-text` namiesto `.ellipsis` pri názvoch). Karta naplánovaného receptu širšia (300 px). Keď sa zoznam volá rovnako ako recept, nezobrazí sa ten istý názov druhý raz (Nákupy: bublina receptu; Recepty: „suroviny v nákupe“, rovnako ako Domov). Ponechané zámerne: malý nadpis v hornej lište pri posúvaní (správanie iPhonu, celý názov je pod ním) a náhľad ďalšieho kroku pri varení.
- **Riziko opravy:** nízke – dlhé názvy zaberú viac riadkov
- **Náročnosť:** S
- **Poznámky:** Pokyn majiteľa 29. 11. Overené lokálne (staging build): skrátené texty 42 → 6 (len zámerné), audit rozhrania 3 veľkosti × 36 obrazoviek 0 nálezov, 8 panelov × 320/390 px 0 nálezov, svetlý aj tmavý vzhľad. Porovnanie pred/po v správe majiteľovi.

## UI-009

**Domov: karty preplnené a neprehľadné (tlačidlo Nakupovať pri každom zozname, písmená ako avatary, názov nákupu zopakovaný pri recepte, ▶ bez významu)** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** Domov – sekcie Treba vybaviť, Nákupy, Naplánované recepty (`HomePage.tsx`, `polish.css`)
- **Aktuálne:** Snímka majiteľa 29. 11.: tri veľké tlačidlá Nakupovať (40 % šírky) stláčali názvy a údaje na „…“, nákupy mali písmená C/Z (vyzerali ako ľudia), recept opakoval celý názov nákupu („suroviny v nákupe: Znojemsk…“), ▶ pri recepte na zajtra.
- **Oprava:** Jedna hlavná akcia obrazovky: Nakupovať cez celú šírku len pri najbližšom nákupe, ostatné nákupy so šípkou. Ikona košíka (alebo logo obchodu) namiesto písmena. Recept: fotka z knihy, „Zajtra · suroviny v nákupe“ bez názvu nákupu; Variť sa ukáže až v deň varenia, inak šípka (ťuk = možnosti). Recepty v nákupe s iným názvom ako zoznam ako bublina v karte nákupu. Chýbajúci bloček: okrúhle tlačidlo s fotoaparátom. Podnadpis veľkým písmenom.
- **Riziko opravy:** nízke – len Domov; nákup iného ako najbližšieho zoznamu sa začína v zozname
- **Náročnosť:** S
- **Poznámky:** Overené lokálne: 4 vzhľady × 320/393/430 px 0 nálezov rozloženia, axe 0; funkčne 8/8 (ťuk na kartu, šípku, recept, fotoaparát, Nakupovať spustí nákup); tok nákupu 8/8. Úprava podľa majiteľa 29. 11.: nákup na 2 a viac receptov (zoznam pomenovaný podľa jedného z nich) sa volá „Nákup na recepty“ a všetky recepty sú pod sebou v malých pásikoch – Domov aj Nákupy (`lists/recipeTrip.ts` + test). Vlastný názov zoznamu ostáva.

## UI-010

**Hľadanie receptov: všetky výsledky s rovnakou ikonou hrnca, hoci recepty z knihy majú fotky** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `recipes/common.tsx` RecipeRow, `design.css`
- **Aktuálne:** Kontrolný hárok obrazoviek 29. 11.
- **Oprava:** Riadok ukáže fotku z knihy (rovnakú ako karty), ilustrácia len pre vlastné recepty.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Overené pred/po.

## UI-013

**Postup a varenie: surovina podfarbená, množstvá inou farbou a menším písmom, zvýraznené aj v náhľade ďalšieho kroku** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `recipes/kniha.css`
- **Aktuálne:** Pokyn majiteľa 29. 11. („pôsobí otrasne“).
- **Oprava:** Surovina aj množstvo jedným štýlom – farba témy, bez podfarbenia, rovnaká veľkosť; v zozname krokov polotučné, vo varení hrúbka textu; svetlé Sklo tmavší odtieň (4,5:1); náhľad ďalšieho kroku bez zvýraznenia.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Overené v 4 vzhľadoch pred/po; axe bez nálezu kontrastu.

## UI-015

**Nová skupina tém Bistro (Ľan / Noc) – dospelý editoriálny vzhľad** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `src/styles/bistro.css`, `theme/ThemeProvider.tsx`, `more/AppearancePicker.tsx`, i18n `more.appearance.bistro*`, `testy/preklikanie.cjs` (LOOKS)
- **Aktuálne:** Pokyn majiteľa 29. 11.: z náhľadu /dizajn spraviť pomenovanú skupinu tém v appke.
- **Oprava:** Viac → Vzhľad → Bistro: kostra Teplej kuchyne (html.w) + trieda html.b; Ľan (ľan, terakota) a Noc (teplá čierna, šampanská); Fraunces na nadpisy (aj sekcie Domova), Inter na rozhranie, jemné okraje kariet, prechod tlačidiel, sklenená lišta. Kontrast opravený (med, červený odznak).
- **Riziko opravy:** nízke – len nová voľba, Teplá kuchyňa a Sklo bez zmeny
- **Náročnosť:** M
- **Poznámky:** Overené: 36 obrazoviek × 320/393 px × Ľan/Noc 0 nálezov rozloženia, kontrast 0; fotky obrazoviek. Zvyšné nálezy axe (popisy grafov) sú staršie, len pre čítačku. Doplnené 29. 11.: Domov v Bistre má rozloženie z náhľadu (BistroHome: fotka naplánovaného receptu s Variť/Recept, najbližší nákup s kruhom a Začať nákup, prebiehajúci nákup, chýbajúce bločky, rady nákupov a receptov, výdavky) so skutočnými akciami (7/7 ťuknutí, tok nákupu 8/8); recept s fotkou, ktorá sa stráca do pozadia.

## UI-016

**5 farebných tém (Jantár, Oceán, Smaragd, Indigo, Grafit) namiesto Teplej kuchyne, Skla a Bistra** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `src/styles/palettes.css`, `public/bg/*.webp` (`tools/pozadia.py`), `theme/ThemeProvider.tsx`, `theme/statusBar.ts`, `index.html`, `more/AppearancePicker.tsx`, i18n `more.appearance.*`, `testy/preklikanie.cjs` (LOOKS)
- **Aktuálne:** Pokyn majiteľa 30. 11.: zo schválených náhľadov dať do testovacej appky všetkých 5 tém a pôvodné témy vymazať.
- **Oprava:** Jedna kostra (sklenené panely) + téma v data-pal: navrhnuté pozadie s hĺbkou a zrnom, prechod hlavných tlačidiel so svetlou hranou a farebným tieňom, sklenené okraje kariet a vrstvené tiene, farba témy aj na miestach natvrdo oranžových (cenovka receptu, fotoaparát, Ochutnávač, návodné okno). Text na farebnom podklade podľa jasu farby (Grafit). Lišta iPhonu vo farbe horného okraja pozadia. Uložené staré témy -> Jantár. Odstránené Bistro (BistroHome, bistro.css), náhľad /dizajn a experiment „pro“.
- **Riziko opravy:** stredné – mení vzhľad všetkých obrazoviek; logika bez zmeny
- **Náročnosť:** M
- **Poznámky:** Svetlý režim: odkazy a zelená/červená o odtieň tmavšie (pozadie témy je sýtejšie ako pôvodná biela). Štýly .w v mockup.css ostali kvôli prototypu v Pomocníkovi.

## UI-017

**Jednotné nadpisy a zvýraznenie potreby do receptu vo farbe témy** · UI · P2 · Fixed · istota: confirmed

- **Oblasť / komponent:** `styles/palettes.css`, `features/lists/ListParts.tsx` (PriceLine .note)
- **Aktuálne:** Tri štýly nadpisov (VEĽKÉ s bodkou, veľké tučné, dlhé VEĽKÉ v zozname); „potrebné 80 g“ oranžové vo všetkých témach.
- **Oprava:** Nadpis sekcie veta 20 px tučné, podnadpis 15 px polotučné, popisy tlmené; „potrebné …“ tučné vo farbe témy v jemnom štítku (zoznam aj nákup).
- **Riziko opravy:** nízke
- **Náročnosť:** S

## UI-018

**Hláška (toast) je v starom dizajne a má farbu hlavného tlačidla – vyzerá ako tlačidlo, bez ikony** · UI · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `components/toast.tsx`, `design.css` (.toast, --ink = --primary)
- **Aktuálne:** Appka nepoužíva hlášku z mockupu (.bhm .toast – tmavé sklo, ikona), ale starú z design.css: plná pilulka vo farbe --primary (v Jantári oranžovo-hnedá ako Nakupovať); úspech/info/chyba sa líšia len farbou, chyba je celá červená.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Jedna hláška v štýle mockupu (neutrálny podklad, ikona podľa tónu, akcia Vrátiť vpravo); najprv náhľad na schválenie.
- **Riziko opravy:** nízke
- **Náročnosť:** M
- **Poznámky:** Sklenená hláška s ikonou podľa tónu (check-circle / info / warning-circle), chyba s jemným červeným okrajom. Schválené majiteľom 2. 12. 2026 („všetky okrem čísla 3“); v testovacej appke commit d3b42e9. Overené na nasadenej testovacej adrese: nahlad.cjs – všetkých 14 kontrol schválených návrhov OK (kontroly veľkých nadpisov vynechané, návrh zamietnutý), hláška a kostra v témach Jantár/Smaragd/Indigo tmavá a Grafit svetlá; preklikanie.cjs 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui.cjs 11 veľkostí × 36 obrazoviek 0 nálezov aj axe, panely svetlé aj tmavé 0, nakup.cjs 10/10, pridavanie.cjs 14/14 (nová verzia testu z 39da19f), 0 chýb JS.

## UI-020

**Tri rôzne spodné panely a zdvojené súčiastky (Seg, Stepper, Toggle, 5 avatarov, Button/Btn) – viditeľné rozdiely** · UI · P2 · Confirmed · istota: confirmed

- **Oblasť / komponent:** `mockup/Sheet.tsx`, `components/kit.tsx` (BottomSheet, Seg, Stepper, Switch, PersonAvatar, Avatars), `components/ui.tsx` (Sheet, Button, Avatar, EmptyState), `mockup/ui.tsx`, `mockup/kit.tsx`
- **Aktuálne:** Panely raz s krížikom a nadpisom 17 px (Nová domácnosť, Export), inde bez krížika s nadpisom 22 px (Rozpočet, O aplikácii, Kam pridať); pole s dvojitým oranžovým rámom; RecipePage používa dva rôzne Seg naraz.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Jeden panel (mockup) s voliteľným nadpisom/podnadpisom/krížikom, preniesť všetky použitia, staré súčiastky zmazať; rovnako tlačidlá, prepínače, avatary.
- **Riziko opravy:** stredné
- **Náročnosť:** L

## UI-021

**Päť druhov hlavičiek, nejednotné „Späť“ a hlavné záložky bez nadpisu** · UI · P2 · Confirmed · istota: confirmed

- **Oblasť / komponent:** `mockup/ui.tsx` (MkHeader, Back), `components/kit.tsx` (ScreenHeader), MatchPage, recepty/hľadanie, MorePage
- **Aktuálne:** Veľký nadpis s „‹ Nákupy“; Párovanie s okrúhlou šípkou a malým nadpisom; Hľadanie v jednom riadku; Viac „‹ Späť“ s malým nadpisom v strede; Domov/Nákupy/Recepty/Výdavky bez nadpisu.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Jednotné hlavičky detailov (Párovanie, Hľadanie) a jednotné „Späť“; hlavné záložky ostávajú bez veľkého nadpisu (rozhodnutie majiteľa 2. 12.).
- **Riziko opravy:** nízke
- **Náročnosť:** M
- **Poznámky:** Časť z etapy 1 (97833af, overené): lišta a prepínače na 320 px, „Späť“ z Nastavení vedie na záložku, odkiaľ človek prišiel. Veľké nadpisy hlavných záložiek (náhľad 12cdc1e) majiteľ 2. 12. 2026 zamietol – platí pokyn z 30. 11. (názov len v spodnej lište), v náhľadovej vetve vrátené (3b682cc). Zostáva etapa 3: jednotné hlavičky Párovania a Hľadania a jednotné „Späť“.

## UI-026

**Žiadne kostry obrazoviek (skeleton) – pri prvom načítaní tri bodky na prázdnej ploche** · UI · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `components/ui.tsx` Spinner (29 použití: analytika, recept, varenie, párovanie…)
- **Aktuálne:** Prvé načítanie detailov Výdavkov, receptu a pod. ukáže „Načítavam…“; obsah potom naskočí naraz.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Súčiastka Skeleton (riadok, veľké číslo, graf, karta receptu) s leskom, ktorý sa pri Obmedziť pohyb zastaví.
- **Riziko opravy:** nízke
- **Náročnosť:** M
- **Poznámky:** Komponent Skeleton (list, page, detail, recipe, cards) so shimmerom po 250 ms, pri obmedzení pohybu bez pohybu; nasadený na 17 obrazovkách a v HouseholdProvider. Schválené majiteľom 2. 12. 2026 („všetky okrem čísla 3“); v testovacej appke commit 3ba09ea. Overené na nasadenej testovacej adrese: nahlad.cjs – všetkých 14 kontrol schválených návrhov OK (kontroly veľkých nadpisov vynechané, návrh zamietnutý), hláška a kostra v témach Jantár/Smaragd/Indigo tmavá a Grafit svetlá; preklikanie.cjs 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui.cjs 11 veľkostí × 36 obrazoviek 0 nálezov aj axe, panely svetlé aj tmavé 0, nakup.cjs 10/10, pridavanie.cjs 14/14 (nová verzia testu z 39da19f), 0 chýb JS.

## UI-028

**Varenie: krok je stena tučného písma s hustým riadkovaním** · UI · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `features/recipes/CookPage.tsx`, štýly varenia
- **Aktuálne:** ~22 px tučne, riadkovanie ~1,25, dlhý krok zaberie obrazovku a končí pod tlačidlami; zvýraznené suroviny nevyniknú, lebo tučné je všetko.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Hrúbka 500, riadkovanie 1,45, suroviny tučné vo farbe; súvisí s A11Y-004.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Text kroku 26 px / 500 / 1,32 (dlhšie kroky 23 a 21 px); suroviny rovnako hrubé, líšia sa farbou (pokyn 29. 11.). Schválené majiteľom 2. 12. 2026 („všetky okrem čísla 3“); v testovacej appke commit 5957945. Overené na nasadenej testovacej adrese: nahlad.cjs – všetkých 14 kontrol schválených návrhov OK (kontroly veľkých nadpisov vynechané, návrh zamietnutý), hláška a kostra v témach Jantár/Smaragd/Indigo tmavá a Grafit svetlá; preklikanie.cjs 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui.cjs 11 veľkostí × 36 obrazoviek 0 nálezov aj axe, panely svetlé aj tmavé 0, nakup.cjs 10/10, pridavanie.cjs 14/14 (nová verzia testu z 39da19f), 0 chýb JS.

## UX-002

**Vypršané/zrušené prihlásenie: výzva „Prihlás sa znova“ bez tlačidla na prihlásenie** · UX · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** Brána appky (HouseholdProvider) – celá appka
- **Očakávané:** Keď server reláciu odmietne (401 / JWT expired), appka ponúkne „Prihlásiť sa“ a otvorí prihlásenie.
- **Aktuálne:** Celá obrazovka je len hláška „Nepodarilo sa načítať údaje – Prihlásenie vypršalo. Prihlás sa znova.“ a tlačidlo „Skúsiť znova“, ktoré stále zlyhá (bez lišty, bez odhlásenia) – slepá ulička.
- **Reprodukcia:** Prihlásiť sa, potom všetky odpovede /rest/v1 podvrhnúť na 401 PGRST301 (`states.cjs`, krok 3). V praxi: relácia zrušená na serveri (zmena hesla, odhlásenie všade, zmazaný účet) kým je prístupový token ešte platný.
- **Súbory:** `src/features/household/HouseholdProvider.tsx`, `src/components/ui.tsx`, `src/lib/errors.ts`, `src/features/auth/api.ts`
- **Dôkaz:** Pred: fotka state-401.png. Po: `signin401.cjs` – tlačidlo „Prihlásiť sa“, ťuk → /auth s formulárom. Unit test `src/lib/errors.test.ts` (isAuthError).
- **Príčina:** ErrorState vedel len „Skúsiť znova“; chyba prihlásenia sa neodlišovala.
- **Oprava:** `isAuthError()` v lib/errors.ts; ErrorState má voliteľné `onSignIn`; brána appky pri chybe prihlásenia odhlási v zariadení (`signOutHere`) → AuthProvider otvorí prihlásenie.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** Nielsen #9; OWASP ASVS V3 (session management) – relácia odmietnutá serverom sa má ukončiť aj v klientovi
- **Poznámky:** Overené aj na nasadenej náhľadovej adrese vetvy 28. 11. (Playwright).

## UX-006

**Hláška po vytvorení zoznamu je zbytočná (bez slovesa) a ~4 s zakrýva bubliny Často kupuješ** · UX · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `features/lists/NewListSheet.tsx` / ShoppingHub (toast po vytvorení)
- **Aktuálne:** Po Vytvoriť: „Zoznam Audit dizajnu 08:00 · zajtra“ nad bublinami častých vecí, ktoré človek práve chce ťukať; zoznam už vidí na obrazovke.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Pri vytvorení z Nákupov hlášku vynechať; pri vytvorení inde (hlas, recept) „Zoznam vytvorený · Otvoriť“.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Hláška po vytvorení zoznamu odstránená (zoznam sa hneď otvorí). Schválené majiteľom 2. 12. 2026 („všetky okrem čísla 3“); v testovacej appke commit d3b42e9. Overené na nasadenej testovacej adrese: nahlad.cjs – všetkých 14 kontrol schválených návrhov OK (kontroly veľkých nadpisov vynechané, návrh zamietnutý), hláška a kostra v témach Jantár/Smaragd/Indigo tmavá a Grafit svetlá; preklikanie.cjs 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui.cjs 11 veľkostí × 36 obrazoviek 0 nálezov aj axe, panely svetlé aj tmavé 0, nakup.cjs 10/10, pridavanie.cjs 14/14 (nová verzia testu z 39da19f), 0 chýb JS.

## UX-008

**Chýbajúce bločky: tri rôzne čísla (59 / 60 / 9+) a červené upozornenia na 4 miestach** · UX · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** `features/lists/missing.tsx` (MISSING_MS 30 dní), `HistoryScreens.tsx` (všetky LATER), lišta, avatar
- **Aktuálne:** Domov a Výdavky „59“ (30 dní), História „Bez bločku · 60“ (bez limitu), lišta „9+“ natrvalo, červená bodka na avatare, červený štítok „chýba bloček“ na každom riadku Histórie – únava z upozornení.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Jedna definícia čísla; odznak len za nové od poslednej návštevy (alebo 7 dní); v Histórii sivý text namiesto červeného štítku. Rozhodnutie majiteľa.
- **Riziko opravy:** nízke
- **Náročnosť:** M
- **Poznámky:** isMissing() – jedno pravidlo (30 dní) pre Domov, Výdavky a Históriu; odznak len za 7 dní (+ bločky na kontrolu); v Histórii sivý text namiesto červeného štítku. Pozn.: odznak v testovacej DB ukazuje 9+ aj tak – 12 bločkov čaká na kontrolu. Schválené majiteľom 2. 12. 2026 („všetky okrem čísla 3“); v testovacej appke commit 762840f. Overené na nasadenej testovacej adrese: nahlad.cjs – všetkých 14 kontrol schválených návrhov OK (kontroly veľkých nadpisov vynechané, návrh zamietnutý), hláška a kostra v témach Jantár/Smaragd/Indigo tmavá a Grafit svetlá; preklikanie.cjs 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui.cjs 11 veľkostí × 36 obrazoviek 0 nálezov aj axe, panely svetlé aj tmavé 0, nakup.cjs 10/10, pridavanie.cjs 14/14 (nová verzia testu z 39da19f), 0 chýb JS.

## UX-010

**Pomlčka „–“ namiesto sumy pôsobí ako chyba** · UX · P2 · Verified · istota: confirmed

- **Oblasť / komponent:** Detail nákupu (HistoryScreens), karta Odhad nákupu (ListView)
- **Aktuálne:** „SPOLU –“ pri nákupe bez bločku; „Odhad nákupu –“ pri prázdnom zozname alebo všetkom v košíku.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs) | Etapa 1 – commit 97833af, nasadené do testovacej appky 2. 12. 2026; overené na nasadenej adrese: vlastná kontrola overenie1.cjs 24/24, preklikanie 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui 11 veľkostí × 36 obrazoviek 0 nálezov (aj axe), panely svetlé/tmavé 0, nákup 10/10, pridávanie 13/13.
- **Oprava:** „Suma príde z bločku · odhad ~X €“; pri prázdnom zozname číslo skryť.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Detail nákupu: „Odhad ~X €“, inak „Suma príde z bločku“ / „Suma nie je známa“; karta odhadu: „Všetko je v košíku“ / „Cena zatiaľ neznáma“, nikdy samotná pomlčka.

## A11Y-002

**Tmavé Sklo: slabý kontrast počtu v nadpise a červeného odznaku** · A11Y · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** Bločky (`.h2 .cnt`), Výdavky (`.mrc-i b` – odznak chýbajúcich bločkov) vo vzhľade Sklo tmavé
- **Aktuálne:** axe color-contrast: `.h2 .cnt` #727273 na #050506 = 4,23 : 1; odznak biely text na #ff6b6f = 2,76 : 1 (potrebné 4,5 : 1 pri 13 px). Ostatné 3 vzhľady bez nálezu.
- **Reprodukcia:** LOOK=sklo-tmava VIEWPORTS=390x844 node testy/audit-ui.cjs
- **Súbory:** `prototyp/css/g.css`, `prototyp/css/polish.css`
- **Oprava:** V prototype (jediný vzor) tmavší podklad odznaku v `.g.t-d` (napr. #d13b40 ≈ 4,6 : 1) a svetlejší `--ter` pre `.h2 .cnt`; potom `python3 prototyp/do-appky.py`. Mení farbu odznaku → ukázať majiteľovi.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** WCAG 2.2 SC 1.4.3 Contrast (Minimum)
- **Poznámky:** Tmavé Sklo: odznak #d13b40 (4,8 : 1), počty v nadpisoch a skupinách farbou --sec. Overené axe (náhľadová adresa vetvy 28. 11.): Bločky, Výdavky 0 nálezov kontrastu.

## A11Y-003

**Ochutnávač: galéria fotiek sa nedá ovládať klávesnicou** · A11Y · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** Ochutnávač (`.phs-s[aria-roledescription=carousel]`)
- **Aktuálne:** axe scrollable-region-focusable (serious): posuvná galéria nemá fokusovateľný obsah ani tabindex.
- **Oprava:** tabindex=0 na galériu + šípky vľavo/vpravo (ťuk vľavo/vpravo už existuje).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** WCAG 2.2 SC 2.1.1 Keyboard
- **Poznámky:** Galéria: role=region, názov receptu, tabIndex=0, rámček fokusu; šípky fungovali už predtým. axe Ochutnávač 0 nálezov (náhľadová adresa vetvy 28. 11.).

## A11Y-004

**Varenie vo vzhľade Sklo: oranžové množstvá surovín na fotke sú ťažko čitateľné** · A11Y · P3 · Open · istota: hypothesis

- **Oblasť / komponent:** Varenie (`/recipes/r/:id/cook`), vzhľad Sklo (fotka jedla v pozadí)
- **Aktuálne:** Množstvá „(z 100 g)“, „(1 kg)“, „(60 g)“ v oranžovo-červenej farbe na hnedej fotke; biely text kroku je čitateľný vďaka tieňu, množstvá nie. axe kontrast textu na obrázku nemeria (výsledok „incomplete“), preto len vizuálne zistenie.
- **Reprodukcia:** Preklikanie vzhľad sklo-svetla, obrazovka varenie (fotka sklo-svetla-varenie.png).
- **Oprava:** Množstvám na fotke dať rovnaký tieň/podklad ako textu kroku alebo svetlejší odtieň akcentu. Zmena v prototype → ukázať majiteľovi.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** WCAG 2.2 SC 1.4.3

## A11Y-005

**Dolná lišta: odznak „9+“ nesedí s textom pre čítačku („Výdavky, 27 čaká“)** · A11Y · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** `AppShell.tsx` – karty dolnej lišty
- **Aktuálne:** axe: label-content-name-mismatch na každej obrazovke, keď čaká viac ako 9 bločkov.
- **Oprava:** Odznak skrytý pre čítačku, presný počet v skrytom texte za názvom karty (trieda `.sr-only`), bez aria-label.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** axe na Domove, Nákupoch a Receptoch: 0 nálezov.

## A11Y-006

**Typografia: najmenšie písmo 10,5 px, sivý text ilustrácie bločku s kontrastom 3,4:1** · A11Y · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** `polish.css`, `kniha.css`
- **Aktuálne:** Inventár typografie: 4 612 textov na 36 obrazovkách × 2 vzhľady; 30 veľkostí, väčšina z jednotnej škály (11,5 / 12,5 štítky / 13 / 15 / 17 / 22 / 28 / 34), odchýlky sú logá obchodov, avatary, grafy a varenie.
- **Oprava:** Minimum 11 px („Často kupuješ“, upozornenie v tabuľke); ilustrácia bločku kontrast 4,5:1.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Zvyšok axe (popisy stĺpcov grafov „aug: 36 €“, časté položky „ťukaním pridáš kusy“, riadok Bez dňa) je len pre čítačku obrazovky, nie vizuálny – nechané na fázu prístupnosti.

## A11Y-008

**Obľúbený obchod sa líši len farbou hviezdy (ružová vs. čierna, obe plné)** · A11Y · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** Viac → Moje obchody
- **Aktuálne:** Obľúbený = ružová plná hviezda (mimo palety témy), ostatné = čierna plná; WCAG 1.4.1.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs) | Etapa 1 – commit 97833af, nasadené do testovacej appky 2. 12. 2026; overené na nasadenej adrese: vlastná kontrola overenie1.cjs 24/24, preklikanie 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui 11 veľkostí × 36 obrazoviek 0 nálezov (aj axe), panely svetlé/tmavé 0, nákup 10/10, pridávanie 13/13.
- **Oprava:** Obľúbený = plná hviezda vo farbe témy, ostatné = obrys.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Obľúbený obchod: plná hviezda vo farbe témy (--acc), ostatné obrys (Phosphor bold).

## A11Y-009

**Hlasový názov sa nezhoduje s viditeľným textom (axe label-content-name-mismatch, 37×)** · A11Y · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** grafy Výdavkov (stĺpce), bubliny Často kupuješ, Plán týždňa (.rmain)
- **Aktuálne:** Stĺpec „sep: 681 €“ pri viditeľnom „681“; bublina „Chlieb – ťukaním pridáš kusy“ pri viditeľnom „Chlieb ~1,09 €“ (WCAG 2.5.3).
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs) | Etapa 1 – commit 97833af, nasadené do testovacej appky 2. 12. 2026; overené na nasadenej adrese: vlastná kontrola overenie1.cjs 24/24, preklikanie 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui 11 veľkostí × 36 obrazoviek 0 nálezov (aj axe), panely svetlé/tmavé 0, nákup 10/10, pridávanie 13/13.
- **Oprava:** Názov začať viditeľným textom, nápovedu do aria-describedby.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** axe label-content-name-mismatch 37× → 0: stĺpce grafov (aria-label začína viditeľným mesiacom, medzera medzi textami), čipy výberu (aria-describedby namiesto aria-label), naplánovaný recept (aria-haspopup).

## CONTENT-001

**Rovnaký zdroj receptov pod rôznymi názvami (Apetit / apetitonline.cz …)** · CONTENT · P3 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** Kniha receptov – `book_sources.site` (zobrazenie „Fotka z …“, súhrn kontroly „z N webov“)
- **Aktuálne:** Apetit 213 × apetitonline.cz 88; Víkendové pečení 15 × vikendovepeceni.cz 13; recepty.cz 17 × Recepty.cz 5; Kuchyňa Lidla 876 × kuchynalidla.sk 3. Počet „webov“ v súhrne kontroly (`new Set(site)`) potom započíta jeden web dvakrát.
- **Reprodukcia:** SQL: select site, count(*) from book_sources group by 1 (testovacia DB, 28. 11.).
- **Súbory:** `src/features/recipes/kniha.ts:508`, `src/features/recipes/book.tsx:323`, `tools/kniha/`
- **Oprava:** Jednotný názov webu v linke (`tools/kniha`) + úprava existujúcich riadkov (UPDATE v testovacej DB). Dotýka sa pravidiel knihy → na schválenie.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## CONTENT-004

**Suroviny bez množstva mali v nákupe poznámku „potrebné 0 undefined“** · CONTENT · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** `buyPlan` (ocot podľa chuti, knedle na výber)
- **Oprava:** Bez množstva bez „potrebné …“; staršie položky sa pri zobrazení vyčistia. Testy v logic.test.ts a recipeNote.test.ts.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## DATABASE-001

**Chýbajú kontroly (CHECK) na sumy a množstvá bločkov a nákladov AI** · DATABASE · P3 · Open · istota: confirmed

- **Oblasť / komponent:** `receipt_items`, `receipts.total`, `ai_usage`
- **Aktuálne:** Ukladanie výsledku AI hodnoty neoveruje; dnešné dáta sú v poriadku (8 záporných riadkov = vratky/zálohy, legitímne).
- **Dôkaz:** SECURITY_AUDIT.md – DB-01
- **Oprava:** CHECK s rozumnými hranicami (záporné povoliť pre vratky) – migrácia na schválenie.
- **Riziko opravy:** nízke

## DATABASE-002

**Cudzie kľúče bez indexu (31 test / 25 ostrá) a RLS politiky s `auth.uid()` vyhodnocovaným pre každý riadok (11 / 4)** · DATABASE · P3 · Open · istota: confirmed

- **Oblasť / komponent:** Poradca výkonu Supabase
- **Aktuálne:** Pri raste dát pomalšie mazanie a dotazy; dnes pri malých dátach bez merateľného dopadu.
- **Dôkaz:** SECURITY_AUDIT.md – DB-02
- **Oprava:** Indexy len tam, kde to ukáže plán dotazu; `(select auth.uid())` v politikách.
- **Riziko opravy:** nízke
- **Zdroj:** https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys

## DEVOPS-003

**Preklikanie netestovalo detail receptu ani varenie (zastarané id receptu)** · DEVOPS · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** testy/preklikanie.cjs
- **Aktuálne:** Predvolený recept `svieckova` v knihe už nie je → obrazovky „recept“ a „varenie“ ukazovali „Recept sa nenašiel“ / prázdno a test to nehlásil.
- **Súbory:** `testy/preklikanie.cjs`
- **Oprava:** Predvolené id `svieckova_na_smotane_s_brusnicami_a_domacou` (overené v testovacej DB).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Overené 28. 11. na náhľadovej adrese vetvy: recept aj varenie sa vykreslia (preklikanie ONLY=recept,varenie).

## DEVOPS-006

**npm audit: zraniteľnosti len vo vývojových knižniciach (vitest/tinypool, undici cez wrangler)** · DEVOPS · P3 · Open · istota: confirmed

- **Oblasť / komponent:** devDependencies
- **Aktuálne:** Produkčné závislosti: 0 nálezov. Vývojové: 2 critical, 1 high, 3 moderate – do appky v prehliadači sa nedostanú.
- **Dôkaz:** SECURITY_AUDIT.md – DEV-03
- **Oprava:** Aktualizovať vitest a wrangler samostatne s kontrolou (nie hromadne).
- **Riziko opravy:** nízke

## DEVOPS-008

**Automatická kontrola nevidela text mimo bubliny (tlačidlá, štítky, prepínače)** · DEVOPS · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** testy/preklikanie.cjs, testy/audit-ui.cjs
- **Aktuálne:** Majiteľ našiel na iPhone chyby, ktoré preklikanie nehlásilo – kontrolovalo len text mimo obrazovky a prekrytia.
- **Oprava:** Nová kontrola textOutside (viditeľný text vs. okraj tlačidla/štítku/prepínača) + prekrytia po riadkoch textu. Celá appka: 36 obrazoviek × 320/390/430 px + Sklo tmavé 360/430 px = 0 nálezov po opravách.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Pribudlo testy/panely.cjs – 8 panelov (Pridať suroviny, Naplánovať, menu zoznamu, detail položky, Nová domácnosť, Rozpočet, Export, O aplikácii) pri 390 a 320 px: 0 nálezov. Neprekryté: skutočný iPhone/Safari (emulácia Chromium).

## FRONTEND-003

**22 súborov štýlov (~430 kB) závislých od poradia, 136× !important, mŕtve štýly zrušených tém** · FRONTEND · P3 · Confirmed · istota: confirmed

- **Oblasť / komponent:** `main.tsx` (poradie importov), `mockup/mockup.css` (.w 177 pravidiel), `styles.css`, `design.css`, `styles/themes.css`
- **Aktuálne:** Opravy sa robia „navrch“ – hlavná príčina nejednotností (napr. hláška z design.css).
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Postupne: zmazať štýly zrušených tém, hlášky/bannery/stavy do mockupu, zlúčiť malé súbory; cieľ < 250 kB; po každom kroku preklikanie 10 vzhľadov.
- **Riziko opravy:** stredné
- **Náročnosť:** L

## FUNCTIONAL-004

**Varenie: krok bez skupiny ukazuje pri čipe množstvo z niektorej skupiny (voda na varenie = voda do cesta)** · FUNCTIONAL · P3 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** Recepty → Varenie, čipy surovín pri kroku bez skupiny (ingGroup) alebo pri ďalšej zmienke suroviny
- **Očakávané:** Čip s množstvom len tam, kde je množstvo jasné – rovnako ako množstvá v texte kroku (prvá zmienka, „druhú cibuľu“ = časť).
- **Aktuálne:** Pirohy, krok 3 „Vo veľkom hrnci priveďte do varu vodu, osoľte…“: čipy „soľ 1 lyžička | voda 140 ml“ (soľ a voda do cesta); krok 4 „druhú cibuľu“: čip „cibuľa 2 ks“. Krokov bez skupiny s čipom zo skupiny je v testovacej DB 284 v 198 receptoch (nie všetky chybné).
- **Reprodukcia:** Varenie receptu pirohy_s_bramborovo_tvarohovou_naplni, kroky 3 a 4.
- **Súbory:** `src/features/recipes/kniha.ts (stepFoods)`, `src/features/recipes/CookPage.tsx`
- **Dôkaz:** Výpočet stepFoods nad 1417 receptami testovacej DB (2. 12.).
- **Príčina:** Čipy (stepFoods) ukazujú každú spomenutú surovinu s celým množstvom, kým text kroku (stepAmounts) dopĺňa množstvo len pri prvej zmienke a pri časti píše „z 2 ks“.
- **Oprava:** Odporúčanie: čipy odvodiť z toho istého výpočtu ako množstvá v texte (pri ďalšej zmienke čip bez čísla alebo „z …“). Mení to, čo varenie ukazuje, preto najprv rozhodnutie majiteľa.
- **Riziko opravy:** stredné
- **Náročnosť:** M
- **Zdroj:** Kontrola opravy FUNCTIONAL-003 (2. 12.)

## PERFORMANCE-001

**Nákupy: samostatný dotaz na položky za každý zoznam (N+1)** · PERFORMANCE · P3 · Confirmed · istota: confirmed

- **Oblasť / komponent:** Nákupy (`/lists`) – `useItems(list.id)` v každej karte
- **Aktuálne:** 15 otvorených zoznamov = 15 súbežných GET shopping_list_items (spolu 18 volaní pri otvorení obrazovky).
- **Reprodukcia:** `calls.cjs /lists` – zoznam volaní Supabase pri otvorení obrazovky.
- **Súbory:** `src/features/lists/ShoppingHub.tsx:186`, `src/features/lists/api.ts:52`
- **Dôkaz:** 18 volaní, z toho 15× `shopping_list_items?list_id=eq.<id>` v tej istej milisekunde.
- **Dopad:** Volania bežia súbežne (HTTP/2), takže latencia rastie málo; zato pri realtime zmene sa obnovia všetky a výhodou je okamžité otvorenie zoznamu z cache. Pri desiatkach zoznamov / tisícoch domácností to je zbytočná záťaž.
- **Oprava:** Jeden dotaz `list_id=in.(…)` a naplnenie cache jednotlivých zoznamov (setQueryData) – až s meraním; zatiaľ nízka priorita.
- **Riziko opravy:** stredné (cache a realtime invalidácia)
- **Náročnosť:** M
- **Zdroj:** TanStack Query – Seeding the query cache

## PERFORMANCE-002

**Pri štarte sa domácnosti načítajú dvakrát** · PERFORMANCE · P3 · Confirmed · istota: confirmed

- **Oblasť / komponent:** Štart appky (Domov)
- **Aktuálne:** GET households?select=id,name,created_at v 13. a 384. ms toho istého štartu.
- **Reprodukcia:** `calls.cjs /` po prihlásení.
- **Dôkaz:** Zoznam volaní pri otvorení Domova (22 volaní).
- **Oprava:** Zistiť, ktorý kľúč dotazu/obnova to spôsobuje (pravdepodobne obnovenie cache z telefónu + refetch) – overiť pred opravou.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Príčina neistá: jeden dotaz useHouseholds, AuthProvider ani realtime pri štarte neinvaliduje. Hypotéza: obnovenie cache z telefónu + refetch po mount. Malý dopad (1 malá požiadavka).

## PERFORMANCE-003

**Prvé spustenie stiahne celú knihu receptov (~4,9 MB údajov) už na Domove** · PERFORMANCE · P3 · Confirmed · istota: confirmed

- **Oblasť / komponent:** Domov / kniha receptov (`useBookRecipes`, `loadBook`)
- **Aktuálne:** Pri prvom prihlásení: book_recipes 3 409 kB + 1 180 kB a book_sources 249 kB + 105 kB (veľkosť rozbalených údajov). Ďalšie štarty používajú kópiu v zariadení (IndexedDB, odtlačok knihy) – to je dobre vyriešené.
- **Reprodukcia:** `calls.cjs /` v novom prehliadači (bez IndexedDB).
- **Dôkaz:** Veľkosti odpovedí z Playwright `response.body()`.
- **Dopad:** Prvý dojem na mobilných dátach (pomalý štart, spotreba dát); pri 3 000 receptoch (cieľ) ~12 MB.
- **Oprava:** Návrh: na Domove knihu nesťahovať (len naplánované recepty), zoznam knihy bez `ingredients/steps` (detail až pri otvorení). Zmena dátového toku → na schválenie.
- **Riziko opravy:** stredné
- **Náročnosť:** M
- **Poznámky:** Skutočný prenos (gzip) nezmeraný – Resource Timing nevidí cudziu doménu bez Timing-Allow-Origin.

## PRIVACY-002

**Súkromný zoznam: iný člen domácnosti môže cez `list_price_hints` vidieť jeho položky** · PRIVACY · P3 · Open · istota: hypothesis

- **Oblasť / komponent:** DB funkcia `list_price_hints`
- **Aktuálne:** Kontroluje členstvo v domácnosti namiesto `can_access_list`; id súkromného zoznamu je viditeľné cez `receipts.list_id`. Neoverené – v testovacej DB nie je domácnosť s 2 členmi (otázka O-3).
- **Dôkaz:** SECURITY_AUDIT.md – SEC-10
- **Oprava:** Použiť `can_access_list`; regresný test v core_test.
- **Riziko opravy:** nízke

## PRIVACY-003

**Po odchode posledného člena ostanú fotky bločkov v úložisku navždy** · PRIVACY · P3 · Open · istota: hypothesis

- **Oblasť / komponent:** `leave_household` vs. `delete-account`
- **Aktuálne:** Riadky sa zmažú, súbory v Storage nie (to robí len zmazanie účtu).
- **Dôkaz:** SECURITY_AUDIT.md – PRIV-01
- **Oprava:** Mazanie súborov aj pri zániku domácnosti odchodom.
- **Riziko opravy:** nízke

## SECURITY-006

**Predvolené práva: nové tabuľky dostanú ALL pre anon aj authenticated, nové funkcie EXECUTE** · SECURITY · P3 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** DB – `pg_default_acl` (príčina SECURITY-001 a SECURITY-007)
- **Aktuálne:** Ochranu tak drží len RLS a ručné `revoke` v každej migrácii – zabudnutie = diera.
- **Dôkaz:** SECURITY_AUDIT.md – SEC-06
- **Oprava:** Migrácia `alter default privileges … revoke` + explicitné granty len tam, kde treba. Zmena práv DB → na schválenie, najprv testovacia DB + core_test.
- **Riziko opravy:** stredné

## SECURITY-007

**Testovacia DB: pomocná tabuľka `_upload_steps` s plnými právami pre anon, mimo migrácií** · SECURITY · P3 · Open · istota: confirmed

- **Oblasť / komponent:** Testovacia DB
- **Aktuálne:** RLS ju zatiaľ blokuje, ale nie je v repozitári ani v migráciách.
- **Dôkaz:** SECURITY_AUDIT.md – SEC-07
- **Oprava:** Zistiť pôvod (DEVOPS-005) a buď zahrnúť do migrácie, alebo zmazať (zmazanie = súhlas majiteľa).
- **Riziko opravy:** nízke

## SECURITY-008

**Edge funkcie vracajú klientovi vnútorný text chyby (`detail`)** · SECURITY · P3 · Open · istota: confirmed

- **Oblasť / komponent:** parse-voice:219, recipe-ai:403, read-statement:182, normalize-products:284
- **Aktuálne:** Používateľovi aj prípadnému útočníkovi sa môžu ukázať interné detaily (Gemini, SQL).
- **Dôkaz:** SECURITY_AUDIT.md – SEC-08
- **Oprava:** Klientovi len kód chyby, detail do logu.
- **Riziko opravy:** nízke

## SECURITY-009

**Import receptu z odkazu: ochrana pred SSRF len podľa mena servera, presmerovania sa sledujú pred kontrolou** · SECURITY · P3 · Open · istota: hypothesis

- **Oblasť / komponent:** `supabase/functions/recipe-ai/index.ts:207-233`
- **Aktuálne:** Odkaz môže cez presmerovanie viesť na vnútornú adresu.
- **Dôkaz:** SECURITY_AUDIT.md – SEC-09
- **Oprava:** Kontrolovať každé presmerovanie (redirect: manual) a IP po DNS.
- **Riziko opravy:** nízke

## SECURITY-010

**Vypnutá ochrana pred uniknutými heslami (test aj ostrá)** · SECURITY · P3 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** Supabase Auth – nastavenie
- **Aktuálne:** Pri registrácii e-mailom môže používateľ zvoliť heslo známe z únikov.
- **Dôkaz:** SECURITY_AUDIT.md – SEC-14
- **Oprava:** Supabase → Authentication → Policies/Passwords → „Leaked password protection“ zapnúť (krok pre majiteľa; v niektorých plánoch je platená).
- **Riziko opravy:** nízke
- **Zdroj:** https://supabase.com/docs/guides/auth/password-security

## UI-001

**Šírka 320 px: orezané texty na Domove a v poli zoznamu** · UI · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** Domov (karta Nákupy, Treba vybaviť), zoznam (pole Napíš alebo nadiktuj)
- **Aktuálne:** „7 polož…“, „Najnovší: T…“, placeholder „Napíš alebo nadiktuj položk“ orezaný; nadpis „Naplánované recepty“ a „Plán týždňa“ sa zalomia na 2 riadky. Preklikanie 11 veľkostí: jediný nález rozloženia celej appky – na Domove pri 320 px sa prekrýva nadpis „NAPLÁNOVANÉ RECEPTY“ s tlačidlom „Plán týždňa“.
- **Reprodukcia:** testy/audit-ui.cjs, 320×568 (iPhone SE 1. gen.) – fotky domov.png, zoznam.png.
- **Dôkaz:** Fotky 320×568 z 28. 11.
- **Oprava:** Kratší placeholder na úzkych displejoch / menšie tlačidlo Nakupovať (len ikona pod 340 px). Overiť s majiteľom, či je 320 px cieľová veľkosť (najmenší podporovaný iPhone má 375 px).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** WCAG 2.2 SC 1.4.10 Reflow (320 CSS px)
- **Poznámky:** Prekryv nadpisu a odkazu opravený v prototype (polish.css, `.hsec-h`), overené: 320×568 Domov 0 nálezov (náhľadová adresa vetvy 28. 11.). Orezanie s „…“ pri 320 px (placeholder, „7 polož…“) ostáva – zámerné skracovanie, nie chyba.

## UI-002

**Varenie pri 320 px: zvýraznené suroviny v kroku sa prekrývajú medzi riadkami** · UI · P3 · Not Applicable · istota: hypothesis

- **Oblasť / komponent:** `/recipes/r/:id/cook` (zvýraznenie surovín a množstiev v texte kroku)
- **Aktuálne:** Preklikanie 320×568: prekrytie „mrkvy“ a „Hovädzie (1 kg)“ – pravdepodobne podklad zvýraznenia s okrajom zasahuje do susedného riadku. Overiť fotkou.
- **Oprava:** Zvýrazneniu dať `box-decoration-break: clone` a menší zvislý okraj alebo väčší riadkovanie.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Falošný nález detektora: „Hovädzie (1 kg)“ pokračuje na ďalší riadok a obdĺžnik okolo oboch riadkov zasiahol „mrkvy“; na obrázku sa nič neprekrýva. Detektor teraz porovnáva jednotlivé riadky (getClientRects).

## UI-005

**Plán týždňa pri 320 px: názov receptu sa láme uprostred slova, podnadpis 9 riadkov** · UI · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** Recepty → Plán týždňa → Bez dňa / Z minulých dní
- **Oprava:** adapt.css: názov a podnadpis max. 2 riadky s „…“ bez lámania slov; pod 375 px tlačidlo „Určiť deň“ len ikona (meno v aria-label).
- **Riziko opravy:** nízke
- **Náročnosť:** S

## UI-006

**Viac pri 320 px: názov riadku jazyka skrátený na „J a…“** · UI · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** Viac → Nastavenia → Jazyk (`LanguagePicker`)
- **Dôkaz:** Fotka panelov pri 320 px (testy/panely.cjs) pred a po.
- **Oprava:** Prepínač jazyka clamp(136px, 44vw, 170px) namiesto pevných 170 px – „Jazyk“ sa zmestí celý.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## UI-007

**Položka z receptu: mätúce dve čísla („250 g · potrebné 65 g“), cena za jednotku len pri vážených** · UI · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** Zoznam – riadok položky (`ListView`, `PriceLine`), `buyPlan`
- **Oprava:** Oranžovo len koľko chce recept („potrebné 80 g“) – nové položky aj staršie (zobrazenie `needOnly`); v riadku s cenou orientačná cena za kg/l (balené podľa veľkosti výrobku), €/ks pri kusových baleniach a pri viac kusoch. Overené: „~2,49 € · 9,96 €/kg … potrebné 80 g“.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Pokyn majiteľa 29. 11. Úplné riešenie (jeden riadok na produkt, vaša hodnota hlavná, recepty pod ňou, upozornenie keď nestačí) čaká na súhlas – CONTENT-003.

## UI-011

**Nákupy: dlhý názov zoznamu zalomený do 5 riadkov (vedľa avatar, cena a košík)** · UI · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** `lists/ShoppingHub.tsx`, `polish.css`
- **Aktuálne:** Kontrolný hárok obrazoviek.
- **Oprava:** Avatar / zámok pri dátume, názov má celú šírku (5 → 3 riadky).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Overené pred/po.

## UI-012

**Zoznam (Sklo): dlhý názov receptu VEĽKÝMI PÍSMENAMI na 3 riadky** · UI · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** `polish.css` (`.g button.group .gl`)
- **Aktuálne:** Kontrolný hárok obrazoviek.
- **Oprava:** Názov receptu bežnými písmenami 15 px (ako v Teplej kuchyni); krátke nadpisy kategórií ostávajú veľkými.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Overené pred/po.

## UI-019

**Štyri rodiny upozornení s rôznym vzhľadom (bublina, hláška hore/dole, banner, plochý pásik Bez signálu)** · UI · P3 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** `components/toast.tsx`, `components/ui.tsx` (OfflineBanner), `AppShell.tsx` (reconnecting)
- **Aktuálne:** Pásik pripojenia je plochý pás z Tailwindu (bg-warning-soft), nie sklo témy; bublina, hláška a banner majú každá iný tvar a miesto.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Hierarchia: stav na mieste / hláška = moja akcia / banner = akcia iného / pásik = pripojenie; jeden vzhľad pre každú, pásik v skle témy.
- **Riziko opravy:** nízke
- **Náročnosť:** M

## UI-022

**Nadpisy sekcií v dvoch štýloch (VEĽKÉ riedke písmená vs. tučná veta)** · UI · P3 · Confirmed · istota: confirmed

- **Oblasť / komponent:** Párovanie, Kam pridať, Nový zoznam, grafy (MESIACE) vs. Čo sa kúpilo, Kúpené
- **Aktuálne:** „NA ZOZNAME, NIE NA BLOČKU (2)“, „KAM PRIDAŤ“ popri „Čo sa kúpilo“, „Obchody a ceny“.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Tučná veta = nadpis sekcie; veľké písmená len popis poľa vnútri karty/panela.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## UI-023

**Dve sady ikon vedľa seba (Phosphor + Lucide)** · UI · P3 · Confirmed · istota: confirmed

- **Oblasť / komponent:** 25 súborov s `lucide-react` (toast, kit, ui, CategoryIcon, AuthPage…), `mockup/icons.ts`
- **Aktuálne:** Hlášky, krížiky panelov, plus/mínus, bannery, ikony kategórií a oko pri hesle sú Lucide (iná hrúbka a zaoblenie) popri Phosphor (309 použití).
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Všetko na Phosphor, `lucide-react` odstrániť.
- **Riziko opravy:** nízke
- **Náročnosť:** M

## UI-024

**Farba „hotovo“ a „vybrané“ nemá pravidlo (zelená vs. farba témy vs. čierna)** · UI · P3 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** nákup (fajka položky), FinishScreen, čipy výberu
- **Aktuálne:** Fajka položky zelená, Všetko v košíku a taška vo farbe témy, vybraný čip čierny, hlavné tlačidlo vo farbe témy.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Rozhodnúť raz (napr. hotovo = zelená, vybrané = farba témy) a zapísať do štýlov.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## UI-025

**Dizajnové hodnoty sa nepoužívajú: 38 veľkostí písma, 24 hrúbok, 47 zaoblení, 257 tieňov, 34 vrstiev, ~1 470 farieb natvrdo** · UI · P3 · Confirmed · istota: confirmed

- **Oblasť / komponent:** všetkých 22 súborov štýlov (najmä generovaný mockup.css, styles.css, design.css)
- **Aktuálne:** Napr. písmo 13 / 13,5 / 14 / 14,5 / 15 / 15,5 px, hrúbky 440–820 – „takmer rovnaké“ hodnoty na susedných kartách.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Postupne bez zmeny vzhľadu: stupnica písma 7 krokov, hrúbky 400–800, zaoblenia 8/12/16/22/28/pilulka, pomenované vrstvy.
- **Riziko opravy:** stredné
- **Náročnosť:** L

## UI-027

**Animácie bez spoločného rytmu: 86 dĺžok, 32 kriviek, 383 dĺžok natvrdo** · UI · P3 · Confirmed · istota: confirmed

- **Oblasť / komponent:** všetky súbory štýlov; premenné --dur-1…5, --ease-* (217 použití)
- **Aktuálne:** 12 rôznych pružných prekmitov, dĺžky 25 ms až 10 s.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Gramatika pohybu (100–150 / 200–250 / 280–350 ms / oslava ≤ 1,2 s, 3 krivky + 1 pružina) a nahradenie hodnôt premennými.
- **Riziko opravy:** nízke
- **Náročnosť:** M

## UX-001

**Varenie neznámeho receptu = prázdna obrazovka bez cesty späť** · UX · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** Recepty → Varenie (`/recipes/r/:id/cook`)
- **Očakávané:** Pri neznámom recepte (starý odkaz, zmazaný recept) správa „Recept sa nenašiel“ a tlačidlo späť – ako na detaile receptu.
- **Aktuálne:** Úplne prázdna obrazovka (varenie skrýva lištu), jediná cesta je gesto späť.
- **Reprodukcia:** Otvoriť /recipes/r/neexistujuci-recept/cook (preklikanie 320×568 – fotka varenie.png).
- **Súbory:** `src/features/recipes/CookPage.tsx`
- **Dôkaz:** Pred opravou: preklikanie 28. 11. (prázdna fotka). Po oprave: lokálny build staging + Playwright `cook404.cjs`: text „Recepty · Recept sa nenašiel“, ťuk na Späť → /recipes.
- **Príčina:** `if (!r) return recipes.isPending ? <Spinner /> : null;`
- **Oprava:** Rovnaká obrazovka „Recept sa nenašiel“ s tlačidlom Späť ako v RecipePage.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** Nielsen #3 User control and freedom, #9 Help users recover from errors
- **Poznámky:** Overené aj na nasadenej náhľadovej adrese vetvy 28. 11. (Playwright).

## UX-003

**Výdavky počas načítania ukazujú „Minuté 0 €“** · UX · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** Výdavky (`/analytics`) – súčet obdobia (oba vzhľady)
- **Očakávané:** Kým súčet nie je načítaný, neukazovať nulu (napr. „–“).
- **Aktuálne:** Pri pomalej sieti sa ukáže „MINUTÉ 0 €“ a prázdny graf – vyzerá to, že sa nič neminulo.
- **Reprodukcia:** Spomaliť /rest/v1 o 4 s, otvoriť /analytics, fotka po 1,5 s (`states.cjs`, krok 4).
- **Súbory:** `src/features/analytics/MoneyPage.tsx`
- **Dôkaz:** Pred: state-slow.png „MINUTÉ 0€“. Po: text „MINUTÉ –€“.
- **Príčina:** `const total = o?.total ?? 0` sa vykreslí aj bez údajov.
- **Oprava:** `sumText` = „–“, kým nie sú údaje.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Zdroj:** Nielsen #1 Visibility of system status

## UX-004

**Po znovunačítaní stránky História chvíľu neukazuje práve dokončený nákup** · UX · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** `/history` + uložená kópia údajov v zariadení (`lib/offlineCache.ts`)
- **Aktuálne:** testy/nakup.cjs na testovacej appke 29. 11.: 2 z 3 behov krok 8 zlyhal – po dokončení nákupu a znovunačítaní /history do 10 s chýbal nový nákup (v DB bol ukončený správne). V novom okne sa ukáže do 2 s. Pri bežnom používaní bez znovunačítania sa zoznam obnoví (mutácia ho invaliduje).
- **Príčina:** Hypotéza: obnovená kópia z localStorage sa berie ako čerstvá (staleTime 10 s), preto sa po znovunačítaní hneď nedopytuje.
- **Oprava:** Obnovené údaje označiť ako staré (refetch po štarte) alebo pri dokončení nákupu uložiť kópiu hneď.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** restoreCache: po obnovení kópie invalidateQueries({refetchType:'none'}) – údaje sa ukážu hneď, obrazovky sa dopýtajú servera. testy/nakup.cjs 3/3 (predtým 1/3), offline režim funguje.

## UX-005

**Domov ukazoval len jeden zoznam – majiteľ musel prechádzať do Nákupov** · UX · P3 · Fixed · istota: confirmed

- **Oblasť / komponent:** Domov → Nákupy (`HomePage`)
- **Oprava:** Tri najbližšie otvorené zoznamy (práve vytvorený, potom s položkami, potom prázdne) + prebiehajúci nákup navrchu. Overené: 3 riadky s počtom položiek a odhadom.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Pokyn majiteľa 29. 11.

## UX-007

**Naraz len jedna hláška – nová prepíše starú (aj chybu)** · UX · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** `components/toast.tsx` (jeden stav toast)
- **Aktuálne:** Chyba a hneď po nej informácia: chyba zmizne skôr, než sa dá prečítať.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Rad hlášok (vidno jednu, ďalšia po nej), chyba má prednosť.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Rad hlášok: duplicita sa ignoruje, chyba predbehne bežnú (hláška s Vrátiť sa vráti do radu), najviac 3 čakajúce, bežná sa pri čakajúcej skráti na 1,5 s; 7 testov enqueue. Schválené majiteľom 2. 12. 2026 („všetky okrem čísla 3“); v testovacej appke commit d3b42e9. Overené na nasadenej testovacej adrese: nahlad.cjs – všetkých 14 kontrol schválených návrhov OK (kontroly veľkých nadpisov vynechané, návrh zamietnutý), hláška a kostra v témach Jantár/Smaragd/Indigo tmavá a Grafit svetlá; preklikanie.cjs 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui.cjs 11 veľkostí × 36 obrazoviek 0 nálezov aj axe, panely svetlé aj tmavé 0, nakup.cjs 10/10, pridavanie.cjs 14/14 (nová verzia testu z 39da19f), 0 chýb JS.

## UX-009

**Upozornenia: prepínače svietia naplno, hoci telefón upozornenia zakázal** · UX · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** `features/more/` – obrazovka Upozornenia
- **Aktuálne:** Oznam „Upozornenia sú v telefóne zakázané“ a pod ním 6 zapnutých prepínačov vo farbe témy.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs) | Etapa 1 – commit 97833af, nasadené do testovacej appky 2. 12. 2026; overené na nasadenej adrese: vlastná kontrola overenie1.cjs 24/24, preklikanie 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui 11 veľkostí × 36 obrazoviek 0 nálezov (aj axe), panely svetlé/tmavé 0, nákup 10/10, pridávanie 13/13.
- **Oprava:** Kým telefón nepovolí, prepínače stlmiť (voľby ostanú uložené), ťuk ukáže, kde povoliť.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Vyriešené inak, než navrhoval audit: prepínače sa NEstlmia, lebo ovládajú aj oznámenia v otvorenej appke (stlmenie by klamalo). Kým upozornenia do telefónu nie sú zapnuté, text pod prepínačmi (push.footerAppOnly) vysvetlí, že voľby platia pre upozornenia v appke.

## UX-011

**Chybové a prázdne obrazovky každá iná; súhrny pôsobia rozporne** · UX · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** RecipePage (nenájdený), ListView (neexistuje), App (neznáma adresa), `components/ui.tsx` ErrorState, Bločky, Výdavky Rok
- **Aktuálne:** „Recept sa nenašiel“ len ikona a nadpis bez vysvetlenia a tlačidla; neznáma adresa potichu na Domov; ErrorState v starom banneri; Bločky „0 bločkov · spolu 0,00 €“ nad „Na kontrolu 12“; „▲ 1 617 € viac ako k 2. 12.“ bez „vlani“.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs) | Etapa 1 – commit 97833af, nasadené do testovacej appky 2. 12. 2026; overené na nasadenej adrese: vlastná kontrola overenie1.cjs 24/24, preklikanie 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui 11 veľkostí × 36 obrazoviek 0 nálezov (aj axe), panely svetlé/tmavé 0, nákup 10/10, pridávanie 13/13.
- **Oprava:** Jedna súčiastka stavu v štýle mockupu (ikona, nadpis, veta, akcia) podľa vzoru „Zoznam už neexistuje“; doplniť texty súhrnov.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Chybová obrazovka v štýle appky (ErrorState), „Recept sa nenašiel“ s cestou späť na detaile aj vo varení, súhrny „December: 0 bločkov · spolu 0,00 €“ a „viac ako vlani k 2. 12.“.

## UX-012

**Koniec nákupu trvá ~3,5 s do použiteľných tlačidiel** · UX · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** `features/lists/FinishScreen.tsx`, `styles/shopdone.css`
- **Aktuálne:** Snímky: fajka 0 s → rozostrenie ~1,1 s → taška ~2,0 s → konečný stav ~3,4 s; ťuk preskočí, ale nie je to zjavné.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs)
- **Oprava:** Celé do ~1,5 s, dlhšia verzia len pri prvom nákupe. Rozhodnutie majiteľa (návrh D).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Posledná položka 300/420 ms, koniec sa otvorí po 80 ms, skrátené animácie tašky; namerané lokálne: otvorenie ~0,5 s, tlačidlá ~1,5 s po poslednom ťuku (predtým ~3,5 s). Schválené majiteľom 2. 12. 2026 („všetky okrem čísla 3“); v testovacej appke commit 568138c. Overené na nasadenej testovacej adrese: nahlad.cjs – všetkých 14 kontrol schválených návrhov OK (kontroly veľkých nadpisov vynechané, návrh zamietnutý), hláška a kostra v témach Jantár/Smaragd/Indigo tmavá a Grafit svetlá; preklikanie.cjs 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui.cjs 11 veľkostí × 36 obrazoviek 0 nálezov aj axe, panely svetlé aj tmavé 0, nakup.cjs 10/10, pridavanie.cjs 14/14 (nová verzia testu z 39da19f), 0 chýb JS.

## UX-013

**Zlúčenie výrobkov sa pýta systémovým oknom prehliadača (window.confirm)** · UX · P3 · Verified · istota: confirmed

- **Oblasť / komponent:** `features/analytics/ProductPage.tsx:408`
- **Aktuálne:** Sivé okno prehliadača s adresou stránky mimo vzhľadu appky.
- **Dôkaz:** Audit dizajnu 2. 12. 2026 – docs/product-audit/UI_UX_AUDIT.md; snímky zo scratchpadu (audit-ui 36 obrazoviek × 320/390/1440, panely svetlé/tmavé, stavy.cjs) | Etapa 1 – commit 97833af, nasadené do testovacej appky 2. 12. 2026; overené na nasadenej adrese: vlastná kontrola overenie1.cjs 24/24, preklikanie 10 vzhľadov × 36 obrazoviek 0 nálezov, audit-ui 11 veľkostí × 36 obrazoviek 0 nálezov (aj axe), panely svetlé/tmavé 0, nákup 10/10, pridávanie 13/13.
- **Oprava:** ConfirmDialog ako pri mazaní zoznamu.
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Zlúčenie výrobkov potvrdzuje ConfirmDialog appky namiesto window.confirm.

## CONTENT-002

**Dva recepty s rovnakým názvom (Hrášková polievka, Krupicová kaša)** · CONTENT · P4 · Open · istota: confirmed

- **Oblasť / komponent:** Kniha receptov
- **Aktuálne:** `hraskova_polievka` (Apetit) a `hraskova_polievka_batat` (Kuchyňa Lidla) majú v appke rovnaký názov; podobne `krupicova_kasa` (sladké) a `krupicova_kasa_ranajky` (raňajky). Vo výsledkoch hľadania sa nedajú rozlíšiť. 1 recept bez fotky (`cokoladove_muffiny`). Inak: 1 422 receptov, všetky so zdrojom, postupom aj surovinami.
- **Reprodukcia:** SQL nad book_recipes (testovacia DB, 28. 11.).
- **Oprava:** Ponechať názov zo zdroja (pravidlo presnej kópie), v zozname ukázať rozlišovací údaj (zdroj alebo kategóriu). Na rozhodnutie majiteľa.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## CONTENT-003

**Suroviny z receptu sa v nákupe spájajú a zaokrúhľujú (2 mrkvy + 75 g → 0,25 kg)** · CONTENT · P4 · Requires Approval · istota: confirmed

- **Oblasť / komponent:** Recept → Pridať suroviny → nový zoznam
- **Aktuálne:** Funkčný test 29. 11. (sviečková): 18 položiek v novom zozname (zhodne s panelom), plán receptu na zajtra, Domov so štítkom Nové. Množstvá: „2 mrkvy“ + „75 g mrkvy“ → Mrkva 0,250 kg; petržlen 65 g → 0,100 kg; zeler 60 g → 0,100 kg.
- **Oprava:** Rozhodnutie majiteľa: je spájanie a zaokrúhlenie na nákupné množstvo želané, alebo má ostať pôvodné množstvo (pravidlo „appka nič nedomýšľa“)?
- **Riziko opravy:** –
- **Náročnosť:** S
- **Poznámky:** 29. 11.: majiteľ chce, aby oranžovo bolo len množstvo na recept (hotové, UI-007). Návrh úplného riešenia (jeden riadok na produkt, hodnota majiteľa hlavná, recepty pod ňou, upozornenie „recepty potrebujú viac“, odstránenie receptu zoberie len jeho časť) – čaká na súhlas; vyžaduje zmenu DB. Spresnenie 29. 11. (overené v testovacej appke): dopísanie produktu, ktorý už v zozname je, ho nespojí s „mojou hodnotou“, ale sčíta (recept 1 ks maslo + napísané „maslo 2“ → 3 ks); recept pridaný až po vlastnej položke vytvorí druhý riadok s rovnakým názvom (databázové `add_item` nespája). Náhľad návrhu (vaše číslo platí, recept ukáže potrebu, upozornenie + „Zvýšiť na 2 ks“) poslaný majiteľovi.

## DATABASE-003

**Údržba DB: duplicitná pozícia v `favorite_tiles`, search_path `recipe_subcategory_ok`, siroty súkromných zoznamov, Realtime DELETE bez filtra** · DATABASE · P4 · Open · istota: confirmed

- **Oblasť / komponent:** DB
- **Aktuálne:** Drobné nekonzistencie; žiadny vplyv na bezpečnosť izolácie.
- **Dôkaz:** SECURITY_AUDIT.md – DB-03, DB-04, DB-05, SEC-16
- **Oprava:** Unikátny index (user, household, position), `set search_path = ''`.
- **Riziko opravy:** nízke

## DEVOPS-007

**Kontrola prekrytí v preklikaní hlási falošný nález pri texte orezanom posuvnou oblasťou** · DEVOPS · P4 · Verified · istota: confirmed

- **Oblasť / komponent:** testy/preklikanie.cjs (CHECK) – varenie vo vzhľade Sklo
- **Aktuálne:** Odsek dlhého kroku presahuje do orezanej (posúvanej) časti pod tlačidlami; detektor porovnáva celé obdĺžniky a hlási prekrytie s „Späť“ a „Ďalší krok“, hoci na obrazovke sa nič neprekrýva (overené fotkou).
- **Oprava:** Pri prekrytí orezať obdĺžnik prvku hranicami najbližšieho posuvného predka (overflow auto/hidden).
- **Riziko opravy:** nízke
- **Náročnosť:** S
- **Poznámky:** Detektor porovnáva len viditeľnú časť (orezanú posuvným predkom). Preklikanie zlúčenej verzie: 4 vzhľady × 36 obrazoviek, 0 nálezov.

## FRONTEND-002

**Volania servera mimo `api.ts` (log_voice_live, push)** · FRONTEND · P4 · Open · istota: confirmed

- **Oblasť / komponent:** `src/features/voice/live.ts:177`, `src/features/more/push.ts`
- **Aktuálne:** Pravidlo CLAUDE.md „prístup k dátam v features/*/api.ts“: 4 volania RPC sú v iných súboroch (push.ts funguje ako api modul). Inak kód drží pravidlá: 1 výskyt `any`, 19 prázdnych catch (takmer všetky okolo localStorage – zámerne).
- **Oprava:** Presunúť do api.ts pri najbližšej úprave týchto častí.
- **Riziko opravy:** nízke
- **Náročnosť:** S

## SECURITY-011

**Drobnosti edge funkcií a RPC: idempotencia `add_item` pred kontrolou prístupu, CORS *, service-role kľúč ako apikey, prevzatie push endpointu, pozvať môže každý člen** · SECURITY · P4 · Open · istota: hypothesis

- **Oblasť / komponent:** add_item, edge funkcie, save_push_subscription
- **Aktuálne:** Bez praktického dopadu pri dnešnom použití; podrobnosti v správe.
- **Dôkaz:** SECURITY_AUDIT.md – SEC-11, SEC-12, SEC-13, SEC-15, SEC-17
- **Oprava:** Postupne pri ďalšej práci na týchto častiach.
- **Riziko opravy:** nízke

## UI-014

**Prepínače zelené (iOS) mimo farby témy; svetlé Sklo: cena receptu pri nadpise skupiny s kontrastom 3,4:1** · UI · P4 · Fixed · istota: confirmed

- **Oblasť / komponent:** `polish.css`
- **Aktuálne:** Kontrola dizajnu 29. 11.
- **Oprava:** Prepínače farbou témy; tmavší odtieň ceny (4,5:1). Pozor: generátor mockup.css nepozná :not() – použitá trieda .t-l.
- **Riziko opravy:** nízke
- **Náročnosť:** S
