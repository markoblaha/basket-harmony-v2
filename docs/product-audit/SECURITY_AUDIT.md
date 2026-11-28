# Bezpečnosť a databáza – audit 28. 11. 2026

Rozsah: testovacia DB `esftqxrdrlldvpmwirrx` (SQL len na čítanie, prepnutie roly v blokoch, ktoré sa vrátia späť, bez zápisov),
ostrá DB `kjadeylctafnmgembgev` len cez upozornenia Supabase (advisors) – žiadne SQL. Kód: `supabase/`, `src/`, `.env.*`.
Vykonal nezávislý recenzent (subagent), zistenia prevzaté do `issues.json` pod ID `SECURITY-*`, `DATABASE-*`, `PRIVACY-*`, `DEVOPS-*`.

## Zhrnutie po slovensky

- **Žiadny P0.** Izolácia domácností v testovacej DB drží: člen domácnosti A prečítal z domácnosti B **0 riadkov
  v 25 tabuľkách**, 10 funkcií s id domácnosti B vrátilo FORBIDDEN/NOT_FOUND, neprihlásený (anon) dostane „permission denied“,
  cudzie fotky bločkov v úložisku nevidno a nahrať do cudzieho priečinka nejde.
- **Overené v poriadku:** RLS zapnuté na všetkých 29 tabuľkách; všetkých 85 SECURITY DEFINER funkcií má pevný `search_path`
  a žiadnu nespustí anon; 62 funkcií pre prihlásených kontroluje používateľa aj členstvo; pozvánky uložené len ako odtlačok;
  úložisko bločkov súkromné (10 MB, povolené typy); v repozitári ani v zostavenej appke nie sú tajné kľúče (len verejné `sb_publishable_`).
- **P1 – ostrá DB (čaká na súhlas majiteľa):** SECURITY-001 (vnútorné funkcie párovania spustiteľné každým prihláseným),
  SECURITY-002 (AI v ostrej pravdepodobne bez poistky, registrácia otvorená).
- **P1 – git:** DEVOPS-005 (kód nasadený v testovacej DB chýbal v repozitári) – migrácie a read-statement obnovené 28. 11.
- **P2:** SECURITY-003 (read-statement bez limitu – opravené v repozitári), SECURITY-004 (limity na domácnosť sa dajú násobiť),
  SECURITY-005 (bezpečnostné hlavičky – čiastočne pridané), DEVOPS-004 (`npm run dev` na ostrú DB – opravené).
- **Neotestované:** SQL a edge funkcie v ostrej DB (zákaz), nastavenia Auth (MCP ich nevidí), útoky so zápisom, únik v rámci
  jednej domácnosti (chýba domácnosť s 2 členmi – otázka O-3), volania AI (stoja peniaze), `core_test.sql` (obsahuje `delete` – otázka O-2).

## Podrobná technická správa (anglicky, pôvodný výstup recenzenta)

### Basket Harmony v2: Security and Database Audit

- Date: 2026-11-28
- Reviewer role: SECURITY + DATABASE (read-only)
- Repo: `/home/user/basket-harmony-v2`, branch `claude/elegant-faraday-o3dy12` = `origin/design/v2-mobile-redesign` @ `caf9a3a`. The clone is shallow: 50 commits, oldest 2026-11-25.
- Test DB: `esftqxrdrlldvpmwirrx`. I ran read-only SQL there. Impersonation ran only inside `DO` blocks that end with `RAISE EXCEPTION 'TEST_REPORT …'`, so everything rolled back. Those blocks held no INSERT/UPDATE/DELETE/DDL.
- Prod DB: `kjadeylctafnmgembgev`. I made only `get_advisors` calls (security and performance). I ran no SQL and did not inspect edge functions there.
- No files in the repo were changed. Nothing was deployed, migrated or committed. Secret values were never printed: vault entries are listed by name only and keys by type only.

Status legend: **CONFIRMED** means I reproduced it or saw it directly in the catalog, advisor output or HTTP response. **HYPOTHESIS** means it comes from reading code or docs and was not reproduced (the reason is given).

---

## 0. Summary of findings

