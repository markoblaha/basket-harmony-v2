# Basket Harmony — komplexný produktový audit

**MASTER PROMPT pre Claude Code** | Production Readiness, UI/UX, QA, Security & Performance

> Zdroj: dokument majiteľa „Basket_Harmony_Master_Audit.pdf“ (prevzatý 28. 11. 2026 bez obsahových zmien).
> Je to záväzné pracovné zadanie, nie výsledok auditu. Výklad zadania pre tento projekt (rozpory so zásadami
> v `CLAUDE.md` a ako sa riešia) je v `MASTER_AUDIT_PLAN.md`, priebeh v `AUDIT_PROGRESS.md`.

## Účel dokumentu

Tento dokument je pracovné zadanie pre Claude Code, nie výsledok vykonaného auditu. Cieľom je profesionálne preveriť
existujúcu aplikáciu pred komerčným nasadením, odstrániť chyby a zachovať jej identitu. Predpokladaný stack je React,
TypeScript, Supabase a Cloudflare; skutočný stav over v repozitári. Interaktívne ukážky z pôvodnej konverzácie sú tu
nahradené textovými špecifikáciami.

## MASTER PROMPT

### 1. Rola a hlavný cieľ

Prevezmi zodpovednosť za komplexný profesionálny audit, stabilizáciu, optimalizáciu a prípravu celej aplikácie Basket
Harmony na komerčné produkčné nasadenie. Pracuj na úrovni multidisciplinárneho seniorného tímu: Principal Software
Engineer, Senior Frontend/Backend Engineer, Software Architect, Senior Product Designer, UI/UX Designer, Design System
Specialist, UX Researcher, UX Writer, Accessibility Specialist, QA Automation Engineer, Security Engineer, Database
Engineer, Performance Engineer, DevOps Engineer, Product Manager, Mobile Application Specialist a SaaS Product Specialist.

Ak máš dostupné subagenty, rozdeľ medzi nich odborné oblasti. Každý musí pracovať podľa konkrétnych kritérií a poskytovať
overiteľné výsledky. Aplikáciu posudzuj ako komerčný produkt určený pre skutočných platiacich používateľov. Cieľom je
kvalita, stabilita, konzistentnosť, bezpečnosť, intuitívnosť, vizuálna profesionalita a udržiavateľnosť. Komerčný úspech
nie je garantovaný auditom; identifikuj hypotézy vyžadujúce používateľský výskum.

### 2. Základné pravidlá a obmedzenia

Nechcem kompletný redizajn. Zachovaj aktuálnu vizuálnu identitu, farebnú paletu, charakter aplikácie, existujúci dizajnový
smer, funkčné workflow, základnú architektúru (ak nemá preukázateľné zásadné problémy), používateľské dáta, funkcionality
a biznis logiku.

Automaticky opravuj jednoznačné chyby, nekonzistentnosti, nefunkčné prvky, nevhodné odsadenia, prekrývanie textov,
nesprávne zarovnania, nefunkčnú responzivitu, bezpečné optimalizácie a menšie vizuálne nedostatky.

Výrazné zmeny dizajnu, navigácie, architektúry, dátového modelu, autentifikácie alebo základných workflow neimplementuj
bez môjho schválenia. Vytvor dokumentáciu, porovnanie súčasného a navrhovaného stavu a podľa potreby samostatný
interaktívny prototyp. Každá zmena musí mať konkrétny prínos; nevymieňaj technológie iba kvôli módnym trendom.
Nevykonávaj deštruktívne operácie nad produkčnou databázou ani produkčný deployment bez schválenia. Nevypínaj bezpečnostné
mechanizmy len preto, aby testy prešli.

### 3. Prípravná fáza — pochopenie aplikácie

Pred implementáciou analyzuj celý repozitár, README, CLAUDE.md, dokumentáciu, verzie závislostí, Git históriu
a necommitnuté zmeny, technologický stack, frontend/backend, routing, stavový manažment, databázovú schému, autentifikáciu,
autorizáciu, API endpointy, databázové funkcie, migrácie, RLS, Storage, externé integrácie, konfiguračné súbory,
environment variables bez zverejnenia tajomstiev, testovaciu infraštruktúru, deployment pipeline, design system a všetky
roly a oprávnenia.

Vytvor inventár všetkých stránok, rout, funkcionalít, workflow, komponentov, modalov, dialogov, tooltipov, popoverov,
formulárov a stavov, databázových entít, integrácií a kritických závislostí. Nepredpokladaj funkčnosť iba na základe
existencie kódu. Rozlišuj implementované, funkčné, neúplné, neotestované a nefunkčné funkcie. Vytvor bezpečný pracovný
branch, zaznamenaj východiskový stav a zachovaj používateľské zmeny.

