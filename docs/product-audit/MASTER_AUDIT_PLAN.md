# Plán auditu Basket Harmony

Zadanie: `MASTER_AUDIT_INSTRUCTIONS.md` (záväzné). Priebeh a posledný checkpoint: `AUDIT_PROGRESS.md`.
Zistenia: `issues.json` (zdroj pravdy) → `ISSUE_REGISTER.md` (vygenerovaný, `python3 docs/product-audit/register.py`).

## 1. Výklad zadania pre tento projekt

| Bod zadania | Rozpor / riziko | Ako sa to rieši |
|---|---|---|
| „Komerčný produkt pre platiacich používateľov“ (§1, §21–23) | `CLAUDE.md`: „Aplikácia je pre jednu domácnosť“, v kóde nie je predplatné ani platby. | **Rozhodnuté 28. 11. (O-1):** cieľ je konečný produkt pre tisíce ľudí. Audit hodnotí appku ako pred verejným vydaním (bezpečnosť, limity nákladov, GDPR, škálovanie, sledovanie chýb). Predplatné a obchody s appkami zatiaľ neexistujú → „budúce“. Pracuje sa **len na testovacej verzii**; zlúčenie do `main` a ostrá DB až keď bude majiteľ spokojný. |
| 20 samostatných dokumentov (§30) | `CLAUDE.md`: „nepridávaj rozsiahle dokumenty pre istotu“. Prázdne šablóny by zastarali a nič nedokazujú. | Dokument vznikne, **až keď má oblasť skutočné výsledky**. Dovtedy je oblasť v tabuľke nižšie so stavom „Neotestované“. Na konci auditu budú všetky dokumenty z §30. |
| Subagenti a nezávislé overenie (§1, §32) | Každý subagent stojí kontext a čas. | Subagenti len na oddelené oblasti s jasným výstupom (bezpečnosť+DB, kód frontendu, neskôr nezávislá regresná kontrola). Opravy robí hlavný agent, kontroluje ich iný. |
| Testovanie v Chromiu, WebKite, Firefoxe, na fyzických zariadeniach (§7) | V prostredí je len Chromium (Playwright 1.63); `playwright install` je zakázané. Fyzický iPhone má len majiteľ. | Chromium so simuláciou telefónu (dotyk, mobil). WebKit/Firefox a skutočný iPhone = **Blocked**, kontrolný zoznam pre majiteľa pripravím. |
| Testy oprávnení „skutočnými rolami, nie jedným účtom“ (§16, §19) | Testovací účet je v domácnosti sám. | Izolácia domácností sa overuje v testovacej DB prepnutím roly (`set local role authenticated` + `request.jwt.claims`) v bloku, ktorý sa celý vráti späť. Druhý testovací účet (člen tej istej domácnosti) = **otázka O-3**. |
| `supabase/tests/core_test.sql` (§25) | Obsahuje `delete` (vo vnútri bloku, ktorý sa vráti späť) → podľa `CLAUDE.md` treba súhlas majiteľa. | **Otázka O-2.** Dovtedy len testy bez `delete`. |
| Produkčná DB a nasadenie (§2) | Zákaz bez schválenia. | Do ostrej DB (`kjadeylctafnmgembgev`) žiadne SQL; len čítanie upozornení (advisors). Práca vo vetve `claude/elegant-faraday-o3dy12`, testovacia DB `esftqxrdrlldvpmwirrx`. Bez Pull Requestu (pokyn v `STAV-PROJEKTU.md`). |
| „Lint“ v Definition of Done (§33) | Projekt nemá ESLint. | Zistenie DEVOPS; pridanie lintu je zmena nástrojov → návrh na schválenie. |

## 2. Prostredie a nástroje