| ID | Cat | Sev | Title | Status |
|---|---|---|---|---|
| SEC-01 | SECURITY | **P1** | PROD: internal SECURITY DEFINER `_auto_match_receipt` / `_receipt_list_score` executable by every signed-in user, with no membership check (write IDOR) | CONFIRMED (prod advisor) |
| SEC-02 | SECURITY | **P1** | PROD: AI guard (`ai_allow`) missing, so prod AI edge functions are likely gated only by login and Gemini spend is open to any signed-up account | HYPOTHESIS (strong) |
| DEV-01 | DEVOPS | **P1** | Source drift: the test DB and deployed functions contain AI-budget code (3 migrations, guarded `read-statement`, newer `_shared/guard.ts`/`gemini.ts`) that exists in no git branch | CONFIRMED |
| SEC-03 | SECURITY | P2 | The repo version of `read-statement` has no `ai_allow` guard: unlimited 12 MB Gemini calls per member (it would ship to prod at merge) | CONFIRMED (code) |
| SEC-04 | SECURITY | P2 | AI and storage cost caps are per household, but sign-up is open and `create_household` is unlimited. Caps multiply, and no global cap exists | HYPOTHESIS |
| SEC-05 | SECURITY | P2 | Deployed app sends no security headers: no CSP, frame-ancestors/XFO, nosniff, Referrer-Policy or Permissions-Policy. No `public/_headers` | CONFIRMED |
| DEV-02 | DEVOPS | P2 | `.env.development` points to the PRODUCTION project. `npm run dev`, `vite build` and `vite preview` without `--mode staging` hit the prod DB | CONFIRMED (files) |
| SEC-06 | SECURITY/DATABASE | P3 | Default privileges grant ALL on new tables to anon+authenticated and EXECUTE on new functions to authenticated. This is the root cause of SEC-01 and SEC-07. Broad table grants rely only on RLS | CONFIRMED |
| SEC-07 | SECURITY | P3 | Test DB helper table `public._upload_steps`: anon has ALL privileges including TRUNCATE, and the table is not in any migration | CONFIRMED |
| SEC-08 | SECURITY | P3 | Edge functions return internal error text to clients (`detail`) and store raw errors in `receipts.error_text` | CONFIRMED (code) |
| SEC-09 | SECURITY | P3 | `recipe-ai` link import: the SSRF filter is a hostname regex only. Redirects are followed before the check, and there is no DNS/IP validation | HYPOTHESIS |
| SEC-10 | PRIVACY | P3 | `list_price_hints` uses `is_member` instead of `can_access_list`, so it leaks matched items of another member's PRIVATE list. The list id leaks via `receipts.list_id`/`recipe_plans.list_id` | HYPOTHESIS (code) |
| SEC-14 | SECURITY | P3 | Leaked-password protection disabled (test + prod) while email/password sign-up is offered | CONFIRMED (advisor) |
| PRIV-01 | PRIVACY | P3 | When the last member leaves a household, rows are deleted but receipt photos stay in Storage forever | HYPOTHESIS (code) |
| DB-01 | DATABASE | P3 | Missing CHECK constraints on money and quantity columns (`receipt_items`, `receipts`, `ai_usage`). The AI save path does not validate | CONFIRMED (catalog) |
| DB-02 | PERFORMANCE/DATABASE | P3 | 31 (test) / 25 (prod) unindexed FKs. 11 (test) / 4 (prod) RLS policies re-evaluate `auth.uid()` per row | CONFIRMED (advisor) |
| DEV-03 | DEVOPS | P3 | `npm audit` (dev deps only): 2 critical (vitest/tinypool), 1 high (undici via wrangler/miniflare), 3 moderate. Prod deps: 0 | CONFIRMED |
| SEC-11 | SECURITY | P4 | `add_item` looks up idempotency by global `client_op_id` BEFORE the authorization check, so it returns a foreign item UUID | HYPOTHESIS (code) |
| SEC-12 | SECURITY | P4 | Wildcard CORS `*` on all edge functions | CONFIRMED (code) |
| SEC-13 | SECURITY | P4 | User-scoped Supabase clients in edge functions are built with the service-role key as `apikey`. In `voice-live-token` the vocabulary query runs before the guard has finished | CONFIRMED (code) / impact HYPOTHESIS |
| SEC-15 | SECURITY | P4 | `save_push_subscription` takes over an existing endpoint row for the caller (`on conflict (endpoint) do update set user_id`) | CONFIRMED (code) |
| SEC-16 | PRIVACY/PERF | P4 | Unfiltered Realtime DELETE subscriptions receive delete events (PK only) from all households | HYPOTHESIS (Supabase docs) |
| SEC-17 | SECURITY | P4 | Any member (not only the owner) can create invitations | CONFIRMED (code), product decision |
| DB-03 | DATABASE | P4 | `favorite_tiles` has no unique (user, household, position) constraint, and 1 duplicate exists | CONFIRMED |
| DB-04 | DATABASE | P4 | `recipe_subcategory_ok` has a mutable search_path. `book_runs` has RLS with no policy (intended) | CONFIRMED (advisor) |
| DB-05 | DATABASE | P4 | A removed member's private lists stay orphaned (invisible to everyone). Prod/test schema name drift and an unused prod index | CONFIRMED (catalog/advisor) |

There is **no P0.** Cross-tenant isolation on the test DB held for all 25 tables, 3 storage cases and 10 RPCs (section 2).

---

## 1. Findings in detail

### SEC-01: PROD exposes internal receipt-matching SECURITY DEFINER functions to `authenticated` (P1, SECURITY, CONFIRMED)

- **Evidence:** the prod security advisor (`authenticated_security_definer_function_executable`, 42 findings) lists:
  - `public._auto_match_receipt(p_receipt_id uuid)`, reachable at `/rest/v1/rpc/_auto_match_receipt`
  - `public._receipt_list_score(p_receipt_id uuid, p_list_id uuid)`
  - `public.receipts_auto_match()` and `public.receipts_sync_store_key()`. These two are trigger functions; calling them as RPC errors out, so they are not exploitable.

  On the test DB the same functions have `auth_x=false` (see the `pg_proc` query in section 3).
- **Code:** `supabase/migrations/20261013000023_shopping_trips.sql:219-315`.
  - `_receipt_list_score` reads any receipt and list. `_auto_match_receipt` selects the receipt by id **without `_require_uid`/`is_member`**, then `update public.receipts set list_id…` and `update public.shopping_lists set receipt_id…, receipt_state='ATTACHED'`.
  - The migration ran `revoke … from public, anon`, but never revoked from `authenticated`. Default privileges had already granted `authenticated` EXECUTE (SEC-06).
- **Reproduction (do not run on prod):** with any signed-in JWT, `POST /rest/v1/rpc/_auto_match_receipt {"p_receipt_id":"<victim receipt uuid>"}`. It attaches the victim's receipt to one of the victim's completed lists and returns that list's UUID. `_receipt_list_score` returns a similarity score for any (receipt, list) pair.
- **Impact:** an unauthorized cross-tenant write (integrity) plus an oracle. Exploiting it requires knowing a victim receipt UUID (v4, not guessable), which lowers the practical risk. It is still a missing authorization check on a write path in production.
- **Root cause:** fix migration `20261102000030_ai_guard.sql:45-48` (the `revoke … from public, anon, authenticated`) has not been applied to prod. The root-cause class is SEC-06.
- **Fix:** apply the `ai_guard` migration to prod at merge, or as an immediate hot-fix (revoke only):
  `revoke execute on function public._auto_match_receipt(uuid), public._receipt_list_score(uuid,uuid), public.receipts_auto_match(), public.receipts_sync_store_key() from public, anon, authenticated;`
- **Fix risk:** low. Only triggers and other SECURITY DEFINER functions call these, and they run as owner. Remediation: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable

### SEC-02: PROD AI edge functions probably gated only by login (P1, SECURITY, HYPOTHESIS strong)

- **Evidence:**
  - (a) The prod advisor list enumerates every SECURITY DEFINER function callable by `authenticated`. **`ai_allow` is absent**, so the DB guard does not exist in prod.
  - (b) The header of `supabase/migrations/20261102000030_ai_guard.sql:4-6` says: "AI funkcie (parse-voice, recipe-ai) doteraz overili len prihlásenie. Ktokoľvek s účtom ich mohol volať bez obmedzenia na náš účet Gemini." (In English: until now the AI functions only checked that the user was logged in, so anyone with an account could call them without limit on our Gemini account.)
  - (c) `docs/STAV-PROJEKTU.md:47` lists `ai_guard` as not yet deployed to prod.
  - (d) The UI offers open email/password sign-up (`src/features/auth/AuthPage.tsx:82` `supabase.auth.signUp`) and Google OAuth.
