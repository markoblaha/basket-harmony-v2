# Zmeny z auditu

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