### 4. Metodológia a odborné referenčné zdroje

Používaj aktuálne, dôveryhodné a overiteľné zdroje; over ich relevantnosť pre použité verzie technológií. Rozlišuj
normatívne požiadavky, odporúčania, heuristiky, subjektívne preferencie a trendy. Pri dôležitom odporúčaní uveď zdroj,
dôvod, prínos a mieru istoty. Nevymýšľaj výskumy ani štatistiky.

- UI/UX: https://www.nngroup.com/ ; https://www.nngroup.com/articles/ten-usability-heuristics/ ; https://baymard.com/blog ;
  https://m3.material.io/ ; https://developer.apple.com/design/human-interface-guidelines/ ; https://lawsofux.com/ ;
  https://www.w3.org/WAI/ARIA/apg/
- Accessibility: https://www.w3.org/TR/WCAG22/ ; https://www.w3.org/WAI/ ; https://www.deque.com/axe/
- Performance: https://web.dev/ ; https://web.dev/articles/vitals ; https://developer.chrome.com/docs/lighthouse/ ;
  https://pagespeed.web.dev/
- Frontend: https://react.dev/ ; https://www.typescriptlang.org/docs/ ; https://tailwindcss.com/docs/ ;
  https://tanstack.com/query/latest/docs/ ; https://developer.mozilla.org/
- Backend: https://supabase.com/docs ; https://developers.cloudflare.com/ ; https://www.postgresql.org/docs/ ;
  https://supabase.com/docs/guides/database
- Security: https://owasp.org/ ; https://owasp.org/projects/asvs/ ; https://owasp.org/www-project-top-ten/ ;
  https://cheatsheetseries.owasp.org/
- Testing: https://playwright.dev/docs/intro ; https://playwright.dev/docs/test-snapshots ;
  https://playwright.dev/docs/accessibility-testing ; https://vitest.dev/ ; https://testing-library.com/docs/
- Marketplace: https://developer.apple.com/app-store/review/guidelines/ ; https://developer.android.com/quality ;
  https://play.google.com/console/about/
- Privacy: https://eur-lex.europa.eu/ ; https://www.edpb.europa.eu/

### 5. Kompletný vizuálny UI audit

Spusti aplikáciu v prehliadači a systematicky navštív každú dostupnú obrazovku. Kontroluj reálne vyrenderované UI,
nie iba zdrojový kód.

- **Layout a geometria:** horizontálne a vertikálne zarovnanie, padding, margin, vzdialenosti, vizuálna rovnováha,
  rozmery, grid, flexbox, nežiaduce prázdne priestory, horizontal/vertical overflow, orezanie, prekrývanie textov,
  tlačidiel a kariet, neviditeľné interaktívne prvky, z-index, fixed/sticky prvky, clipping tooltipov, prekrývanie
  navigáciou alebo klávesnicou a vnorený scroll.
- **Typografia:** fonty, veľkosti, weight, line height, letter spacing, hierarchia nadpisov, čitateľnosť, wrap,
  truncation, ellipsis, slovenská a česká diakritika, dlhé názvy receptov, produktov a domácností, formáty jednotiek
  a zväčšenie systémového písma.
- **Tlačidlá:** primary/secondary/tertiary/destructive hierarchia, rozmery, klikateľná plocha, farby, ikony, zarovnanie,
  text, hover/focus/active/disabled/loading/success/error, ochrana proti opakovanému kliknutiu, spätná väzba, dotyk,
  pomalý internet. Identifikuj nefunkčné tlačidlá aj prvky, ktoré nepôsobia interaktívne.
- **Karty a zoznamy:** rozmery, padding, obrázky, aspect ratio, radius, borders, shadows, badges, statusy, ceny, názvy,
  metadáta, akčné tlačidlá, dlhý a krátky obsah, chýbajúce obrázky, veľké množstvo dát.
- **Modaly, popovery, tooltipy, toasty a bubliny:** hranice viewportu, clipping parent kontajnerom, šírka/výška, dlhý
  text, otvorenie/zatvorenie, dotyk, klávesnica, focus management, automatická zmena pozície pri nedostatku priestoru,
  konflikty vrstiev, blokovanie iných ovládacích prvkov, primeraná dĺžka zobrazenia notifikácií.

### 6. Design System Audit