- **Not verified:** which edge-function versions are deployed in prod. The prod project's edge-function inspection was out of scope by instruction.
- **Impact:** anyone who creates an account can drive Gemini spend on the owner's key without any membership or limit.
- **Fix:** before or at merge, deploy `ai_guard` and the follow-up limit migrations plus the guarded functions to prod. As an interim measure, consider disabling new sign-ups in prod (Supabase → Authentication → Sign In / Providers → "Allow new users to sign up" off), since the app serves one household.
- **Verify:** `list_edge_functions` on prod (read-only metadata), then `get_edge_function parse-voice` and confirm it calls `guardAi`.

### DEV-01: Code and DB objects deployed to the test environment exist in no git branch (P1, DEVOPS, CONFIRMED)

**Evidence:**
- `list_migrations` (test) contains `20261115101327 ai_household_budget`, `20261115122459 ai_daily_refill` and `20261115173440 ai_cost_guards`. No file for them exists under `supabase/migrations/` (53 files; `grep -rn "_ai_month_share\|_ai_voice_month\|read-statement" supabase/migrations` returns 0 hits).
- The test DB has `_ai_month_share()`, `_ai_voice_month_cap()=1.2`, `_ai_voice_month_cost()` and `_ai_month_cap()=2.0`. The repo's `_ai_month_cap` returns 5.0 (`20261103000035_account_deletion_ai_limits.sql:28`). The test `ai_allow` has `read-statement` and `voice-live` branches and raises `AI_MONTH_LIMIT`.
- `get_edge_function read-statement` (test, v4, deployed 2026-11-15 18:27 UTC) calls `guardAi(req, body.household_id, "read-statement")`. Its bundled `_shared/guard.ts` handles `AI_MONTH_LIMIT`, and its `_shared/gemini.ts` has `Usage.cached`.
- Repo HEAD, `origin/design/v2-mobile-redesign` and `origin/claude/elegant-faraday-o3dy12` all have `read-statement/index.ts` **without** `guardAi` (`grep -c guardAi` = 0) and `guard.ts` without `read-statement` / `AI_MONTH_LIMIT`.
- The frontend has no `error.AI_MONTH_LIMIT` key (`grep -rn AI_MONTH_LIMIT src` = 0 hits), so it falls back to `error.generic`.
- `git log --all -S "AI_MONTH_LIMIT"` finds nothing (within the shallow history).
- Also present in test but not in migrations: table `public._upload_steps` (SEC-07) and migration name `recipes_grants`.

**Impact:**
- The merge plan (`STAV-PROJEKTU.md:59`, "deploy all functions from the repo to prod") would ship an **unguarded `read-statement`** and none of the monthly AI-budget logic.
- Any redeploy to test from the repo silently regresses the guard.
- The repo is not the source of truth.

**Fix:**
- Recover the code with `get_edge_function` for each deployed function and diff it against the repo.
- Recreate the 3 migrations as files. The definitions can be dumped read-only with `pg_get_functiondef` on test.
- Add the i18n key, commit, and only then plan the prod merge.
- Run `list_migrations` on both DBs as a pre-merge checklist step.

**Fix risk:** low. It only adds files to the repo.

### SEC-03: repo `read-statement` lacks the AI guard (P2, SECURITY, CONFIRMED code)

- **Evidence:** `supabase/functions/read-statement/index.ts:121-136` verifies the user and checks membership through RLS (`households` select), then calls Gemini on every request with up to `MAX_BYTES` (12 MB) of PDF or image (lines 141-149). There is no `ai_allow` call and no hourly, daily or monthly limit, although the DB `ai_allow` already defines `read-statement` limits of 10/h and 30/day (test).
- **Impact:** a member, or anyone who signs up and creates a household (SEC-04), can loop expensive Gemini calls. Already fixed in the deployed test version (DEV-01) but not in git.
- **Fix:** commit the deployed version: `guardAi(req, body.household_id, "read-statement")` plus a guard.ts type that includes `"read-statement"`. Low risk.

### SEC-04: per-household caps multiply because sign-up and household creation are unlimited (P2, SECURITY, HYPOTHESIS)

**Evidence:**
- `ai_allow` and `register_receipt` limits are per `household_id`. In test the monthly cap is `_ai_month_cap()=2.0` USD times `_ai_month_share()`, and `_ai_month_cost` sums only that household.
- `create_household(p_name)` (`20261012000004_household_api.sql:6`) has no limit per user.
- AuthPage offers email sign-up.
- The storage INSERT policy (`20261013000013_receipts_register_storage.sql:46-47`) allows any path in one's own household folder. There is no per-household quota and no link to a registered page; only the bucket limit of 10 MB per file applies.

**Impact:** an attacker scripts N accounts and N households and gets N times the AI budget plus unbounded storage. No global spend cap exists.

**Not reproduced:** reproducing would require creating accounts and households (writes).

**Fix:**
- Choose one:
  - Close sign-ups and make the app invite-only. The simplest option for a one-household app.
  - Keep sign-ups open, but add a global daily and monthly cap in `ai_allow` (sum of `ai_usage.cost_usd` over all households) and limit households per user (for example 2).
- Restrict storage INSERT to paths registered in `receipt_pages` (`exists(select 1 from public.receipt_pages p where p.image_path = name)`).

**Fix risk:** medium. A global cap can block the real household if it is set too low.

### SEC-05: no security headers on the deployed app (P2, SECURITY, CONFIRMED)

**Evidence:**
- `curl -sI https://design-v2-mobile-redesign-basket-harmony-v2.markoblaha.workers.dev/` returns only `content-type`, `cache-control: public, max-age=0, must-revalidate`, `x-robots-tag: noindex`, NEL/report-to, `server: cloudflare`. The same holds for `/sw.js`. Missing:
  - Content-Security-Policy
  - X-Frame-Options / frame-ancestors
  - Strict-Transport-Security. The `.dev` TLD is HSTS-preloaded, so this only matters for a future custom domain.
  - Referrer-Policy
  - Permissions-Policy
  - X-Content-Type-Options
- `public/_headers` does not exist, and the HTML has no CSP meta tag.
- `index.html:21` contains an inline `<script>`.

**Impact:**
- The Supabase session token is stored in `localStorage`, so any future XSS means account takeover, and there is no CSP as a second line of defense.
- The app can be framed (clickjacking on actions such as leaving the household).
- I found no current XSS sink: the two `innerHTML` uses (`ListParts.tsx:450`, `mockup/ui.tsx:21`) only receive static icon and emoji class names.

