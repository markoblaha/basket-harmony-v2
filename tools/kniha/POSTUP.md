# Kniha receptov – postup pre novú kategóriu

Takto vznikla kategória **Koláče a dezerty** (348 receptov, nov. 2026). Každá ďalšia kategória sa robí rovnako –
rovnaké zdroje, rovnaké pravidlá, rovnaké kontroly. Pravidlá v skratke sú aj v `CLAUDE.md` (časť „Kniha receptov“),
história a rozhodnutia majiteľa v `docs/STAV-PROJEKTU.md`.

## 1. Pravidlá (nemeniť bez majiteľa)

- **Nič vymyslené.** Recept je preklad stránky do slovenčiny – suroviny, množstvá, postup, tipy, čas a náročnosť len tak,
  ako sú na stránke. Žiadne vlastné rady, odhady času, doplnené suroviny (výnimka: voda/olej spomenuté v postupe).
- **Viditeľný text stránky** (`document.body.innerText`) je pravda; skryté dáta (JSON-LD) len pomôcka.
- **Riadky surovín presne ako na stránke:** rovnaký počet, poradie, delenie; bez prepočtov jednotiek („2 kelímky“ ostane,
  hrnček ostane hrnček); skratky PL/ČL celým slovom; značky obchodov (Lidl: Belbake, Pilos…) sa vynechávajú.
- **Skupiny surovín len zo stránky** (nadpisy „Na cesto“, „Krém“…), preložené; žiadne vlastné „Korpus/Náplň“.
  Nadpis, ktorý je len názvom receptu („Dýňový cheesecake (forma 20×20 cm)“), nie je skupina.
- **Kroky po odsekoch stránky** – jeden odsek = jeden krok (nedeliť, nespájať). Rady zo stránky („Tip:“, „NĚCO NAVÍC“,
  „TIPY & TRIKY“) → políčko tip pri kroku, preložené celé. Redakčné články pod receptom („5 krokov k…“, otázka
  v nadpise) a odkazy (Instagram, video, „recept vám pripravil…“) sa neberú.
- Slovník kuchyne: „v robote/do robota“ vždy „v kuchynskom robote / do kuchynského robota“ (pokyn majiteľa 26. 11.).
- **Fotky len zo stránky receptu** (nie fotobanka, nie ilustračná); ak titulná fotka neukazuje jedlo, zvoliť inú.
- **Zdroje:** len redakčné / profesionálne recepty – Apetit (redakcia), Víkendové pečení, Kuchyňa Lidla, Dr. Oetker
  CZ/SK, Recepty.cz (autori Redakce, F.O.O.D.), lecker.de. Nie recepty používateľov, nie recepty z hotových zmesí.
  Iné profesionálne stránky povolené (26. 11.), ak majú redakciu/šéfkuchára, vlastné fotky a úplný postup na stránke.
  Posúdené: BBC Good Food – áno, ale až s anglickým slovníkom v kontrolách; Rohlík Chef, Dobrú chuť – nie.
  Apetit: fotka s kreditom fotobanky (Pixabay, Image Professionals, Shutterstock) = recept nebrať.
- **Zápražka ako samostatná surovina** (`food: "zaprazka"`, pokyn majiteľa 17. 12.): do nákupu nejde; pripojiť k nej
  rovnaký `how` ako pri `hovadzi_gulas` (zápražka na jedno jedlo z Držkovej polievky, Kuchyňa Lidla – Roman Paulus:
  2 lyžice masti + 2 lyžice hladkej múky, aj s `how.items`) – recept ich ukáže ako skupinu „Zápražka“ na „mám doma“. Ak zdroj uvádza vlastný postup zápražky, má prednosť. Keď je zápražka len
  v postupe a múka s tukom sú v surovinách, nič sa nepridáva.
- Každá potravina použitá v recepte musí byť v `src/features/recipes/foods.ts` aj s alergénmi (`al`).

## 2. Postup jednej dávky (20–50 receptov)

