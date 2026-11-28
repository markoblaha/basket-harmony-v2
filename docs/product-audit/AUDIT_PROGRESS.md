# Priebeh auditu a checkpoint

## Checkpoint – 28. 11. 2026, relácia 1 (koniec)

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