**Fix:** add `public/_headers` (Cloudflare static-assets format), for example:
```
/*
  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-<hash of inline script>'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://esftqxrdrlldvpmwirrx.supabase.co https://kjadeylctafnmgembgev.supabase.co; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://generativelanguage.googleapis.com wss://generativelanguage.googleapis.com; media-src 'self' blob:; worker-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(self), microphone=(self), geolocation=()
  X-Frame-Options: DENY
```
Check `connect-src` against the real hosts used (Supabase, Gemini Live websocket, fonts are local). Start with `Content-Security-Policy-Report-Only`.

**Fix risk:** medium. A wrong CSP can break voice, Live or storage images, so roll it out in report-only mode first.

### DEV-02: `.env.development` targets the production DB (P2, DEVOPS, CONFIRMED)

- **Evidence:**
  - Parsing `.env.*` (values not printed) gives: `.env.development` with `VITE_SUPABASE_URL` → project ref `kjadeylctafnmgembgev` (prod); `.env.production` → prod; `.env.staging` → test `esftqxrdrlldvpmwirrx`.
  - All three keys are of type `sb_publishable_`. All three files are tracked in git.
  - `package.json` `"dev": "vite"`, and `vite.config.ts` switches to staging only when `WORKERS_CI_BRANCH` is set and is not `main`.
  - The local `dist/assets/index-DeWEbolw.js` contains the prod ref.
- **Impact:** `npm run dev`, or `npm run check` followed by `vite preview`, on any branch reads and writes production data. This contradicts CLAUDE.md ("every branch except main uses the test project") and is easy to trigger by an AI agent or a developer.
- **Fix:** point `.env.development` at the test project (copy the `.env.staging` values). Prod access then needs an explicit `--mode production`. Low risk.

### SEC-06: default privileges auto-grant broad access, and table grants rely only on RLS (P3, SECURITY/DATABASE, CONFIRMED)

**Evidence:** `select … from pg_default_acl` (test):
- `postgres` in schema public, tables: `anon=arwdDxtm, authenticated=arwdDxtm`
- functions: `authenticated=X`
- sequences: `anon=rwU, authenticated=rwU`

Tables created after `20261012000002_security.sql` (which ran `revoke all on all tables … from anon, authenticated` only once) keep full table-level grants for `authenticated`:
- **All privileges including TRUNCATE:** `ai_usage`, `budgets`, `favorite_tiles`, `product_aliases`, `products`, `push_subscriptions`, `receipt_items`, `receipt_pages`, and the view `ai_cost_monthly`.
- **DELETE, REFERENCES, SELECT, TRIGGER, TRUNCATE:** `receipts`.

Most of these tables have only a SELECT policy, so RLS blocks INSERT/UPDATE/DELETE. TRUNCATE is not subject to RLS, but PostgREST does not expose it. Root cause of SEC-01 and SEC-07.

**Fix:** one migration:
```sql
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated, public;
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
revoke insert, update, delete on public.ai_usage, public.products, public.product_aliases, public.receipt_items,
  public.receipt_pages, public.budgets, public.push_subscriptions, public.ai_cost_monthly from authenticated;
-- keep the column-level grants that the frontend really uses (verify in features/*/api.ts first)
```
**Fix risk:** medium. Verify that no direct `.insert/.update` from the frontend depends on a removed grant. The grep of `features/*/api.ts` should confirm that writes go through RPCs.

### SEC-07: helper table `_upload_steps` in test (P3, SECURITY, CONFIRMED)

- **Evidence:**
  - `role_table_grants`: anon and authenticated have `DELETE,INSERT,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE`.
  - RLS is on, with a single policy `upload_e2e FOR INSERT TO authenticated WITH CHECK (auth.uid() = '<e2e test user uuid>')`.
  - About 1,852 rows. No migration creates it.
  - The anon impersonation test returned `_upload_steps=0` rows, so RLS holds.
  - `STAV-PROJEKTU.md:1488` already plans `drop table public._upload_steps;`, pending the owner.
- **Impact:** low (test only, not exploitable through the API), but it is drift and a bad template.
- **Fix:** drop it after the owner approves (DDL that destroys data).

### SEC-08: internal error details returned to clients (P3, SECURITY, CONFIRMED code)

- **Evidence:**
  - `parse-voice/index.ts:219` (`detail: message.slice(0,200)`), `recipe-ai/index.ts:403`, `read-statement/index.ts:182` and `normalize-products/index.ts:284` (`detail: message.slice(0,300)`).
  - `extract-receipt/index.ts:178-180` writes the raw message into `receipts.error_text` (`fail_receipt`, up to 500 characters), which members can read.
  - The messages include upstream Gemini response bodies (`GEMINI_<status>: <first 300 chars of Google response>`, `_shared/gemini.ts`) and PostgREST/Postgres messages (`SAVE_FAILED: …`, `LOAD_FAILED: …`).
- **Impact:** information disclosure (internal model names, quota and billing state, SQL error text). Low within one household.
- **Fix:** log the full message server-side and return only the code. Store only a code in `error_text`. Low risk, but check that the UI does not display `detail`.

### SEC-09: SSRF filter in recipe-ai link import (P3, SECURITY, HYPOTHESIS)

- **Evidence:** `recipe-ai/index.ts:207` regex `PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?|\[?f[cd]|.*\.internal$|.*\.local$)/i`.
  - `checkUrl` only tests the hostname string.
  - `pageText` (line 227) fetches with `redirect: "follow"` and checks the final `res.url` only after the request has already been made (line 233).
  - DNS names that resolve to private IPs (for example `*.nip.io`), IPv4-mapped IPv6 (`[::ffff:7f00:1]`) and 100.64.0.0/10 are not blocked. The response body is passed on to Gemini.
- **Not tested:** testing would need calls to the edge function, which costs AI money and was out of scope.
- **Impact:** blind SSRF from the Supabase edge runtime, limited by platform isolation.
- **Fix:** use `redirect: "manual"` and re-validate each hop. Resolve DNS (`Deno.resolveDns`) and reject private, loopback, link-local and CGNAT ranges, and IPv6 ULA and mapped addresses. Allow only ports 80 and 443. Low to medium risk.

### SEC-10: private-list contents leak to other household members through `list_price_hints` (P3, PRIVACY, HYPOTHESIS code)