Identifikuj existujúce pravidlá a design tokens: farby, typografia, spacing scale, radius, border width, shadows, ikony,
varianty tlačidiel/inputov/kariet, animácie, breakpointy, stavové farby a navigácia. Identifikuj hardcoded hodnoty
a nekonzistentné lokálne úpravy. Zjednoť skutočne duplicitné komponenty iba pri nízkom riziku a preukázateľnom znížení
komplexity. Nevytváraj nadmernú abstrakciu ani nový design system od nuly.

### 7. Responsive Design a Cross-device Audit

Testuj šírky viewportu v CSS pixeloch: 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440 a 1920 px, aj rozmery medzi
breakpointmi. Použi rôzne výšky, portrait a landscape. Otestuj malé iPhony vrátane iPhone 13 mini, väčšie iPhony,
Android, tablety, notebooky a desktop. Použi Chromium, WebKit a Firefox, ak sú dostupné.

Over safe area insets, notch, dynamickú výšku 100vh/100dvh, softvérovú klávesnicu, fixed bottom navigation, sticky
headers, scroll locking, touch gestures, fungovanie bez hoveru, zoom na 200 %, zalamovanie a modaly na malých
obrazovkách. Emuláciu nepovažuj za náhradu fyzických zariadení; zaznamenaj obmedzenia.

### 8. UX Audit

Analyzuj všetky hlavné používateľské cesty od začiatku do konca: intuitívnosť, discoverability, informačnú architektúru,
navigáciu, počet krokov, kognitívnu záťaž, konzistentnosť správania, viditeľnosť stavu, návrat späť, undo/recovery,
prevenciu chýb, potvrdenie deštruktívnych operácií, zrozumiteľnosť následkov, rýchlosť opakovaných činností, dostupnosť
najčastejších funkcií, nadbytočné potvrdenia a slepé cesty. Použi Nielsenove heuristiky. Neskracuj workflow na úkor
bezpečnosti a zrozumiteľnosti. Odlišuj potvrdený problém od hypotézy.

### 9. UX Writing a jazykový audit

Skontroluj názvy tlačidiel, nadpisy, popisy, nápovedy, tooltipy, placeholdery, chybové hlášky, dialógy, empty/loading
states, onboarding, notifikácie, labely, validácie, predplatné, nastavenia a navigáciu. Over gramatiku, diakritiku,
prirodzenosť, terminológiu a zrozumiteľnosť. Odstráň zbytočne technické formulácie.

Chybová hláška má podľa situácie vysvetliť, čo sa stalo, čo môže používateľ urobiť, či boli dáta uložené a ako
pokračovať. Over lokalizáciu, formáty dátumov, časov, mien, desatinných čísel, jednotiek a skloňovania. Nezobrazuj stack
traces ani citlivé informácie.

### 10. Animácie a microinteractions

Kontroluj plynulosť, trvanie, easing, konzistentnosť, výkon, prerušiteľnosť, opakované akcie, layout shifts, rušivé
efekty, modaly, loading indikátory, skeletons, toasty, rozbaľovanie, zmenu stavu tlačidiel a prechody medzi obrazovkami.
Rešpektuj prefers-reduced-motion. Nepridávaj animácie iba ako dekoráciu; musia zlepšiť orientáciu, spätnú väzbu alebo
pochopenie zmeny.

### 11. Kompletná kontrola stavov

Každú relevantnú obrazovku testuj v stavoch default, loading, empty, error, success, offline, disabled, unauthorized,
session expired, partial data, slow network, missing image, invalid input a large dataset. Testuj aj kombinácie.
Nevytváraj prázdne obrazovky bez vysvetlenia ani nekonečné loading indikátory bez recovery mechanizmu.

### 12. Accessibility Audit

Použi WCAG 2.2 Level AA ako cieľový technický štandard pre relevantné časti webu. Over kontrast textu a netextových
prvkov, čitateľnosť, veľkosť interaktívnych plôch, keyboard navigation, focus order/visibility/not obscured, screen
reader compatibility, semantic HTML, accessible names, ARIA, alt texty, labely, dostupné chybové hlásky, focus trapping,
return focus, oznámenia dynamických zmien, reflow, zoom, reduced motion a informácie sprostredkované iba farbou.
Použi axe-core a Playwright; doplň manuálnu alebo asistovanú kontrolu. Automatizovaný úspech nie je dôkaz úplnej WCAG zhody.

### 13. Funkčný audit Basket Harmony

