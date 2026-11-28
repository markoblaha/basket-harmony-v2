# Výsledky kontrol – 28. 11. 2026 (baseline)

Prostredie: nasadená testovacia appka (vetva `design/v2-mobile-redesign`, rovnaký kód ako začiatok auditu `caf9a3a`),
testovacia DB, testovací účet. Prehliadač: **len Chromium** (Playwright 1.63) so simuláciou telefónu – WebKit (Safari/iPhone)
a Firefox v prostredí nie sú. Fotky a `report.json` sú mimo gitu (spustenie nižšie ich vytvorí znova).
Tento súbor nahrádza zatiaľ samostatné dokumenty RESPONSIVE / ACCESSIBILITY / PERFORMANCE / FUNCTIONAL (vzniknú, keď
bude oblasť skontrolovaná celá – pozri `MASTER_AUDIT_PLAN.md`).

## Build a testy

| Kontrola | Výsledok |
|---|---|
| `npm run check` pred auditom | ✅ typy OK, Vitest **458 prešlo** / 4 preskočené, build OK (varovanie: časť > 500 kB) |
| `npm run check` po opravách | ✅ **460 prešlo** / 4 preskočené (+2 testy `isAuthError`) |
| Lint | ⛔ projekt nemá ESLint (DEVOPS-001) |
| E2E tok nákupu `testy/nakup.cjs` | ✅ 8/8 krokov (nový zoznam → 3 položky → Nakupovať → košík → Dokončiť → História) |
| E2E pridávanie `testy/pridavanie.cjs` | ✅ 13/13 krokov, bez chýb servera a JS |
| `npm audit --omit=dev` | ✅ 0 zraniteľností v produkčných knižniciach (vývojové: DEVOPS-006) |

## Rozloženie vo všetkých veľkostiach (`testy/audit-ui.cjs`)

11 veľkostí (320×568, 360×780, 375×667, 375×812, 390×844, 414×896, 430×932, 768×1024, 1024×768, 1440×900, 1920×1080)
× 36 obrazoviek = **396 kontrol** vo vzhľade Teplá svetlá + 36 v Sklo tmavé. Kontrola: vodorovné pretekanie, text mimo
obrazovky, orezaný text, prekrytie textov, chyby JS/servera, hlášky chýb, ťukacie plochy < 24 px.

- **1 nález:** Domov pri 320 px – nadpis „NAPLÁNOVANÉ RECEPTY“ sa prekrýva s „Plán týždňa“ (UI-001).
- 0 chýb JS, 0 neúspešných volaní servera, 0 ťukacích plôch pod 24 × 24 px vo viditeľnej časti.
- Vizuálna prehliadka fotiek 320 a 390 px: konzistentné, orezané texty len pri 320 px (UI-001).
- Pôvodné preklikanie netestovalo recept a varenie (zastarané id) – opravené (DEVOPS-003).

## Prístupnosť

| Kontrola | Výsledok |
|---|---|
| axe-core 4.10 (WCAG 2.0–2.2 A/AA), 36 obrazoviek, Teplá svetlá 390 + 320 px | `nested-interactive` na Domove, Uvítaní, Nákupoch (A11Y-001); `scrollable-region-focusable` v Ochutnávači (A11Y-003) |
| axe-core, Sklo tmavé 390 px | navyše `color-contrast` na 7 obrazovkách – 2 prvky (A11Y-002) |
| Lighthouse – prihlásenie | prístupnosť **100** |
| Klávesnica (Tab) na Domove, Nákupoch, Receptoch | poradie logické, fokus viditeľný pri každom prvku (pole hľadania cez obal `:focus-within`) |
| Čítačka obrazovky, zväčšené písmo, 200 % zoom | neotestované (ďalšia relácia) |

Automatický úspech nie je dôkaz úplnej zhody s WCAG.

## Výkon (laboratórne merania, nie skutoční používatelia)

| Meranie | Výsledok |
|---|---|
| Lighthouse mobil `/auth` (3×) | výkon 85 / 88 / 85 · FCP 3,0 s · **LCP 3,5 / 3,2 / 3,5 s** (cieľ ≤ 2,5) · TBT 50–110 ms · CLS 0,016 · ~655 KiB (PERFORMANCE-004) |
| Hlavný JS / CSS | 780 kB (257 KiB prenos) / 395 kB (82 KiB prenos); nepoužité na prihlásení ~119 KiB JS, ~69 KiB CSS |
| LCP po prihlásení, 36 obrazoviek (rýchla sieť) | medián 654 ms, najhorší Domov 1 748 ms |
| CLS po prihlásení | **Výdavky 0,518**, minulý mesiac 0,476, kategória receptov 0,263; ostatné ≤ 0,032 (PERFORMANCE-005) |
| Volania Supabase pri otvorení | medián 5; Domov 21; Nákupy 18 (15 = jeden na zoznam, PERFORMANCE-001); domácnosti 2× (PERFORMANCE-002) |
| Prvé prihlásenie | stiahne celú knihu receptov ~4,9 MB údajov (PERFORMANCE-003); ďalšie štarty z kópie v zariadení |

## Stavy appky (podvrhnuté odpovede servera, nič sa nezapisuje)

| Stav | Výsledok |
|---|---|
| Bez signálu, znovunačítanie Nákupov | ✅ appka sa otvorí z uloženej kópie, pás „Bez signálu – zoznam funguje ďalej…“ |
| Chyba servera 500 na Histórii | ⚠️ ukáže uložené údaje bez upozornenia, že sú možno staré (hypotéza P3, sledovať) |
| Odmietnutá relácia 401 | ❌→✅ slepá ulička „Skúsiť znova“ → opravené, „Prihlásiť sa“ otvorí prihlásenie (UX-002) |
| Pomalá sieť (+4 s) na Výdavkoch | ❌→✅ „Minuté 0 €“ → opravené na „–“ (UX-003) |
| Neznámy recept vo varení | ❌→✅ prázdna obrazovka → „Recept sa nenašiel“ so Späť (UX-001) |

## Ako zopakovať

```sh
npm i --no-save axe-core
E2E_EMAIL=… E2E_PASSWORD=… node testy/audit-ui.cjs                       # 11 veľkostí, ~55 min
E2E_EMAIL=… E2E_PASSWORD=… LOOK=sklo-tmava VIEWPORTS=390x844 node testy/audit-ui.cjs
E2E_EMAIL=… E2E_PASSWORD=… node testy/nakup.cjs && node testy/pridavanie.cjs
```
Prihlasovacie údaje sú v trezore testovacej DB (`e2e_test_email`, `e2e_test_password`).