- **Evidence:** `list_price_hints` (`20261013000020_analytics.sql:688`, the test-DB body shown in section 3) checks `is_member(lst.household_id)` rather than `can_access_list(p_list_id)`. It then returns `item_id`, the matched `product_id`/`name`, last price and store for every OPEN item of that list.
  - Private list UUIDs are visible to every member: `receipts` (policy `is_member`) has `list_id`, and `recipe_plans` (policy `is_member`) has `list_id`.
  - Every other list-scoped object uses `can_access_list`: items, sessions, requests, `receipt_match_candidates`.
- **Not reproduced:** every test household has exactly one member, and creating a second member would be a write.
- **Fix:** replace the check with `if not found or not public.can_access_list(lst.id) then raise exception 'NOT_FOUND'`. Consider also hiding `receipts.list_id` and `recipe_plans.list_id` of private lists from non-owners. Low risk.

### SEC-14: leaked password protection disabled (P3, SECURITY, CONFIRMED advisor, test + prod)

- **Evidence:** advisor `auth_leaked_password_protection` on both projects. The app offers email/password sign-up.
- **Fix:** Supabase Dashboard → Authentication → Attack Protection (or Passwords) → enable "Prevent use of leaked passwords". https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection
- Also review the minimum password length and the rate limits. I could not read them (not exposed via MCP).

### PRIV-01: receipt photos orphaned when a household is deleted by leaving (P3, PRIVACY, HYPOTHESIS code)

- **Evidence:**
  - `leave_household` (test-DB body) runs `delete from public.households where id = p_household_id` when the last member leaves. Receipts cascade, but `storage.objects` under `receipts/<household_id>/…` are not touched.
  - The UI calls it directly (`src/features/household/api.ts:167`).
  - Only the `delete-account` edge function (`supabase/functions/delete-account/index.ts:23-32`) cleans Storage.
  - `useDeleteReceipt` (`src/features/receipts/api.ts:432-440`) deletes the row first and removes files on a best-effort basis, ignoring errors.
  - After the household is gone, nobody can read the files (the storage policy needs membership), so they are retained indefinitely. Photos may show card digits, time and place.
- **Fix:** route "leave household" through an edge function that cleans storage when the household disappears, or queue paths in a cleanup table that a cron and service-role job processes.

### DB-01: missing CHECK constraints on money and quantity columns (P3, DATABASE, CONFIRMED catalog)

- **Evidence:** `pg_constraint` (section 3).
  - `receipt_items` has only `raw_name` and `unit` length checks. There is no `quantity > 0`, `discount >= 0` or magnitude bound on `line_total`.
  - `receipts.total` and `items_sum` are unchecked, as are `ai_usage.cost_usd` and the token columns.
  - `save_receipt_item` validates (qty in (0, 100000), discount ≥ 0, |total| < 100000), but `save_receipt_extraction` (the AI path) inserts quantity, discount and unit_price straight from model output.
  - Current data is clean: `quantity<=0`: 0, `discount<0`: 0, `receipts.total<0`: 0, `ai_usage.cost<0`: 0. There are 8 negative `line_total` rows, which are legitimate returns or deposits.
- **Fix:**
```sql
alter table public.receipt_items add constraint receipt_items_qty_chk check (quantity > 0 and quantity < 100000) not valid,
  add constraint receipt_items_disc_chk check (discount >= 0 and discount < 100000) not valid,
  add constraint receipt_items_total_chk check (abs(line_total) < 100000) not valid;
alter table public.ai_usage add constraint ai_usage_nonneg check (cost_usd >= 0 and input_tokens >= 0 and output_tokens >= 0) not valid;
```
  Then `validate constraint`. Also clamp the values in `save_receipt_extraction`.
- **Fix risk:** low to medium. An AI receipt with odd values would then fail to save, so clamp the values rather than letting the insert fail.

### DB-02: advisor performance items (P3, PERFORMANCE/DATABASE, CONFIRMED advisor)

- **Unindexed foreign keys** (31 in test, 25 in prod). Examples: `addition_requests.(category_id, decided_by, list_id, requested_by, requested_for, resulting_item_id)`, `ai_usage.receipt_id`, `products.merged_into`, `receipts.(uploaded_by, duplicate_of, category_id)`, `recipe_plans.list_id`, `shopping_lists.(created_by, receipt_id)`, `shopping_list_items.(added_by, purchased_by, category_id)`, `shopping_sessions.shopper_id`, `favorite_tiles.household_id`.
  - These matter mostly for `ON DELETE` of users or receipts (sequential scans) and small joins.
  - Priority indexes: `products(merged_into)` (used by `_product_root`/merge), `shopping_lists(receipt_id)` (updated in `attach_receipt_to_list`), `ai_usage(receipt_id)`, `recipe_plans(list_id)`, `addition_requests(list_id)`.
  - Remediation: https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys
- **auth_rls_initplan** (11 in test, 4 in prod): `favorite_tiles_*` (4), `recipes_insert`, `recipe_favorites_*` (3), `recipe_likes_insert/delete`, `_upload_steps.upload_e2e`. Fix: replace `auth.uid()` with `(select auth.uid())`. Remediation: https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan
- **Prod `unused_index`:** `receipt_items_household_name_idx`. Keep it: test uses `name_key` lookups, and prod lacks the newer features.
- **Fix risk:** low (additive).

### DEV-03: npm audit (P3, DEVOPS, CONFIRMED)

- `npm audit --omit=dev --json` reports 0 vulnerabilities across 22 prod deps (supabase-js, react, react-router, react-query, lucide, fontsource).
- Full audit (dev only, nothing shipped to users): critical `vitest` / `@vitest/mocker` / `tinypool` (prototype pollution leading to RCE, path traversal, mock injection), high `undici` (through `wrangler`/`miniflare`), 3 moderate.
- **Risk:** only a developer machine that runs the vitest server or UI on a reachable interface.
- **Fix:** `npm i -D vitest@latest wrangler@latest` (major bump: re-run `npm run check`).

### SEC-11: `add_item` idempotency lookup before authorization (P4, SECURITY, HYPOTHESIS code)

- **Evidence:** the test-DB body of `add_item` first runs `select id … from public.shopping_list_items where client_op_id = p_client_op_id` and `… from public.addition_requests where client_op_id = …`, and returns `{kind,id}` if found. Only after that does it check `can_access_list`. The `client_op_id` unique indexes are global (`shopping_list_items_client_op_id_key`, `addition_requests_client_op_id_key`).
- **Impact:** if a caller supplies another household's `client_op_id`, they get that item or request UUID back. `client_op_id` values are client-generated random UUIDs, so practically unexploitable, but the order is wrong.
- **Not called:** `add_item` is not a read-only function.
- **Fix:** move the idempotency lookup after the access check and add `and list_id = p_list_id`. Low risk.