Over skutočne implementované moduly: registrácia, prihlásenie, obnova hesla, overenie účtu, profil, domácnosti,
pozvánky, roly, synchronizácia zoznamov, pridávanie/úprava/mazanie položiek, označenie nakúpených položiek, nákupný
workflow, účtenky, história, štatistiky, analytika, vyhľadávanie/filtrovanie/detail receptov, pridávanie surovín do
zoznamu, porcie, gramáže, jednotky, alergény, nutričné informácie, plánovanie jedál, obľúbené, nastavenia,
administrácia a predplatné.

Zoznam nie je potvrdením existencie všetkých funkcií; rozšír ho podľa repozitára. Každé workflow testuj cez UI, backend
a databázu až po konečný výsledok. Over uloženie po refreshi, opätovnom prihlásení a otvorení na inom zariadení.

### 14. Edge Cases a odolnosť

Simuluj dlhý/prázdny text, špeciálne znaky, emoji, extrémne množstvá, nulové a záporné neplatné hodnoty, veľké čísla,
desatinné hodnoty, neplatné dátumy, duplicity, opakované kliknutia, paralelné požiadavky, súčasné úpravy členmi
domácnosti, odstránenie objektu iným používateľom, stratu a zmenu pripojenia, timeout, HTTP 400/401/403/404/409/429/500,
expiráciu session, refresh alebo návrat počas operácie, nedostupnosť externej služby, chýbajúce/nekompletné dáta. Over
race conditions, retry, idempotenciu a duplicitné zápisy. Predchádzaj strate dát pri zlyhaní operácie.

### 15. Frontend Architecture a Code Quality

Preskúmaj architektúru komponentov, oddelenie zodpovedností, duplicity, komplexné komponenty, dead code, nepoužívané
a kruhové závislosti, type safety, any, error boundaries, hooks, stale closures, side effects, nadbytočné useEffect
a dependency arrays, re-rendery, memory leaks, listener cleanup, stavový manažment, cache invalidation, optimistic
updates, recovery, routing, route protection, lazy loading a code splitting. Nerob plošný refactoring kvôli štýlu;
vyžaduj prínos a testy.

### 16. Backend, API a databáza

Over schému, constraints, foreign keys, unique constraints, referenčnú integritu, typy, normalizáciu, transakcie,
indexy, N+1 queries, pomalé SQL, nadbytočné dáta a API požiadavky, pagination, server-side filtering, full-text search,
RLS, RPC, Storage policies, realtime subscriptions, konzistentnosť, cache, rate limiting, server-side validation,
migrácie, backup a restore. Over izoláciu domácností pomocou skutočných rolí, nielen admin účtu. Optimalizácie podlož
meraniami, query plans a realistickými dátami. Zohľadni cenu indexov na zápis a veľkosť databázy.

### 17. Dáta, recepty a nákupný systém

Over prepočty jednotiek, gramáží, porcií, agregáciu surovín, zaokrúhľovanie, ceny, sumy, históriu, kategorizáciu,
duplicity receptov, vyhľadávanie s diakritikou/bez nej, synonymá, nutričné údaje, alergény, chýbajúce obrázky
a metadáta, provenienciu a licenčný stav obsahu. Nevydávaj nepodložené garancie bezpečnosti alergénov či presnosti
výživových údajov. Over rast databázy receptov a používateľského obsahu. Použi syntetické alebo anonymizované dáta.

### 18. Performance Audit

Zaznamenaj baseline pred optimalizáciou. Použi Lighthouse, Chrome DevTools, React Profiler, Playwright, Browser
Performance API, network waterfall, bundle analyzer, query plans a dostupný monitoring. Meraj prvé načítanie, navigácie,
bundle size, počet/objem požiadaviek, API latency, SQL, pamäť, CPU, renderovanie, long tasks, vyhľadávanie, obrázky,
cache hit rate a realtime subscriptions.

Ciele Core Web Vitals: LCP najviac 2,5 s; INP najviac 200 ms; CLS najviac 0,1. Vyhodnocuj 75. percentil reálnych
návštev tam, kde sú field data. Odlišuj lab a field merania. Testuj studenú/teplú cache, pomalšie mobilné zariadenia
a obmedzené pripojenie. Zopakuj merania za porovnateľných podmienok. Nevydávaj teoretickú optimalizáciu za preukázané
zlepšenie.

### 19. Security Audit