| Nástroj | Stav |
|---|---|
| `npm run check` (tsc + Vitest + Vite build) | ✅ funguje |
| Playwright + Chromium (`/opt/pw-browsers`) | ✅ – `testy/preklikanie.cjs`, `testy/audit-ui.cjs`, `testy/pridavanie.cjs`, `testy/nakup.cjs` |
| axe-core 4.10 (`npm i --no-save axe-core`) | ✅ v `testy/audit-ui.cjs` |
| Supabase MCP (testovacia DB: SQL, advisors, edge funkcie) | ✅ |
| Lighthouse, WebKit, Firefox, fyzické zariadenia, React Profiler | ⛔ nie sú v prostredí (Lighthouse sa dá doinštalovať cez npx – ďalšia relácia) |
| Monitoring v prevádzke (field data, chyby používateľov) | ⛔ appka nemá – zistenie DEVOPS |

## 3. Fázy a oblasti

Poradie podľa zadania (Príloha A): bezpečnosť a dáta → hlavné workflow → mobilné UI → regresné testy → výkon → komerčná
pripravenosť → estetika.

| # | Oblasť (dokument) | Čo sa robí | Stav |
|---|---|---|---|
| 1 | Inventár (`PROJECT_INVENTORY.md`) | routy, moduly, RPC, edge funkcie, tabuľky, roly | prebieha |
| 2 | Baseline | build, testy, bundle, preklikanie 11 veľkostí × 37 obrazoviek, axe, rýchlosť | prebieha |
| 3 | Bezpečnosť + DB (`SECURITY_AUDIT.md`, `DATABASE_AUDIT.md`) | RLS, SECURITY DEFINER, izolácia domácností, Storage, edge funkcie, hlavičky, závislosti | prebieha |
| 4 | Kód frontendu (`ARCHITECTURE_REVIEW.md`) | chyby, ošetrenie chýb, texty mimo `t()`, mŕtvy kód, cleanup | prebieha |
| 5 | Responzivita + UI (`RESPONSIVE_AUDIT.md`, `UI_UX_AUDIT.md`) | výsledky preklikania + prehliadka fotiek | prebieha |
| 6 | Prístupnosť (`ACCESSIBILITY_AUDIT.md`) | axe + ručná kontrola klávesnice, fokusu, čítačky | prebieha (automat) |
| 7 | Funkčnosť (`FUNCTIONAL_AUDIT.md`) | workflow cez UI → DB → refresh (pridanie, nákup, bloček, recepty, pozvánka…) | neotestované |
| 8 | Stavy a odolnosť | offline, pomalá sieť, 401/403/500, vypršaná relácia (podvrhnutie odpovedí `page.route`) | neotestované |
| 9 | Výkon (`PERFORMANCE_AUDIT.md`) | bundle, LCP/CLS v labe, počet volaní, SQL plány | baseline prebieha |
| 10 | Súkromie (`PRIVACY_AUDIT.md`) | spracúvané údaje, AI (Gemini), vymazanie účtu, export, otázky pre právnika | neotestované |
| 11 | Komerčná a distribučná pripravenosť | podľa odpovede O-1 | čaká na O-1 |
| 12 | Návrhy (`PROPOSED_CHANGES.md`) | väčšie zmeny na schválenie, prípadne prototyp | – |
| 13 | Release report (`RELEASE_READINESS_REPORT.md`) | GO / CONDITIONAL GO / NO-GO s dôkazmi | na konci |

## 4. Pravidlá práce (zhrnutie)

- Každé zistenie má ID `<KATEGÓRIA>-NNN`, závažnosť P0–P4 a stav; „Fixed“ ≠ „Verified“ (overenie = test alebo prehliadač).
- Bezpečné opravy (§28) hneď, s testom; ostatné → `PROPOSED_CHANGES.md` a čakajú na schválenie.
- Po každej fáze `AUDIT_PROGRESS.md`; po väčšej práci aj `docs/STAV-PROJEKTU.md` (pokyn v `CLAUDE.md`).
- Výsledky testov (fotky, report.json) sú mimo gitu (`testy/vysledky/`), do dokumentov idú čísla a závery.