### SEC-12: wildcard CORS (P4, SECURITY, CONFIRMED code)

- All edge functions set `Access-Control-Allow-Origin: *` (for example `delete-account/index.ts:13`, `parse-voice/index.ts:16`).
- Authentication is a bearer token, not cookies, so this is not CSRF-exploitable. For defense in depth, echo the origin only when it is in an allowlist (`*.markoblaha.workers.dev` app hosts).

### SEC-13: service-role key used as `apikey` for user-scoped clients (P4, SECURITY, CONFIRMED code / impact HYPOTHESIS)

- **Evidence:**
  - These files use `createClient(url, serviceKey, { global: { headers: { Authorization: Bearer <user token> }}})`: `_shared/guard.ts:31-34`, `delete-account/index.ts:51-54`, `read-statement/index.ts:131-134`, `normalize-products/index.ts:181-184` and `voice-live-token/index.ts:30-34`.
  - `extract-receipt/index.ts:229` correctly uses `SUPABASE_ANON_KEY`.
  - In `voice-live-token`, `vocabulary()` runs in parallel with `guardAi`, using an unverified token. Its result is discarded when the guard fails, so nothing leaks today.
- **Risk:** if the gateway ever treats an empty or invalid Authorization as "use apikey", the query would run as service_role.
- **Fix:** use the anon or publishable key for every user-scoped client. Low risk.

### SEC-15: push endpoint takeover (P4, SECURITY, CONFIRMED code)

- **Evidence:** `save_push_subscription` (`20261103000037_push.sql:31`) runs `on conflict (endpoint) do update set user_id = excluded.user_id …`.
  - Anyone who knows another user's push endpoint URL can reassign it to themselves.
  - Endpoints are not readable cross-user (the `push_subscriptions_select` policy is own-only), so the risk is low. The behavior is intended for one device switching accounts.

### SEC-16: Realtime DELETE events are not tenant-filtered (P4, PRIVACY/PERF, HYPOTHESIS docs)

- **Evidence:** `src/features/realtime/useHouseholdRealtime.ts:84-86` subscribes to `DELETE` on `shopping_list_items`, `shopping_lists`, `receipts`, `favorite_tiles` and `recipes` with no filter.
  - Per the Supabase Realtime docs, RLS is not applied to DELETE events and delete filters are not supported.
  - With default replica identity (checked: `relreplident='d'` on all published tables), the payload contains only the PK.
- **Impact:** UUIDs and the timing of other households' deletions are visible, and every client refetches on any household's delete (fan-out).
- **Fix:** acceptable for one household. For more households, filter on the client by known ids, or emit household-scoped broadcast messages from a trigger.

### SEC-17: any member can create invitations (P4, CONFIRMED code, product decision)

- `create_invitation` checks `is_member`, not `is_owner`. `remove_member` is owner-only.
- Decide whether invites should be owner-only.

### DB-03: favorite_tiles position uniqueness (P4, DATABASE, CONFIRMED)

- There is no unique index on `(user_id, household_id, position)`, and the data has 1 duplicate position (`select user_id, household_id, position … having count(*)>1` returned 1 group).
- **Fix:** add a deferrable unique constraint after de-duplicating. The de-duplication is a write, so it needs owner approval.

### DB-04: advisor hygiene (P4, CONFIRMED advisor)

- `function_search_path_mutable`: `public.recipe_subcategory_ok` (used in a CHECK constraint; immutable). Fix: `alter function public.recipe_subcategory_ok(text,text) set search_path = ''`. Remediation: https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable
- `rls_enabled_no_policy`: `public.book_runs`. Intended: service-only, no grants to anon or authenticated (impersonation: `permission denied for table book_runs`). Remediation: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy

### DB-05: orphans and drift (P4, CONFIRMED)

- `remove_member` / `leave_household` leave the departed user's private lists in the household. Nobody can see them, because `can_access_list` requires `created_by = uid`.
- Prod and test constraint names differ (`favorite_tiles_household_fk` in prod vs `favorite_tiles_household_id_fkey` in test), confirming the "prod has migrations under other names" note in STAV. Compare schemas before merge.

---

## 2. Cross-tenant isolation test (task 3): CONFIRMED isolation

**Setup** (read as postgres, ids only):
- Household A: "Testovacia domácnosť (kópia)" `712ed301-…`, member `a80d314b-…` (e2e test user), with 85 lists, 69 receipts and 423 products.
- Household B: "Blahovci" `7d1992ba-…`, member `220b3cd3-…`, with 29 lists, 66 receipts, 416 products, 274 items, 523 receipt_items, 416 aliases, 37 category_memory rows and 11 favorite_tiles.
- Household C: "Test recepty (Claude)" `42a45a50-…`.

**Block 1: member of A reads B.** The `DO` block ran `set_config('request.jwt.claims', {"sub":A,"role":"authenticated"}, true)` and `set local role authenticated`, then ran SELECT counts and RPC calls. It ended with `RAISE EXCEPTION 'TEST_REPORT …'`. Actual output:

```
whoami=authenticated uid=a80d314b-…
OWN lists=85 OWN receipts=69 OWN products=423          <- sanity: impersonation works
B households=0 members=0 invitations=0 profile_b=0 lists=0 list_b_by_id=0 items=0 sessions=0 requests=0
  receipts=0 receipt_items=0 receipt_pages=0 products=0 aliases=0 category_memory=0 budgets=0 favorite_tiles=0
  recipes=0 recipe_plans=0 recipe_likes=0 recipe_favorites=0 ai_usage=0 ai_cost_monthly=0 push_others=0 storage_b=0
analytics_overview(B)=FORBIDDEN | item_catalog(B)=NOT_FOUND | list_price_hints(listB)=NOT_FOUND
  | analytics_product(prodB)=NOT_FOUND | receipt_match_candidates(rcpB)=NOT_FOUND | analytics_products(B)=FORBIDDEN
  | staple_items(B) rows=0 | frequent_items(B) rows=0 | ai_allow(B)=NOT_FOUND | is_member(B)=false can_access_list(listB)=false
```