Pracovný priečinok `tools/kniha/linka/davkaN/` (súbory `NN.txt` s receptami), snímky a štruktúry v scratchpade.

1. **Zoznam jedál** pre kategóriu (klasiky → obmeny → zahraničné → exotické, pozri časť 4) a ku každému najlepší recept
   zo zdrojov vyššie (hodnotenie, úplný postup s gramami, teplotou a časom, vlastná fotka). Zapísať `{id: url}` do JSON.
2. `node snimok.cjs <map.json> <práca>/snimky` – snímok stránky (text, fotky).
3. `python3 fotky.py <práca>/snimky <práca>/fotky` – fotky z článku (≥ 880 px, ostré; s povolením majiteľa ≥ 600 px).
4. Recept do `davkaN/NN.txt` (formát v hlavičke `linka.py`): pri slovenských stránkach návrh
   `python3 navrh.py <snimky> <výstup.txt> id:podkategória …`, pri českých preklad. **Každý recept prejsť ručne.**
5. `python3 linka.py <práca> <rows.json> davkaN` – kontroly (potraviny, čísla, české slová, fotky) → riadky pre DB.
6. `python3 overit.py <práca> <rows.json>` – suroviny po riadkoch, vety postupu, porcie/čas/náročnosť.
7. Import do **testovacej** DB (`esftqxrdrlldvpmwirrx`, tabuľky `book_recipes`, `book_dishes`, `book_sources`).
   Ostrú DB nikdy bez pokynu majiteľa. Ak REST zápis nejde, cez Supabase `execute_sql`.
8. **Prísna kontrola po importe:**
   ```
   python3 stiahni.py <práca> --batch N          # rows.json + map.json z testovacej DB
   node struktura.cjs <práca>/map.json <práca>/st
   python3 presne.py <práca>/rows.json <práca>/st <práca>/snimky ../../../public
   ```
   `presne.py` porovná skupiny, riadky surovín, slová v každom riadku (`slovnik.py`, CZ→SK), kroky a slová v každom
   kroku, čísla, tipy a fotku. Cieľ: **0 chýb**; zvyšné hlásenia prejsť ručne a buď opraviť, alebo zapísať dôvod
   (voľnejší preklad, stránka má chybu) do STAV-PROJEKTU.
9. V appke na testovacej adrese otvoriť niekoľko receptov (suroviny, postup, fotka), `npm run check`, commit, push do
   `claude/bold-fermat-3easmm` aj `design/v2-mobile-redesign`, zápis dávky do `docs/STAV-PROJEKTU.md`.

## 3. Čo kontroly nevidia (ručne)

- Či je recept naozaj klasika / obľúbený a či je podkategória správna (nie „Vianočné“ pri bežnom cookies).
- Kvalita prekladu (prirodzená slovenčina, slovník kuchyne: lekvár, šľahačka, rúra, kryštálový cukor…).
- Fotka zodpovedá jedlu (ruže pri muffinoch = chyba).

## 4. Cieľové počty (návrh 26. 11.)

Vrstvy v každej kategórii: **A** klasiky SK/CZ (~55 %), **B** obmeny obľúbených (~15 %), **C** zahraničné bežné u nás
(~20 %), **D** exotické a sezónne (~10 %). Najprv A, potom tenké podkategórie doplniť aspoň na 10–15.

| Kategória | Cieľ |
|---|---|
| Koláče a dezerty | 350–400 (hotové 348) |
| Mäso (hovädzie, bravčové, mleté, jahňacie/zverina) | 160 |
| Polievky | 120 |
| Hydina | 120 |
| Cestoviny | 120 |
| Bezmäsité jedlá | 100 |
| Raňajky | 80 |
| Ryby a morské plody | 70 |
| Šaláty | 70 |
| Halušky, pirohy, knedle | 50 |
| Ryža a obilniny | 50 |
| Pizza a slané pečivo | 50 |
| **Spolu** | **~1 400** |

Kategória sa v appke ukáže od 6 receptov; „plná“ pôsobí od ~10 receptov v každej podkategórii.
