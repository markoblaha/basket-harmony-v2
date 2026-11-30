# Zmeny z auditu

## 30. 11. 2026

| Zistenie | Zmena | Súbory | Overenie |
|---|---|---|---|
| PERFORMANCE-010 | Rýchly štart (prihlásenie z pamäte, úvodná animácia značky, obal stránky z pamäte po 0,5 s), plynulosť (bez rozmazania pod kartami, animácie na grafickom čipe, záložky okamžite), bez nepoužívaných písiem | `AuthProvider.tsx`, `index.html`, `sw.js`, `palettes.css`, `live.css`, `recipes.css`, `navMotion.tsx`, `styles.css`, `main.tsx` | štart s prepadnutým prihlásením a pomalou sieťou 3 s → 0,16 s; prvé vykreslenie 0,74 → 0,18 s (CPU 4×) ✅ |
| UI-017 | Jednotné nadpisy; „potrebné …“ vo farbe témy v štítku | `palettes.css`, `ListParts.tsx` | 10 vzhľadov, kontrast ✅ |
| UI-016 | 5 farebných tém (Jantár, Oceán, Smaragd, Indigo, Grafit) namiesto Teplej kuchyne, Skla a Bistra; odstránené Bistro, náhľad /dizajn a experiment „pro“ | `src/styles/palettes.css`, `public/bg/*.webp` (`tools/pozadia.py`), `theme/ThemeProvider.tsx`, `theme/statusBar.ts`, `index.html`, `more/AppearancePicker.tsx`, i18n, `testy/*.cjs` | 10 vzhľadov × 36 obrazoviek × 320/390 px 0 nálezov rozloženia, kontrast (axe) 0, `npm run check` ✅ |

## 29. 11. 2026

| Zistenie | Zmena | Súbory | Overenie |
|---|---|---|---|
| UI-003 – UI-007 | Prepínače, tlačidlá s dlhým textom, 320 px, položky z receptu (oranžovo len potreba, cena za kg/l/ks), Domov 3 zoznamy | podrobne v `issues.json` | nasadené, overené v testovacej appke ✅ |
| UI-008 | Názvy bez „…“ – zalomia sa; karta plánu širšia; zdvojený názov (zoznam = recept) sa neopakuje | `prototyp/css/{polish,finish}.css` → `src/mockup/mockup.css`, `src/mockup/adapt.css`, `src/design.css` (`.wrap-text`), `src/features/recipes/kniha.css`, `src/styles/{voice,analytics-v2}.css`, 9 komponentov | skrátené texty 42 → 6 zámerných; audit rozhrania 3 × 36 obrazoviek a 8 panelov 0 nálezov ✅ |
| UI-009 | Domov prepracovaný: jedno Nakupovať (najbližší nákup), košík namiesto písmen, recept s fotkou bez opakovania názvu nákupu, Variť až v deň varenia, fotoaparát pri bločku | `src/features/home/HomePage.tsx`, `prototyp/css/polish.css` → `src/mockup/mockup.css` | 4 vzhľady × 3 veľkosti 0 nálezov, axe 0, funkčne 8/8, tok nákupu 8/8 ✅ |
| A11Y-005 | Odznak dolnej lišty len vizuálny, počet pre čítačku v skrytom texte | `src/components/AppShell.tsx`, `src/design.css` (`.sr-only`) | axe 0 ✅ |
| UI-009 | Nákup na 2+ recepty: „Nákup na recepty“ a recepty pod sebou (Domov aj Nákupy) | `src/features/lists/recipeTrip.ts` (+ test), `HomePage.tsx`, `ShoppingHub.tsx`, `polish.css`, i18n `shop.recipesTrip` | unit test, 2 vzhľady × 320/393 px 0 nálezov, axe 0 ✅ |
| UI-010 – UI-012, CONTENT-005, A11Y-006 | Kontrola typografie a dizajnu všetkých obrazoviek: fotky v hľadaní, karta Nákupov, názov receptu v zozname, dátumy bez rozdelenia, čiarka v číslach, texty bez rodu, minimum 11 px, kontrast ilustrácie | `recipes/common.tsx`, `lists/ShoppingHub.tsx`, `i18n/core.ts`, `analytics/MoneyPage.tsx`, `i18n/sk/analytics.ts`, `polish.css`, `kniha.css`, `design.css` | 2 vzhľady × 320/393 px × 36 obrazoviek 0 nálezov rozloženia, 8 panelov 0, pred/po fotky ✅ |
| CONTENT, UI (postup, prepínače) | Strúčiky cesnaku = 1 hlavička, „potrebné“ pri každej surovine; jednotné zvýraznenie surovín a množstiev v postupe a varení, náhľad bez zvýraznenia; prepínače vo farbe témy | `recipes/logic.ts` (+ testy), `recipes/kniha.css`, `polish.css` | 4 vzhľady pred/po, axe, `npm run check` ✅ |
| UI-015 | Téma Bistro (Ľan / Noc) vo Viac → Vzhľad; náhľad /dizajn | `src/styles/bistro.css`, `ThemeProvider.tsx`, `AppearancePicker.tsx`, `src/features/dizajn/*`, i18n | 2 × 36 obrazoviek × 2 veľkosti 0 nálezov rozloženia, kontrast 0 ✅ |