Použi OWASP ASVS a Top 10. Vytvor threat model. Over authentication, authorization, broken access control, IDOR/BOLA,
cross-tenant leakage, privilege escalation, sessions, tokens, XSS, SQL injection, CSRF/SSRF podľa architektúry, unsafe
redirects, input validation, file uploads, Storage permissions, secrets, API keys, zraniteľné závislosti, security
headers, CSP, CORS, rate limiting, abuse/brute force protection, citlivé logy, admin prístup, webhook a payment security.

Pri Supabase over RLS všetkých relevantných tabuliek, public klientské vs. privilegované serverové kľúče, absenciu
service-role kľúča vo frontende, Storage policies, privilegované databázové funkcie, role a obídenie RLS. Testuj iba
v autorizovanom lokálnom alebo staging prostredí. Nezverejňuj tajomstvá. Neaktualizuj plošne závislosti bez kontroly
kompatibility.

### 20. Privacy, GDPR a dôveryhodnosť

Posúď minimalizáciu dát, účel a evidenciu spracovania, export, vymazanie účtu a osobných údajov, retention, admin
prístup, analytiku, cookies/tracking, súhlasy, externé služby, ochranu citlivých informácií, privacy policy,
transparentnosť predplatného a licencie obsahu. Vytvor zoznam právnych otázok na odborné posúdenie; technický audit
nie je právne potvrdenie GDPR compliance.

### 21. Scalability a prevádzkové náklady

Vytvor realistické scenáre pre 100, 1 000, 10 000 a 50 000 používateľov. Rozlišuj registrovaných, aktívnych a súčasne
aktívnych. Definuj predpoklady. Analyzuj databázové operácie, Storage, prenos dát, obrázky, realtime, API, externé
služby, Cloudflare/Supabase limity, bottlenecky, náklady na používateľa a rast záťaže. Nerob predčasné mikroservisy ani
neodôvodnené optimalizácie. Odlišuj merania, modelované odhady a hypotézy.

### 22. Commercial Product Readiness

Posúď prvý dojem, onboarding, time to first value, zrozumiteľnosť hodnoty, dôveryhodnosť, každodenné použitie,
free/premium funkcionality, paywall, transparentnosť cien, správu/zrušenie/obnovu predplatného, podporu, feedback,
retenciu a dôvody frustrácie alebo odchodu. Navrhni analytické udalosti na overenie produktových hypotéz s rešpektom
k súkromiu. Analyzuj konkurenčné nákupné zoznamy, recepty a meal planning ako referenciu, nie na mechanické kopírovanie.
Nepoužívaj dark patterns ani zavádzajúce predplatné.

### 23. Marketplace a Mobile Readiness

Over typ aplikácie (web/PWA/hybrid/native) a distribučný plán. Podľa relevantnosti kontroluj manifest, ikony, splash
screen, PWA inštaláciu, service worker, cache updating, deep links, offline, safe areas, oprávnenia, push notifikácie,
account deletion, privacy disclosures, data safety, platby, predplatné, Apple App Store Review Guidelines, Google Play
pravidlá, fyzické zariadenia, review účet a fungovanie po aktualizácii. Zabalenie webu negarantuje schválenie
v obchode. Nerelevantné požiadavky označ N/A alebo ako budúce.

### 24. Observability, DevOps a spoľahlivosť

Skontroluj build, CI/CD, development/staging/production oddelenie, environment config, error monitoring, frontend
reporting, backend logs, databázový monitoring, uptime, performance monitoring, correlation IDs, monitoring kritických
operácií, backup, restore, rollback, migration safety, recovery po neúspešnom deploymente, incident response a alerting.
Identifikuj chyby, ktoré by ostali nepovšimnuté. Navrhni monitoring primeraný rozpočtu bez zbytočne drahých enterprise
nástrojov.

### 25. Automatizované testovanie

Vytvor udržateľnú infraštruktúru: unit, integration, component, E2E, visual regression, accessibility, API, database,
authorization, smoke, regression a primerané load tests v autorizovanom prostredí. Preferuj Playwright pre E2E/vizuálne
testy a existujúce vhodné nástroje. Pokry kritické workflow, biznis operácie, oprávnenia a failure modes, nie iba
percento code coverage. Opravené chyby majú podľa možnosti dostať regresný test. Používaj deterministické scenáre
a stabilné dáta. Neodstraňuj testy, aby umelo prešli. Mock nie je overená skutočná integrácia.

### 26. Automatizovaný vizuálny audit a detekcia prekrývania

Playwrightom otvor každú obrazovku, nastav rôzne viewporty, dátové stavy, otvor modaly, tooltipy a popovery, vytvor
a porovnaj screenshoty. Eviduj vizuálne regresie, horizontal overflow, clipping, prvky mimo viewportu, prekrytia,
rozmery textových kontajnerov a dostupnosť pri reálnom kliknutí.

