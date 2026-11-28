# Inventár appky (28. 11. 2026)

Zdroj: `src/App.tsx`, `src/features/*`, `supabase/`, testovacia DB. Stĺpec **Test** = kde je obrazovka automaticky pokrytá:
P = `testy/preklikanie.cjs` + `testy/audit-ui.cjs` (11 veľkostí, axe, rýchlosť), E = tokové testy (`nakup`, `pridavanie`, `hlas`),
L = Lighthouse, – = zatiaľ nič. „Funguje“ tvrdíme len pri obrazovkách s testom.

## Technológie

React 19 + TypeScript 5.9, react-router 7, TanStack Query 5 (cache v zariadení: `lib/offlineCache.ts`, kniha receptov v IndexedDB
`lib/bigCache.ts`), Vite 7, Tailwind 4 + štýly mockupu (`src/mockup/mockup.css` generuje `prototyp/do-appky.py`), Supabase (Postgres,
Auth, Storage, Realtime, Edge Functions v Deno), Cloudflare Workers (statické súbory, `public/_headers`), Gemini API (AI), Web Push.
Bez ESLintu a bez CI (DEVOPS-001). Testy: Vitest 471, Playwright skripty v `testy/`.

## Obrazovky (routy)

| Adresa | Obrazovka | Prístup | Test |
|---|---|---|---|
| `/auth` | prihlásenie, registrácia (e-mail, Google), zabudnuté heslo | len neprihlásený | L, E (prihlásenie) |
| `/reset-password` | nové heslo z odkazu | verejná | – |
| `/privacy`, `/terms` | zásady súkromia, podmienky | verejná | – |
| `/join/:token` | prijatie pozvánky | prihlásený | – (treba 2. účet, O-3) |
| `/onboarding` | prvá domácnosť | prihlásený bez domácnosti | – |
| `/` | Domov (treba vybaviť, nákupy, naplánované recepty, rýchlo); `?uvitanie=1` uvítanie | prihlásený + domácnosť | P |
| `/lists` | Nákupy (karty zoznamov, živý nákup) | 〃 | P, E |
| `/lists/:listId` | zoznam, pridávanie, nákup v obchode, sledovanie, menu ⋯ | 〃 | P, E |
| `/history`, `/history/:id` | história nákupov, detail, Nakúpiť znova | 〃 | P, E |
| `/scan` | bloček (odfotiť / galéria → čítanie AI → párovanie) | 〃 | P (bez nahratia) |
| `/recipes` (`?t=mine`, `?t=plan`) | Kniha receptov, Moje, Plán týždňa | 〃 | P |
| `/recipes/search`, `/recipes/c/:kind/:id` | hľadanie, kategória / kolekcia | 〃 | P |
| `/recipes/taste` | Ochutnávač | 〃 | P |
| `/recipes/r/:id`, `/recipes/r/:id/cook` | detail receptu, varenie s časovačmi | 〃 | P |
| `/recipes/check`, `/recipes/cart` | starý košík receptov – v appke naň nevedie odkaz | 〃 | – (sirota, pozri nižšie) |
| `/receipts`, `/receipts/:id`, `/receipts/:id/match`, `/receipts/statement` | bločky, detail, priradenie k nákupu, výpis z banky | 〃 | P |
| `/analytics` (`?per=week|year`, `?o=-1`) | Výdavky | 〃 | P |
| `/analytics/category/:id`, `/store/:key`, `/product/:id`, `/kind/:key`, `/sizes`, `/products` | detaily výdavkov | 〃 | P |
| `/more`, `/more/household`, `/more/notifications`, `/more/stores` | Viac, domácnosť a členovia, upozornenia, obchody | 〃 | P |
| `/analytics/categories`, `/analytics/stores`, `/home`, `*` | presmerovania | – | – |

Spoločné vrstvy: hlasový režim (`features/voice/VoiceSession.tsx`, živý prepis Gemini Live + parse-voice), nápovedy a ukážka
(`features/help`, ukážka beží v `/prototyp/` v iframe, nezapisuje), panely (`Sheet`, `ConfirmDialog`), hlášky (`components/toast.tsx`),
pás „Bez signálu“, štítok testovacieho prostredia.

## Dáta a server

- **29 tabuliek** v `public`, všetky s RLS. Hlavné: `households`, `household_members`, `household_invitations`, `profiles`,
  `shopping_lists`, `shopping_list_items`, `shopping_sessions`, `addition_requests`, `receipts`, `receipt_items`, `receipt_pages`,
  `products`, `product_aliases`, `categories`, `category_memory`, `budgets`, `recipes`, `recipe_plans`, `recipe_favorites`,
  `recipe_likes`, `favorite_tiles`, `push_subscriptions`, `ai_usage`, `book_dishes`, `book_recipes`, `book_sources`, `book_runs`.
  Zápisy idú cez SQL funkcie (85 SECURITY DEFINER, 62 pre prihlásených) – podrobne `SECURITY_AUDIT.md`.
- **Storage:** súkromný bucket bločkov (10 MB, povolené typy), cesty podľa domácnosti.
- **Edge funkcie:** `parse-voice`, `voice-live-token`, `recipe-ai`, `read-statement` (všetky s poistkou `ai_allow`),
  `extract-receipt`, `normalize-products` (volá databáza), `push-send`, `delete-account`; v testovacej DB navyše vypnutá `proto-images`.
- **Migrácie:** 56 súborov v `supabase/migrations/` (testovacia DB má niektoré pod inými menami – pozri `STAV-PROJEKTU.md`).
- **Realtime:** zoznamy, položky, nákupy, žiadosti (živá synchronizácia medzi telefónmi).

## Roly

Neprihlásený (len `/auth`, `/privacy`, `/terms`, `/reset-password`) · člen domácnosti (všetko v domácnosti; súkromné zoznamy len autor) ·
vlastník domácnosti (premenovanie, správa členov) · nakupujúci (jeden na zoznam, schvaľuje žiadosti) · služba (edge funkcie,
`service_role`). Administrácia ani predplatné v appke nie sú.

## Známe siroty a nedokončené

- `/recipes/check`, `/recipes/cart` – súbory a routy ostali po starom košíku receptov, odkaz na ne nevedie (STAV, Fáza 6).
- `/analytics/products` – len adresa, bez odkazu (STAV, Fáza 7).
- Nepoužité grafy `CumulativeChart`, `BarChart` (STAV). Úplný zoznam mŕtveho kódu: kontrola kódu frontendu (ďalšia relácia).