## 28. 11. 2026

| Zistenie | Zmena | Súbory | Overenie |
|---|---|---|---|
| UX-001 | Varenie neznámeho receptu: „Recept sa nenašiel“ + Späť | `src/features/recipes/CookPage.tsx` | Playwright lokálne (staging build) ✅ |
| UX-002 | Odmietnutá relácia: tlačidlo „Prihlásiť sa“ (odhlásenie v zariadení) namiesto nekonečného „Skúsiť znova“ | `src/lib/errors.ts` (`isAuthError` + test), `src/components/ui.tsx`, `src/features/household/HouseholdProvider.tsx`, `src/features/auth/api.ts` | unit test + Playwright (401 → /auth) ✅ |
| UX-003 | Výdavky: „–“ namiesto „0 €“, kým súčet nie je načítaný | `src/features/analytics/MoneyPage.tsx` | Playwright so spomalenou sieťou ✅ |
| DEVOPS-004 | `npm run dev` používa testovaciu DB | `.env.development` | porovnanie s `.env.staging` ✅ |
| SECURITY-005 | Bezpečnostné hlavičky (bez úplnej CSP) | `public/_headers` | čaká na nasadenie vetvy |
| DEVOPS-005, SECURITY-003 | Obnovené 3 migrácie z testovacej DB; read-statement s poistkou AI; `cached` v gemini.ts; text `error.AI_MONTH_LIMIT`; import výpisu ukáže presnú chybu limitu | `supabase/migrations/20261115*`, `supabase/functions/read-statement`, `supabase/functions/_shared/{guard,gemini}.ts`, `src/i18n/*/errors.ts`, `src/features/receipts/api.ts` | MD5 migrácií = testovacia DB ✅, esbuild syntax ✅, i18n test ✅ |
| DEVOPS-003 | Preklikanie: platné id receptu; fotky toku nákupu mimo gitu; zdieľané funkcie | `testy/preklikanie.cjs`, `testy/nakup.cjs` | E2E nákup ✅ |
| – | Nový nástroj: audit rozhrania v 11 veľkostiach + axe + rýchlosť | `testy/audit-ui.cjs` | 396 kontrol prebehlo ✅ |
| DEVOPS-005 | Zlúčená vetva `claude/focused-dijkstra-j60n2h` (13.–15. 11.), obnovené kópie migrácií nahradené originálmi vetvy | 49 súborov (hlas, AI, Viac, migrácie 20261114000043 / 20261115000044 / 45) | hlas 13/13, nákup 8/8, pridávanie 13/13, preklikanie 0 nálezov ✅ |
| A11Y-001 | Karty Domova a Nákupov: tlačidlo `.hit` cez celú plochu, žiadne tlačidlo v tlačidle | `src/features/home/HomePage.tsx`, `src/features/lists/ShoppingHub.tsx`, `src/mockup/adapt.css` | ťuk/Enter/dlhé podržanie + axe na náhľade ✅ |
| A11Y-002 | Tmavé Sklo: kontrast odznaku a počtov | `prototyp/css/polish.css` → `src/mockup/mockup.css` | axe na náhľade ✅ |
| A11Y-003 | Galéria fotiek: fokus klávesnicou | `src/features/recipes/Photos.tsx`, `src/mockup/adapt.css` | axe na náhľade ✅ |
| UI-001 | Domov 320 px: nadpis sekcie sa zalomí, odkaz ostane v riadku | `prototyp/css/polish.css` → `src/mockup/mockup.css` | 320×568 na náhľade ✅ |
| PERFORMANCE-005 | Mesačný súhrn Výdavkov rezervuje miesto počas načítania | `src/features/analytics/MoneyPage.tsx`, `src/styles/analytics-v2.css` | CLS 0,63–0,69 → 0,12–0,20 (čiastočne) |
| DEVOPS-007 | Preklikanie porovnáva len viditeľnú časť textu | `testy/preklikanie.cjs` | 4 × 36 obrazoviek 0 falošných nálezov ✅ |