Použi DOM geometrické merania, bounding boxes, computed styles a screenshoty. Samotný prienik bounding boxov nie je
automaticky chyba; rozlišuj zámerný layering od nežiaduceho prekrytia. Zaznamenaj route, viewport, browser, testovací
stav, komponent, screenshot, reprodukciu, príčinu a opravu. Vytvor baseline a neprepisuj ju automaticky, aby testy
prešli. Multimodálnu analýzu screenshotov použi ako doplnok deterministických testov.

### 27. Klasifikácia zistení

Každému problému priraď jedinečné ID a kategóriu: UI, UX, A11Y, FRONTEND, BACKEND, DATABASE, SECURITY, PERFORMANCE,
FUNCTIONAL, PRIVACY, CONTENT, DEVOPS, COMMERCIAL, MARKETPLACE.

- **P0 Critical:** bezpečnostný problém, strata dát alebo zásadná nefunkčnosť.
- **P1 High:** významný problém kritického workflow alebo väčšej skupiny používateľov.
- **P2 Medium:** relevantný problém kvality, použiteľnosti alebo výkonu.
- **P3 Low:** menšia chyba, nekonzistentnosť alebo vizuálny nedostatok.
- **P4 Enhancement:** voliteľný návrh zlepšenia.

Každé zistenie: ID, kategória, závažnosť, názov, popis, očakávané/aktuálne správanie, reprodukcia, súbory, komponenty,
dôkaz, root cause, dopad, oprava, riziko, komplexita, referenčný zdroj a stav. Stavy: Open, Confirmed, In Progress,
Fixed, Verified, Requires Approval, Blocked, Not Tested, Not Applicable. Fixed nie je automaticky Verified.

### 28. Pravidlá automatickej implementácie

Automaticky opravuj bezpečné jednoznačné chyby s nízkym rizikom: text overlap, overflow, clipping tooltipov, odsadenia,
zarovnania, menšiu responzivitu, nefunkčné tlačidlá, accessible names, preklepy, loading states, preukázané duplicity,
jednoznačnú logiku a lokálne výkonnostné optimalizácie. Opravu zdokumentuj a otestuj.

Schválenie vyžaduj pri zásadnom layoute, identite, navigácii, kritickom workflow, dátovom modeli, rizikových migráciách,
auth, architektonickom refactoringu, zmene stacku, nových platených službách, predplatnom/cenotvorbe, deštruktívnych
operáciách a produkčnom deploymente. Medzitým pokračuj ostatnými bezpečnými prácami.

### 29. Interaktívne prototypy väčších zmien

Významné zmeny neimplementuj priamo. Vytvor izolovaný interaktívny prototyp alebo preview. Použi existujúce farby, fonty
a komponenty, pokiaľ nie sú predmetom návrhu. Umožni navigáciu, tlačidlá, modaly, simuláciu stavov, mobil/desktop
a porovnanie pôvodného a navrhovaného riešenia. Použi mockované/anonymizované dáta; nepovoľ zápisy do produkčnej databázy.

Pre každý návrh vysvetli problém, súčasný a navrhovaný stav, alternatívy, očakávaný prínos, nevýhody, náročnosť, riziko
regresie a či je nutný pred vydaním. Umožni samostatné schválenie návrhov.

### 30. Dokumentácia a Audit Dashboard

Vytvor `docs/product-audit/` a minimálne tieto dokumenty:

- MASTER_AUDIT_PLAN.md, PROJECT_INVENTORY.md, ARCHITECTURE_REVIEW.md
- UI_UX_AUDIT.md, DESIGN_SYSTEM_AUDIT.md, RESPONSIVE_AUDIT.md, ACCESSIBILITY_AUDIT.md
- FUNCTIONAL_AUDIT.md, SECURITY_AUDIT.md, DATABASE_AUDIT.md, PERFORMANCE_AUDIT.md
- PRIVACY_AUDIT.md, COMMERCIAL_READINESS.md, MARKETPLACE_READINESS.md
- TEST_COVERAGE_MATRIX.md, ISSUE_REGISTER.md, PROPOSED_CHANGES.md, CHANGELOG.md
- RELEASE_READINESS_REPORT.md, AUDIT_PROGRESS.md

