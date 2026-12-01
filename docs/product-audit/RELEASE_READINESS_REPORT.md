# Pripravenosť na zlúčenie do `main` (kontrola backendu 1. 12. 2026)

> **NASADENÉ 1. 12. 2026 na pokyn majiteľa.** Podmienky: 1. migrácia 042 vynechaná (odporúčanie); 2. Gemini v ten deň
> fungoval (6 bločkov ráno OK) – automatické dobíjanie kreditu ostáva na majiteľovi; 3. nikto nenakupoval (žiadny aktívny
> nákup, posledná zmena položiek 25. 11.); 4. záloha v schéme `zaloha_20261201`; 5. pokyn majiteľa. Postup krokov 1–9
> prebehol bez chyby: skúška nanečisto znova OK (ostrá DB sa od rána nezmenila), edge funkcie overené najprv v testovacej
> (bloček 7/7, hlas 13/13 so skutočnou AI), migrácie → odtlačok 98/99 (jediný rozdiel názov starého FK `favorite_tiles`),
> advisor bez nového nálezu (SECURITY-001 zmizol), trezor VAPID, 8 funkcií so zhodným odtlačkom balíka, kniha receptov
> (1 525 / 1 417 / 1 417, obsah zhodný), druhy produktov, `main` ← testovacia vetva. Pôvodný `main` vo vetve
> `zaloha/main-pred-v2-2026-12-01`. Ostáva fyzický test majiteľa (nižšie) a sledovanie záznamov prvých 24 h.

**Verdikt: PODMIENEČNE ÁNO (CONDITIONAL GO).** Testovacia appka a jej backend fungujú a sú napojené správne.
Do `main` sa dá ísť, keď sa splní 5 podmienok nižšie a nasadenie prebehne presne podľa postupu. Bez neho by ostrá
appka po zlúčení nefungovala – ostrá DB je o 33 migrácií a 4 edge funkcie pozadu.

## Čo som overil (skutočne spustené, nie odhad)

| Oblasť | Výsledok |
|---|---|
| Napojenie frontend ↔ DB | Všetkých 58 funkcií, 20 tabuliek, úložisko `receipts` a 6 edge funkcií, ktoré appka volá, v testovacej DB existuje s rovnakými parametrami (porovnanie vygenerovaných typov s `database.types.ts`). Priame zápisy appky povoľujú oprávnenia na stĺpce. |
| Bezpečnosť testovacej DB | RLS na všetkých tabuľkách, vnútorné funkcie (čítanie bločkov, trezor, plánovač) z appky nevolateľné, všetky `search_path = ''` (okrem neškodnej `recipe_subcategory_ok`). Advisor bez vážneho nálezu. |
| Záznamy (24 h) | Testovacia DB: 50 000 požiadaviek, 0 chýb 4xx/5xx; edge funkcie bez chýb okrem výpadku kreditu Gemini 30. 11. (BACKEND-001). Hlásenia chýb z appky (`client_errors`): len 2 skúšobné. |
| AI – živé volania | parse-voice 0,9 s ✓, recipe-ai (varianty 2,9 s, nový recept 14,7 s) ✓, read-statement (výpis) 5,7 s ✓, voice-live-token 1,6 s ✓, extract-receipt ✓, normalize-products ✓. |
| Bloček od fotky | `testy/blocek.cjs` cez obrazovku nasadenej appky: Lidl 4 položky – obchod, dátum, suma aj položky presne (0,27 c); dlhý bloček 26 položiek 76,54 € presne + všetkých 26 nových produktov zjednotených s druhom. |
| Toky v appke | nákup 8/8, pridávanie 13/13, hlas 13/13 (nasadená testovacia appka). |
| Kód | `npm run check`: typy, 488 testov, zostavenie OK. `deno check` 7/8 funkcií (push-send len typové upozornenie novšieho Dena – za behu funguje). ESLint: 74 známych chýb prístupnosti (nie backend). |
| DB testy | `core_test.sql` prvýkrát celý: **158 kontrol, 0 chýb** (opravené 3 zastarané kontroly). `price_model_test.sql` na testovacej DB: 16/0. |
| Skúška migrácií nanečisto | Lokálny PostgreSQL so schémou zhodnou s ostrou DB (overené odtlačkom) + 33 migrácií z repozitára → **presne rovnaká schéma ako testovacia DB** (99/99 skupín: funkcie, stĺpce, obmedzenia, indexy, RLS, spúšťače, oprávnenia, realtime, plánovač). Žiadna chyba pri prehrávaní. |

## Na čo sa AI používa

| Funkcia | Kde v appke | Model |
|---|---|---|
| extract-receipt | Odfotiť bloček / Z galérie → prečítanie na pozadí (fronta v DB, plánovač dobehne zaseknuté) | Gemini 3.8 Flash, pri chybe 2. čítanie |
| normalize-products | Po každom bločku: čistý názov, značka, balenie, druh produktu (Výdavky, ceny, odhady v zozname) | 3.8 Flash |
| parse-voice | Hlasový nákup a písanie v hlase: veta → položky, oprava množstva, recept, obchod | 3.5 Flash-Lite |
| voice-live-token | Živý prepis reči počas hlasového nákupu | 3.5 transcribe-live |
| recipe-ai | Recept z fotky/odkazu/textu, nový recept podľa zadania, varianty jedla v hlase | 3.8 Flash |
| read-statement | Výdavky → Bločky → ⋯ → výpis z banky | 3.8 Flash |

