# Návrhy na schválenie

Väčšie zmeny, ktoré podľa zadania (§28) nerobím bez súhlasu majiteľa. Každý návrh sa dá schváliť samostatne – stačí napísať
číslo (napr. „N-1 áno, N-3 nie“). Poradie = odporúčaná priorita pre appku pre tisíce ľudí.

**Rozhodnutie majiteľa 28. 11.:** N-2, N-3 schválené a vykonané (aj mazanie hlásení chýb po 30 dňoch); N-7 netreba (majiteľ testuje s druhou
osobou sám). N-1: náklady AI rieši majiteľ na konci (cca 5 €/mesiac na domácnosť podľa prepočtu) – poistka 10 $/deň a 3 domácnosti
zatiaľ ostáva v testovacej DB, konečné hodnoty neskôr.

| # | Návrh | Prečo (zistenie) | Prínos | Nevýhoda / riziko | Náročnosť | Pred vydaním? |
|---|---|---|---|---|---|---|
| **N-1** | **Globálny strop nákladov AI + limit domácností na účet** (napr. 2) | SECURITY-004: limity sú na domácnosť; kto si založí viac účtov a domácností, dostane násobný rozpočet AI a neobmedzené úložisko | Náklady na Gemini sa nedajú vyhnať do neznáma; ochrana pred zneužitím | Príliš nízky strop by v špičke zablokoval AI aj poctivým (preto strop + upozornenie, nie tvrdé vypnutie) | M (migrácia + core_test) | **áno** |
| **N-2** | **Automatická kontrola pred nasadením** (GitHub Action `npm ci && npm run check`) **+ ESLint** (react-hooks, jsx-a11y; najprv len hlásenie) | DEVOPS-001: Cloudflare nasadí vetvu aj s padajúcim testom; zadanie vyžaduje lint | Chyba sa zachytí pred nasadením, nie na telefóne | Nový nástroj v projekte; pár minút na každý push (zadarmo v limite GitHubu) | S | áno |
| **N-3** | **Hlásenie chýb z prevádzky** – najlacnejšie vlastná tabuľka `client_errors` + RPC s limitom (bez novej služby), alebo Sentry (bezplatný plán) | DEVOPS-002: pád u používateľa nikto neuvidí; ErrorBoundary (FRONTEND-001) chybu zatiaľ len zobrazí | Vieme o chybách skôr ako používateľ napíše | Pri Sentry nová externá služba (súkromie – doplniť do zásad); pri vlastnej tabuľke treba čistenie starých záznamov | S–M | áno |
| **N-4** | **Úplná CSP** (povolené len vlastné skripty, Supabase, Gemini), najprv režim Report-Only | SECURITY-005: hlavičky sú, chýba obmedzenie skriptov a spojení; token prihlásenia je v localStorage | Druhá línia obrany pri prípadnom XSS | Zlé nastavenie môže vypnúť hlas, fotky alebo prihlásenie Googlom → preto Report-Only a test | S | áno |
| **N-5** | **Rýchlejší prvý štart:** kód receptov (databáza potravín, kniha, výpočty) a ikony načítať až pri otvorení Receptov; štýly rozdeliť podľa obrazoviek | PERFORMANCE-004: LCP 3,5 s na mobile (cieľ 2,5 s); na prihlásení sa sťahuje aj kód receptov | Rýchlejší prvý dojem a štart po aktualizácii | Zásah do štruktúry balíčkov; treba preklikať všetky obrazovky | M | odporúčané |
| **N-6** | **Prvé prihlásenie bez sťahovania celej knihy** (~4,9 MB) – na Domove len naplánované recepty, zoznam knihy bez postupu a surovín | PERFORMANCE-003 | Rýchlejší štart nového používateľa, menej dát pri 3 000 receptoch | Zmena dátového toku knihy receptov | M | odporúčané |
| **N-7** | **Druhý testovací účet** v testovacej DB (člen testovacej domácnosti) + spustenie `core_test.sql` | otázky O-2, O-3; PRIVACY-002 (súkromný zoznam) sa nedá overiť | Test žiadostí, sledovania nákupu, súkromných zoznamov a realtime medzi dvoma ľuďmi | `core_test.sql` obsahuje `delete` (vo vnútri bloku, ktorý sa vráti späť) | S | áno |
| **N-8** | **Kontrolný zoznam pre iPhone** (10–15 minút preklikania na vašom telefóne) | V prostredí je len Chrome; klávesnica, výška obrazovky, zvuk a vibrácie sa dajú overiť len na skutočnom iPhone | Chyby, ktoré automat nenájde | Váš čas | S | áno |
| **N-10** | **Dizajn 2.0 – jeden dospelý vizuálny jazyk** (pokyn majiteľa 29. 11.: „vyzerá ako ďalšia AI appka“): jeden vzhľad (svetlý/tmavý) namiesto 4, neutrálne pozadia bez farebných prechodov, sklo len na navigácii (lišta, horné tlačidlá), obsah v zoskupených zoznamoch namiesto kariet v kartách, farba témy len pre akcie, jednotné ikony, systémové písmo + serif len pre recepty, menej štítkov v riadku | Kontrola dizajnu 29. 11.: šablónový slovník 2024 (sklo + gradient + 3D emoji + oranžová všade + VEĽKÉ nadpisy s bodkou), 4 vzhľady = žiadny dotiahnutý | Appka pôsobí ako produkt, nie šablóna; ľahšie udržiavanie. Prvý mockup (29. 11.) majiteľ odmietol („otrasné“) – bol robený naslepo. Druhý návrh: skrytá obrazovka /dizajn v testovacej appke nad skutočnými dátami, 3 témy (Noc, Ľan, Sklo), overený na fotkách. | Väčšia zmena vzhľadu; treba schváliť smer na náhľade 3 obrazoviek | L (viac relácií, po obrazovkách) | odporúčané |
| **N-9** | Ostrá DB pri zlúčení: oprava SECURITY-001 a poistka AI (SECURITY-002), vypnutie registrácie do vydania | SECURITY-001/002 | Uzavretie dier v ostrej appke | – (rieši sa až pri zlúčení, podľa pokynu majiteľa) | S | áno |

Menšie rozhodnutia (stačí áno/nie):
- CONTENT-001 – zjednotiť názvy zdrojov receptov (Apetit / apetitonline.cz, …) v linke aj v DB.
- A11Y-004 – množstvá surovín vo varení vo vzhľade Sklo: tieň alebo svetlejší odtieň (zmena vzhľadu, ukážem pred/po).
- SECURITY-006 – zmeniť predvolené práva v DB, aby nová tabuľka nebola automaticky otvorená pre všetkých (migrácia).