Podľa potreby vytvor adresáre pre screenshoty, before/after, performance reports, test results, visual regression,
interactive previews a strojovo čitateľné výsledky. Vytvor JSON register zistení. Ak je primerané, vytvor izolovaný
lokálny Audit Dashboard: celkové/opravené/overené problémy, rozdelenie podľa kategórie a závažnosti, stav testov,
pokrytie obrazoviek, neotestované funkcie, screenshoty, before/after, výkon a návrhy na schválenie. Dashboard nepatrí do
produkčnej aplikácie. Percentá odvodzuj z reálneho inventára a kontrol.

### 31. Kontinuálny priebeh práce

Fázy: 1 discovery a inventár; 2 baseline a audit; 3 potvrdenie a prioritizácia; 4 bezpečné opravy; 5 automatizované
a manuálne overenie; 6 nezávislá regresná kontrola; 7 prototypy väčších zmien; 8 release vyhodnotenie. Po každej fáze
aktualizuj AUDIT_PROGRESS.md: vykonané, otestované, výsledky, opravy, schválenia, blockery, neotestované oblasti a ďalší
konkrétny krok. Pri konci kontextu alebo relácie ulož presný checkpoint. Nezastavuj sa pri každom menšom rozhodnutí;
pri nedostupných nástrojoch alebo prístupe dokumentuj blocker a pokračuj dostupnými úlohami.

### 32. Nezávislé overovanie

Ak sú dostupní subagenti, oddeľ Audit, Implementation, QA, Security reviewer, UI/UX reviewer a Final review.
Implementačný agent nemá byť jediným validátorom vlastnej práce. Preskúmaj skutočný diff, spusti testy a over správanie.
Zabráň súbežným nekontrolovaným úpravám rovnakých súborov; integruj menšie logické celky.

### 33. Definition of Done

Pred pozitívnym verdiktom vyžaduj úspešný produkčný build, typecheck, lint, relevantné testy, overené kritické workflow,
autentifikáciu a autorizáciu, žiadne známe nevyriešené P0, žiadne neakceptované blokujúce P1, zdokumentované vizuálne
kontroly, viewporty, accessibility, performance, prevenciu kritických bezpečnostných problémov, monitoring, rollback
a evidenciu zvyšných rizík. Netvrď, že aplikácia je bezchybná alebo úplne bezpečná. Netvrď úspech testu bez skutočného
vykonania a výsledku.

### 34. Release Readiness Report

Vytvor zrozumiteľný report: executive summary, rozsah, metodológia, nástroje, zdroje, zistenia, implementované/overené
opravy, nevyriešené problémy, bezpečnostné riziká, výkon pred/po, stav testov, UI/UX, accessibility, databáza,
architektúra, komerčná a distribučná pripravenosť, návrhy na schválenie, limity, neotestované oblasti a odporúčania.
Verdikt GO (pripravené v overenom rozsahu), CONDITIONAL GO (po splnení podmienok), NO-GO (blokujúce problémy).
Zdôvodni dôkazmi. Ak používaš skóre, zverejni metodiku, váhy, pokrytie a neistotu.

### 35. Začni vykonávaním zadania

Neodpovedaj iba teoretickým plánom. Preskúmaj repozitár, vytvor inventár, audit plán, register a baseline. Začni
reálnym auditom podľa pravidiel. Používaj dostupné nástroje, terminál, prehliadač, testovaciu infraštruktúru, subagentov
a oficiálne zdroje. Vykonaj bezpečné opravy, opakované testovanie a dokumentáciu. Pri veľkých zmenách zachovaj pôvodný
stav a priprav návrh na samostatné schválenie. Cieľom nie je množstvo kódu ani zmien, ale skutočná kvalita,
spoľahlivosť, používateľská hodnota a produkčná pripravenosť pri zachovaní identity.

## Príloha A — Nástroje a priority

Samotný prompt nestačí. Claude potrebuje reálny prístup k aplikácii, terminálu a prehliadaču. Playwright v kombinácii
s vizuálnou analýzou screenshotov je najdôležitejší pri hľadaní chýb, ktoré sa zo zdrojového kódu nedajú spoľahlivo
odhaliť.

- **Kritické:** Playwright (E2E a vizuálne testy), Browser MCP alebo browser automation (reálne UI).
- **Vysoká priorita:** Chrome DevTools (DOM, sieť, pamäť), Lighthouse (výkon), axe-core (accessibility), Supabase MCP
  (databáza a konfigurácia), GitHub (história a review), Vitest (unit/integration).
- **Doplnkové:** React DevTools (renderovanie), Context7 (dokumentácia), k6 (neskoršie záťažové testy), Sentry alebo
  primeraná alternatíva (monitoring pred nasadením).