Bez AI: delete-account (zmazanie účtu), push-send (upozornenia). Limity: hodinové/denné na domácnosť, mesačný rozpočet
s denným dopĺňaním, denný strop celej appky 10 $.

## Nájdené a opravené

- **FUNCTIONAL-002** po bločku sa zjednotilo najviac 20 nových produktov (regresia prestavby) – oprava v normalize-products,
  nasadené v testovacej DB (v5), overené 26/26.
- **DEVOPS-010** core_test.sql – 3 zastarané kontroly; nový `supabase/tests/skuska_migracii.sh` a `odtlacok.sql`.

## Podmienky pred zlúčením

1. **Rozhodnúť migráciu 042 auto_size (DEVOPS-009).** Je rozpracovaná, nikde nenasadená ani netestovaná. Odporúčam ju
   pri zlúčení vynechať.
2. **Kredit Gemini (BACKEND-001).** 30. 11. došiel a v ostrej appke zlyhali 3 bločky. V Google AI Studio → Billing zapnúť
   automatické dobíjanie alebo upozornenie na nízky zostatok.
3. **Tichá chvíľa ~45 min**, keď nikto nenakupuje (zmena DB pod bežiacou starou appkou).
4. **Záloha ostrej DB** – bezplatný Supabase zálohy nemá; pred migráciou kópia tabuliek do schémy `zaloha_<dátum>` v ostrej DB.
5. Pokyn majiteľa „môžeš nasadiť do ostrej“ (zmeny ostrej DB robím len na výslovný pokyn).

## Postup nasadenia (deň D, robí Claude cez Supabase MCP)

1. Zopakovať skúšku nanečisto (`supabase/tests/skuska_migracii.sh`) a odtlačok ostrej DB (`odtlacok.sql`) – musí sedieť so
   stavom z 1. 12. (ak sa ostrá DB medzitým zmenila, najprv zistiť prečo).
2. Záloha tabuliek ostrej DB (podmienka 4).
3. Edge funkcie z repozitára najprv do **testovacej** DB (DEVOPS-011), overiť `testy/blocek.cjs`, `hlas.cjs`, recept.
4. 33 migrácií do **ostrej** DB v poradí názvov súborov `20261021000024_item_unavailable` … `20261128131722_client_errors_retention`
   (bez 042, ak tak majiteľ rozhodne). Po nasadení odtlačok ostrej = testovacej (99/99) a advisor (zmizne SECURITY-001).
5. Trezor ostrej DB: `vapid_public` a `vapid_private_jwk` (rovnaký pár ako v testovacej – `.env.production` má ten istý
   verejný kľúč). `project_url` a `receipt_worker_secret` tam už sú.
6. Edge funkcie do **ostrej**: extract-receipt, normalize-products, push-send (`verify_jwt` vypnuté – overujú tajný kľúč),
   parse-voice, read-statement, recipe-ai, voice-live-token, delete-account (`verify_jwt` zapnuté). Starú `ai-eval` (410) zmazať.
7. Kniha receptov: obsah `book_dishes` / `book_recipes` / `book_sources` (1 417 zverejnených receptov, ~6 MB) z testovacej do
   ostrej – dočasnou edge funkciou na serveri (číta z testovacej, zapisuje do ostrej, potom sa zmaže), aby dáta nešli cez chat.
   Fotky receptov sú súčasťou appky (`public/kniha`), netreba ich kopírovať.
8. Druhy produktov: ostrá DB má 584 výrobkov bez druhu – po nasadení raz spustiť normalize-products pre obe domácnosti
   (dočiahne druhy na pozadí, ~10 volaní AI, < 10 centov).
9. Až potom `main` ← `design/v2-mobile-redesign` (rýchle zlúčenie, `main` je predok testovacej vetvy). Cloudflare postaví
   ostrú appku (1–3 min). Overiť `index-*.js` na ostrej adrese, prihlásenie, Domov, bloček.
10. Prvých 24 h sledovať záznamy ostrej DB a `client_errors`.

**Návrat späť:** frontend – v Cloudflare (Workers → basket-harmony-v2 → Deployments) vrátiť predchádzajúcu verziu jedným
klikom. DB – migrácie len pridávajú (žiadne mazanie dát); starú appku s novou DB som netestoval, preto sa frontend
a DB nasadzujú v jednej chvíli. Dáta sa dajú obnoviť zo zálohy z kroku 2.

## Fyzický test v `main` (majiteľ, iPhone)

Prihlásenie a odhlásenie · Domov · nový zoznam, pridanie písaním, potiahnutie ±1 · nákup → Dokončiť → História · bloček
z fotoaparátu aj z galérie (výsledok do ~1 min, Výdavky) · hlas: 2–3 vety nákupu, „Kam uložiť“ · Recepty: kniha, recept →
Pridať suroviny, Ochutnávač · Výdavky: mesiac, kategória, výrobok · Viac: téma, pozvánka do domácnosti (druhý člen),
upozornenia do telefónu · appka z plochy po zatvorení a otvorení (nová verzia sa načíta sama).

## Neoverené / limity

Skutočný iPhone (Safari, mikrofón, push), dvaja členovia naraz (testovací účet je v domácnosti sám), nastavenia prihlásenia
v Supabase (adresy presmerovania, Google) – nemenia sa, appka používa tie isté cesty ako `main`. Skúška nanečisto beží na
PostgreSQL 16 s náhradami Supabase (Supabase má 17) – overuje SQL, poradie a výslednú schému, nie dáta ostrej DB; dáta
mení len bezpečné doplnenie `receipts.store_key`.