**Block 2: storage across tenants, a user with no household, and anon:**
```
B sees receipts objects=0 A-folder=0 buckets_visible=0
C sees objects=0  C receipts(all)=0 C products(all)=0 C profiles(all)=1(self) C book_recipes=1417 C categories=31
C book_runs=permission denied   C _upload_steps=0
ANON: households, household_members, profiles, shopping_lists, shopping_list_items, receipts, receipt_items, products,
      ai_usage, push_subscriptions, book_recipes, book_dishes, categories, recipes, ai_cost_monthly = "permission denied";
      _upload_steps=0 (RLS); storage.objects=0; analytics_overview / invitation_preview = "permission denied for function";
```

**Block 3: A sanity check and the storage write predicate** (evaluated, no insert):
```
A sees own objects=3   insert_check_for_B_path=false   insert_check_for_A_path=true
```

**Conclusion:**
- Reads across tenants return 0 rows on every table checked.
- Read RPCs given B's ids raise FORBIDDEN or NOT_FOUND.
- Storage reads are isolated, and the storage INSERT predicate evaluates false for B's folder.
- Anon has no table or function access.
- I did not test write-path cross-tenant attempts (INSERT/UPDATE/DELETE) because of the read-only rule. The RLS and RPC code review in section 3 covers them.

---

## 3. What I checked and found OK (positive evidence)

### RLS coverage (task 1)

**Query:** `select relname, relrowsecurity, (select count(*) from pg_policies …), has_table_privilege('anon'|'authenticated', …) from pg_class where nspname='public'`.

- All 29 public tables have RLS enabled.
- The view `ai_cost_monthly` has `reloptions = {security_invoker=true}`, so `ai_usage` RLS applies.
- There is no `pg_graphql` extension and no other app schema with tables.

**Policies:** every tenant table is keyed on `is_member(household_id)` or `can_access_list(list_id)`. Per-user tables also check `user_id = auth.uid()` (`favorite_tiles`, `recipe_favorites`, `recipe_likes` insert/delete, `push_subscriptions`, `profiles_update`).

**`true` policies** (all read-only public catalogs):
- `categories_select`
- `book_dishes_read`
- `book_recipes_read` (status approved/published)
- `book_sources_read` (via approved recipe)

