# Súkromie a GDPR – technická kontrola (28. 11. 2026, prvá verzia)

Technický audit, **nie právne potvrdenie súladu s GDPR**. Zdroj: kód (`src/`, `supabase/`), zásady v appke (`src/i18n/sk/legal.ts`),
bezpečnostná kontrola (`SECURITY_AUDIT.md`). Cieľ majiteľa: produkt pre tisíce ľudí → tieto body sú podmienkou verejného vydania.

## Čo appka spracúva (podľa kódu)

| Údaje | Kde | Kto ich vidí | Poznámka |
|---|---|---|---|
| E-mail, meno (pri Google aj meno z účtu Google) | Supabase Auth, `profiles` | používateľ, členovia jeho domácností (meno) | |
| Zoznamy, položky, nákupy, žiadosti, recepty, plán, rozpočty | Supabase (Frankfurt) | členovia domácnosti; súkromný zoznam len autor | PRIVACY-002: možný únik položiek súkromného zoznamu cez `list_price_hints` (hypotéza) |
| Fotky bločkov a prečítané položky, ceny, obchod, dátum | Storage (súkromný bucket) + DB | členovia domácnosti | PRIVACY-003: po odchode posledného člena fotky ostanú (zmazanie účtu ich maže) |
| Bankový výpis | len prechodne – edge funkcia ho pošle Gemini, neukladá ho | – | do DB idú len potvrdené platby |
| Hlas (nahrávka vety, živý prepis) | Gemini (Google) | – | appka nahrávku neukladá, ukladá výsledok |
| Spotreba AI (`ai_usage`) | DB | služba | na limity a náklady |
| Upozornenia do telefónu | `push_subscriptions` | služba | |
| Chyby appky (od 28. 11.) | `client_errors`: druh, text chyby, stopa, obrazovka bez id, verzia, prehliadač, id používateľa | len majiteľ (Supabase) | bez obsahu zoznamov; najviac 30/h na používateľa; čistenie po 30 dňoch čaká na súhlas – doplniť do zásad súkromia |
| Nastavenia v zariadení | localStorage `bh.*` (19 kľúčov: vzhľad, jazyk, nápovedy, „mám doma“, poloha posúvania…), IndexedDB (kniha receptov) | len zariadenie | žiadne sledovacie údaje |

**Analytika a sledovanie:** v kóde nie je žiadna analytika, reklamné ani sledovacie skripty (hľadané gtag, GA, Plausible, PostHog,
Mixpanel, Segment, Hotjar, Clarity – 0 výskytov). Cookies tretích strán appka nepoužíva → lišta so súhlasom s cookies dnes nie je potrebná
(platí, kým sa nepridá analytika alebo Sentry – pozri návrh N-3).

## Práva používateľa (čo appka vie)

| Právo | Stav |
|---|---|
| Informácie (čl. 13) | Zásady `/privacy` existujú, zrozumiteľné; **chýba prevádzkovateľ a kontakt** (PRIVACY-001, blokuje vydanie) |
| Vymazanie (čl. 17) | ✅ Viac → Zmazať účet: edge funkcia `delete-account` – odchod z domácností, posledný člen zruší domácnosť aj s fotkami bločkov, zmaže súkromné zoznamy a profil. Overené len kódom (test by zmazal účet). |
| Prístup a prenosnosť (čl. 15, 20) | ⚠️ Viac → Export: len výdavky (CSV za obdobie). Úplný export (zoznamy, recepty, bločky) nie je – žiadosť cez kontakt prevádzkovateľa, ktorý zatiaľ nie je uvedený |
| Oprava (čl. 16) | ✅ meno vo Viac; ostatné cez kontakt |
| Námietka / obmedzenie | cez kontakt prevádzkovateľa |

## Sprostredkovatelia a prenos mimo EÚ

Supabase (DB, úložisko – Frankfurt), Google (Gemini API – bločky, výpisy, hlas, recepty; prihlásenie Googlom), Cloudflare (doručenie
appky). Gemini: v kóde je poznámka „overiť platený plán Gemini API“ – pri bezplatnom pláne môže Google použiť obsah na zlepšovanie
služieb; pre fotky bločkov, výpisy a hlas je to podstatné (PRIVACY-001).

## Otázky pre právnika (pred verejným vydaním)

1. Kto je prevádzkovateľ (fyzická osoba / firma), kontakt, prípadne zodpovedná osoba – doplniť do `legal.operator`.
2. Právny základ jednotlivých spracúvaní (zmluva vs. oprávnený záujem) – najmä bločky a bankové výpisy (finančné údaje) a hlas.
3. Gemini API: platený plán a zmluva o spracúvaní (DPA); je potrebné posúdenie vplyvu (DPIA) pre bankové výpisy?
4. Prenos do USA (Google, Cloudflare) – mechanizmus (EU–US Data Privacy Framework / štandardné zmluvné doložky).
5. Doba uchovávania: zásady uvádzajú „kým existuje účet/domácnosť“ a zálohy 30 dní – overiť v nastavení Supabase (záložný plán).
6. Údaje ostatných členov domácnosti: kto je zodpovedný, keď člen nahrá bloček alebo pozve iného človeka.
7. Licencie receptov a fotiek z cudzích webov (majiteľ rieši sám – mimo technického auditu).
8. Ak sa pridá predplatné: obchodné podmienky, odstúpenie od zmluvy, fakturácia.

## Technické odporúčania

- PRIVACY-001 doplniť prevádzkovateľa (bez neho appku nezverejňovať).
- Úplný export údajov domácnosti (JSON/CSV) – návrh do ďalších fáz.
- PRIVACY-002 a PRIVACY-003 opraviť pred vydaním (overiť s 2. testovacím účtom – návrh N-7).
- Pri pridaní hlásenia chýb (N-3) neposielať osobné údaje (len kód chyby, obrazovka, verzia) a doplniť do zásad.