### Príklady vizuálnych kontrol

Karta receptu: dlhý názov sa nesmie prekrývať s tlačidlom Pridať. Oprava má zachovať identitu karty a zabezpečiť
dostatočný priestor na text i akciu. Nápoveda: dlhá bublina na malom mobile nesmie presahovať obrazovku ani blokovať
relevantnú akciu. Zvoľ vhodné zalamovanie a umiestnenie. Ide o ilustračné príklady, nie zistenia zo skutočnej aplikácie.

### Odporúčané poradie priorít

1. Bezpečnosť a integrita dát: autentifikácia, RLS, izolácia domácností a správnosť zápisov.
2. Hlavné workflow: registrácia, nákupy, synchronizácia, recepty, zoznamy a história.
3. Mobilné UI/UX a responzivita: tlačidlá, karty, texty, nápovedy a navigácia.
4. Automatizované regresné testy: ochrana existujúcich funkcií pri ďalšom AI vývoji.
5. Výkon a prevádzkové náklady: databáza, obrázky, API, cache a renderovanie.
6. Komerčná pripravenosť: onboarding, predplatné, dôveryhodnosť, monitoring, distribúcia.
7. Voliteľné estetické vylepšenia: dekoratívne animácie, alternatívne layouty.

### Interaktívny Audit Dashboard — špecifikácia

Dashboard generuj zo strojovo čitateľného registra zistení. Zobraz celkové zistenia, otvorené problémy, overené opravy,
návrhy na schválenie, stav jednotlivých kategórií a filter podľa kategórie, závažnosti a stavu. Každá položka má ID,
názov, kategóriu, prioritu, stav a dôkaz. Zobraz GO/CONDITIONAL GO/NO-GO podľa pravidiel auditu. Nepoužívaj fiktívne
údaje ako skutočné výsledky. Príklady položiek: UI-001 prekrývanie textu v karte, SEC-001 izolácia domácností, UI-002
tooltip mimo viewportu, PERF-001 nadmerné API požiadavky, UX-003 návrh navigácie, A11Y-001 focus indikátor, DB-001
vyhľadávanie receptov, QA-001 súbežné nákupy. Tieto príklady nie sú potvrdenými chybami.

### Quality Gates po ďalšom vývoji

Nová funkcionalita → build, typecheck, unit, E2E a vizuálne testy → pri neúspechu oprava a opakovanie → pri úspechu
code review → staging → schválenie nasadenia. Kód nie je pripravený len preto, že ho AI označila za hotový.

### Čomu sa vyhnúť

Plošný redizajn a refactoring, hromadné aktualizácie knižníc, iba desktopové testovanie, iba statická kontrola kódu,
testovanie jedným účtom, automatický prepis screenshot baseline, snaha dosiahnuť Lighthouse 100 za každú cenu,
zbytočné nástroje, testovanie na produkčných dátach a spoliehanie sa na sebahodnotenie AI.

## Príloha B — Pokračovanie v ďalšej relácii Claude Code

Ulož master prompt do `docs/product-audit/MASTER_AUDIT_INSTRUCTIONS.md`. Do `CLAUDE.md` pridaj pravidlo, že pri audite
musí Claude tento dokument načítať. V ďalšej relácii zadaj:

> Pokračuj v komplexnom audite a produkčnej stabilizácii aplikácie podľa dokumentu
> docs/product-audit/MASTER_AUDIT_INSTRUCTIONS.md.
> Najskôr načítaj aktuálny AUDIT_PROGRESS.md, ISSUE_REGISTER.md, výsledky testov, existujúce zmeny a posledný checkpoint.
> Pokračuj od poslednej nedokončenej úlohy. Neopakuj už vykonané kontroly, pokiaľ to nie je potrebné kvôli regresnému
> testovaniu.
> Prioritne rieš potvrdené problémy P0 a P1. Následne pokračuj problémami P2 a P3.
> Automaticky implementuj bezpečné opravy s nízkym rizikom, vykonávaj testy a priebežne aktualizuj dokumentáciu.
> Pri výrazných dizajnových alebo architektonických zmenách vytvor samostatný návrh alebo interaktívny prototyp a čakaj
> na moje schválenie konkrétnej zmeny. Medzitým pokračuj ostatnými dostupnými úlohami.
> Nevymýšľaj výsledky testov. Každé tvrdenie o úspešnej oprave podlož skutočným overením.
> Pred ukončením pracovnej relácie ulož presný checkpoint a aktualizuj stav celého auditu.