**Writes:**
- Only SELECT policies exist (writes go through RPCs): `addition_requests`, `ai_usage`, `budgets`, `category_memory`, `household_invitations`, `household_members`, `product_aliases`, `products`, `push_subscriptions`, `receipt_items`, `receipt_pages`, `recipe_plans`, `shopping_sessions`.
- Direct writes are allowed via a policy plus column grants:
  - `households.name` (owner)
  - `profiles.display_name` (self)
  - `receipts` (update `category_id`, `purchased_on`, `store_name`, `total`; delete by member)
  - `recipes`
  - `recipe_favorites` and `recipe_likes`
  - `favorite_tiles`
  - `shopping_lists`, insert/update (private lists restricted to the creator in both USING and WITH CHECK; flipping someone else's list to private is blocked by WITH CHECK)
  - `shopping_list_items` (update `name`, `quantity`, `unit`, `note`, `category_id`, `status`; delete)
- `household_invitations`: column-level SELECT excludes `token_hash` (`has_column_privilege` false). Tokens hold about 244 random bits and are stored as SHA-256.
- `book_runs` has RLS with no policy and no grants (service-only), as intended.

### Storage (task 6)

- Bucket `receipts`: `public=false`, `file_size_limit=10485760`, `allowed_mime_types={image/jpeg,image/png,image/webp,image/heic,application/pdf}`, 3 objects (all in A's folder).
- `storage.objects` policies: SELECT, INSERT and DELETE require `bucket_id='receipts' AND is_member((storage.foldername(name))[1]::uuid)`.
- There is no UPDATE policy, so upsert and overwrite are impossible.
- 0 orphan objects and 0 pages without an object.
- The frontend uses 1-hour signed URLs (`receipts/api.ts:92`).

### SECURITY DEFINER functions (task 2)

`pg_proc` with `prosecdef`, `proconfig` and `has_function_privilege` gives 85 SECURITY DEFINER functions on the test DB.

- Every one has `search_path=""` and owner `postgres`. Anon can execute none of them.
- The internal and worker functions are not executable by `authenticated` either:
  - `_ai_month_cost`, `_auto_match_receipt`, `_dispatch_receipt`, `_merge_product`, `_price_*`, `_push`, `_vault`
  - `apply_product_kinds`, `apply_product_normalization`
  - `check_worker_secret`, `claim_receipt`, `fail_receipt`, `save_receipt_extraction`
  - `worker_secret`, `push_vapid`
  - `dispatch_stuck_receipts`, `expire_stale_sessions`
  - trigger functions
- The 62 functions callable by `authenticated`:
  - All call `_require_uid()` and `is_member` / `can_access_list` / `is_owner` (or are self-scoped by `auth.uid()`).
  - I read the bodies of the multi-id functions and confirmed the same-household checks: `merge_products` (sources must match the target household), `merge_receipts` (all ids in one household), `attach_receipt_to_list`, `move_item`, `plan_recipes`, `remove_recipe_plan` (`delete … where list_id = p.list_id and household_id = p.household_id`), `save_receipt_item` (`item_id` and `receipt_id`), `register_receipt_page`, `remove_receipt_item`, `analytics_price_product` and `analytics_product` (product → household), `accept_request`, `reject_request` and `reply_request` (`requested_for = uid`), `remove_member` (owner, not self), `revoke_invitation`, `set_product_*` and `update_product`.
- Callable by anon or PUBLIC, all harmless pure functions without SECURITY DEFINER: `_comparable`, `_store_key`, `kind_key`, `recipe_subcategory_ok`.
- The `authenticated_security_definer_function_executable` advisor WARN (62 in test) is by design here: the RPC-first architecture. Each function was reviewed as above.

### Vault and cron

- `vault.secrets` names: `delete_test_password`, `e2e_test_email`, `e2e_test_password`, `project_url`, `receipt_worker_secret`, `vapid_private_jwk`, `vapid_public`. Values were not read.
- Access goes only through `_vault()`, which only service_role or owner can execute.
- Cron jobs: `expire_stale_sessions` (every 5 minutes) and `dispatch_stuck_receipts` (every minute).

### Realtime

The publication `supabase_realtime` covers `addition_requests`, `favorite_tiles`, `household_members`, `receipts`, `recipe_likes`, `recipe_plans`, `recipes`, `shopping_list_items`, `shopping_lists` and `shopping_sessions`. All have RLS, and INSERT/UPDATE events respect it (see SEC-16 for DELETE).

### Edge functions (task 5), test deployment

`list_edge_functions` shows:

| Function | verify_jwt | Version | Auth |
|---|---|---|---|
| parse-voice | true | v13 | `guardAi` |
| recipe-ai | true | v8 | `guardAi` |
| voice-live-token | true | v9 | `guardAi`; single-use ephemeral Gemini token, locked setup |
| read-statement | true | v4 | `guardAi` deployed; NOT in repo (DEV-01) |
| delete-account | true | v1 | `getUser` plus `confirm:"DELETE"`; removes storage of deleted households |
| push-send | false | v2 | `x-worker-secret`, checked in DB |
| extract-receipt | false | v3 | worker secret path or user token, then `queue_receipt` with anon key, then RLS |
| normalize-products | false | v4 | worker secret, or user token plus membership via RLS before the service-role `apply_*` |
| proto-images | true | v12 | returns 410 GONE; not in repo, can be deleted |

- Secrets are read only from env: `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `SUPABASE_URL`, model names.
- Input validation:
  - UUID regex on ids
  - size caps: audio < 3 MB base64, images < 6 MB × 6, statements 12 MB, text 30k
  - enum whitelists on AI output (ops, units, categories)
  - the IBAN pattern is stripped from statement descriptions

### Frontend secrets (task 5)

- `git ls-files` shows `.env.development`, `.env.production` and `.env.staging` committed. Each contains only `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` (type `sb_publishable_…`, not a JWT, so no role to decode) and `VITE_VAPID_PUBLIC_KEY` (public by design).
- A grep over the repo excluding `node_modules`/`.git` (`src`, `public`, `dist`, `tools`, `testy`, `prototyp`, `supabase`) found no JWT (`eyJ….….…`), `sb_secret_`, `AIza…` (Gemini/Google), `sk-…`, private-key or GitHub-token patterns. There are no hard-coded emails in `public/` or `src/`.
- `testy/*.cjs` read credentials from env only.
- The service worker never caches cross-origin (Supabase or Google) responses (`public/sw.js:81`).
- `safeNext()` (`AuthPage.tsx:229`) blocks `//` open redirects, and the OAuth `redirectTo` is same-origin.

### Data integrity (task 7)

- **Cross-household consistency:** 0 mismatches for:
  - `items` vs `lists`
  - `receipt_items` vs `receipts`
  - `receipt_pages` vs `receipts`
  - `receipts` vs `lists`
  - `receipt_items` vs `products`
  - `aliases` vs `products`
  - `recipe_plans` vs `lists`
  - `sessions` vs `lists`
  - `lists.receipt_id` back-references
- **Uniqueness:**
  - `household_members` PK `(household_id, user_id)` prevents duplicate membership.
  - Unique `budgets(household_id, coalesce(category_id,'*'))`.
  - Unique `products(household_id, product_key) where merged_into is null`.
  - One active shopping session per list (partial unique).
  - Unique `receipt_pages(household_id, image_checksum)`, `receipts(household_id, image_checksum)` and `receipt_pages(receipt_id, position)` (deferrable).
  - Unique `client_op_id` on items and requests.
  - Unique `push_subscriptions.endpoint`.
- **ON DELETE:**
  - Tenant tables cascade from `households`.
  - User references are `SET NULL` (authorship) or `CASCADE` (membership, favorites, likes, push, sessions).
  - `receipts.list_id` and `recipe_plans.list_id` are `SET NULL`.
  - `book_recipes → book_dishes` is `RESTRICT`.
  - Categories are `NO ACTION` (static catalog).
- `household_members.role` is the enum `member_role`.
- **Quantity checks:** `shopping_list_items.quantity > 0`, `addition_requests.quantity > 0`, `budgets.amount > 0`, `products.size_value > 0`. See DB-01 for the gaps.
- 132 receipts without pages are expected: STAV documents that photos were not copied from prod.

---

## 4. Supabase advisors (task 4)

| Project | Security | Performance |
|---|---|---|
| **Test** `esftqxrdrlldvpmwirrx` | `authenticated_security_definer_function_executable` WARN ×62 (by design, reviewed); `function_search_path_mutable` WARN ×1 (`recipe_subcategory_ok`); `rls_enabled_no_policy` INFO ×1 (`book_runs`); `auth_leaked_password_protection` WARN | `unindexed_foreign_keys` INFO ×31; `auth_rls_initplan` WARN ×11 |
| **Prod** `kjadeylctafnmgembgev` | `authenticated_security_definer_function_executable` WARN ×42, **including `_auto_match_receipt`, `_receipt_list_score`, `receipts_auto_match`, `receipts_sync_store_key` (SEC-01)**; no `ai_allow` in the list (SEC-02); `auth_leaked_password_protection` WARN | `unindexed_foreign_keys` INFO ×25; `auth_rls_initplan` WARN ×4 (`favorite_tiles`); `unused_index` INFO ×1 (`receipt_items_household_name_idx`) |

Remediation links:
- 0029: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
- 0011: https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable
- 0008: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy
- 0001: https://supabase.com/docs/guides/database/database-linter?lint=0001_unindexed_foreign_keys
- 0003: https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan
- 0005: https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index
- Passwords: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection

---

## 5. Not tested, and why

- **Prod:** no SQL and no edge-function inspection, by instruction. SEC-02 therefore stays a hypothesis. Next step: `list_edge_functions` and `get_edge_function` on prod (read-only metadata), if the owner allows.
- **Auth configuration** (sign-ups enabled, email confirmation, password length, rate limits, redirect URL allowlist, JWT expiry): not exposed via the MCP tools. `auth.users` on test shows 1 Google and 2 email users, all confirmed.
- **Write-path attacks** (cross-tenant INSERT/UPDATE/DELETE, uploads into a foreign storage folder, `add_item` with a foreign `client_op_id`, `_auto_match_receipt` on prod): not allowed under read-only rules. I evaluated policy predicates and function bodies instead.
- **Private-list leakage within a household** (SEC-10): no multi-member household exists in the test DB.
- **Edge-function runtime behavior** (SSRF, error detail, rate-limit enforcement): not invoked, because it costs AI money and needs a user token.
- **`supabase/tests/core_test.sql`:** not run. It contains `delete` statements, and the owner must approve them (CLAUDE.md).
- **Deployed-vs-repo diff of every edge function:** I only diffed `read-statement` (and its bundled `_shared/*`) and `proto-images`. `parse-voice` v13, `voice-live-token` v9 and `recipe-ai` v8 were deployed on or after 2026-11-15 and probably bundle the newer `guard.ts` too. Diff them during the DEV-01 fix.
