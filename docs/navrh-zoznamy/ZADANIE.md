# Zadanie: kópia testovacej appky s opravami nákupných zoznamov

Spísané 16. 12. 2026 na pokyn majiteľa ako odovzdávka do nového chatu. Platí spolu s `CLAUDE.md`.
Doslovné znenie 16 bodov majiteľa je v `16-bodov-majitel.md` (ten istý priečinok). Pri rozpore platí to,
čo majiteľ napíše v novom chate, potom jeho komentáre nižšie, potom tento súbor.

## 1. Čo majiteľ chce

**Kópia testovacej appky so všetkými opravami nákupných zoznamov na vlastnej adrese.** Má ju preklikať v telefóne
a pripomienkovať. Úpravy sa robia priamo v nej, kým nebude spokojný. Až potom ide práca do testovacej appky,
a to len na jeho výslovný pokyn.

- **Základ je testovacia appka** (vetva `design/v2-mobile-redesign`), nie prototyp. Majiteľ opakovane povedal:
  zachovať dnešný vzhľad a ovládanie, meniť len to, čo vymenoval. Nesmie to vyzerať ako „ďalší klon AI aplikácie“.
- **Nová vetva** z `design/v2-mobile-redesign`, napríklad `navrh/zoznamy-kopia`. Každý push postaví Cloudflare
  sám (v `wrangler.jsonc` je `preview_urls: true`) a vetva dostane vlastnú adresu v tvare
  `https://<vetva-s-pomlckami>-basket-harmony-v2.markoblaha.workers.dev`. Adresu po prvom pushi over
  (`curl` na HTML a `assets/index-*.js`) a až potom ju pošli majiteľovi. Kópia používa testovaciu DB
  (`esftqxrdrlldvpmwirrx`, režim staging ako každá vetva okrem `main`).
- **Do vetvy `design/v2-mobile-redesign`, do `main` ani do ostrej DB nič.** Migrácie DB (ak budú treba) len
  do testovacej DB a len so súhlasom; `delete` vyžaduje potvrdenie majiteľa.
- **Nie dokumenty s obrázkami.** Statické náhľady zlyhali, lebo väčšina požiadaviek je o správaní
  (posun, klávesnica, zmenšovanie karty, odškrtnutie). Majiteľ chce funkčnú appku na klikanie.
- Komunikácia po slovensky, stručne, bez odborných slov. Neklásť otázky cez výberové okno (AskUserQuestion);
  majiteľ ho odmietol. Pýtať sa len keď treba, v texte.

## 2. Zdroje

- **Dokument s návrhmi a komentármi:** https://claude.ai/artifact/BiZiVEiGG3pTW96H8PHTgK
  (slug `56c90aed-543b-44f6-b0c8-460efd25aa50`). Pri každom bode dnešný stav a návrhy A, B, C, hore časť
  „Tvoje komentáre“ (16. 12.). Komentáre majiteľa čítaj nástrojom `read_comments` na tomto slugu.
  Výber A/B/C ukladá dokument len v prehliadači majiteľa. Majiteľ ho vloží do nového chatu textom
  (tlačidlo „Kopírovať výber“).
- **Prototypová vetva `navrh/zoznamy-system`** (táto vetva). Commit `706df8e` obsahuje **opravy chýb
  z kontroly**, ktoré majiteľ chcel (zoznam nižšie, bod 4 tohto súboru). Commity `9588fc6` až `669f4c8`
  (označené „WIP návrh“) sú môj prototyp. Ber z nich len časti, ktoré majiteľ schválil (pri bodoch nižšie
  je napísané ktoré). Celé ich nepreberaj: menia vzhľad, ktorý chce zachovať (riadky, horná karta).

## 3. Body 1–16: čo spraviť

Citáty sú doslovné komentáre majiteľa zo 16. 12. **Tučne** je, čo sa má spraviť. „Moja alternatíva“ je návrh,
ktorý majiteľ ešte neschválil. Urob jeho verziu a alternatívu mu len spomeň.

### Bod 1 – Ochutnávač: pridanie do nákupu bez „mám doma“ (nekomentoval)
Dnes ochutnávač otvorí okno bez zoznamu surovín (overené 16. 12.: 0 položiek `.ing`, len bubliny „Máte doma“).
Odporúčanie 1A: **ochutnávač otvorí rovnaké okno ako detail receptu, vrátane surovín s krúžkom „mám doma“.**
Hotové v prototype (commit `6f93864`). Prevziať len to, čo sa týka ochutnávača. Pozor: pri bode 6 majiteľ chce
okno pridania z detailu receptu ponechať dnešné („iné je pridávanie receptu z ochutnávača“).
Platí výber majiteľa, ak ho pošle.

### Bod 2 – Poradie: zoznam ako diktujem, nákup podľa obchodu (nekomentoval)
Odporúčanie 2A: **logika ostáva.** Zoznam je v poradí zápisu a nová položka je hore s krátkym podfarbením.
V nákupe je nad prvým oddelením veta „Poradie oddelení podľa tvojich N nákupov“. Prototyp `20bb2f5`.

### Bod 3 – Horná karta aktívneho nákupu
> Ponechat povodny navrh karty ale pridat tieto informacie na kartu, cas hore vedla nazvu nakup. prevziat
> jemnejsie kruzky nazvov receptov, zrusit rolovaciu kartu na recepty a nechat ich nech sa posuvaju ako to bolo
> pred tym. po scrollovani alebo odklikavani by sa karta mohla plynulo zmensit a ostal by len pas postupu nakupu,
> v kruhu v ktorom sa tiez pocitaju produkty by sa mohla pocitat nakupena suma v obchde aktualne a kruh bude
> vedla ciary postupu nakupu pri zmenseni. dalej budu len nazvy receptov a cas

- **Karta ostáva dnešná** (kruh „1 z 9“, „Zostáva N“, suma v košíku, pás postupu).
- **Čas presunúť hore vedľa „Nákup“.**
- **Zrušiť rozbaľovacie tlačidlo receptov** (`.sb-rcn` „🧺 2 ▾“). Recepty ukázať priamo v karte ako rad
  čipov s tlmenými krúžkami (štýl `.rmk` z prototypu, `src/styles/shopbar.css`), ktorý sa posúva do strany.
- **Po posune zoznamu alebo odškrtnutí sa karta plynulo zmenší:** vľavo kruh, v ňom **suma v košíku**, vedľa
  pás postupu, pod tým názvy receptov a čas. Posunutím hore späť sa karta roztiahne.
- Moja alternatíva: v zmenšenom kruhu nechať počet „1 z 9“ a sumu dať vedľa pásu. Dôvod: kruh sa plní ako
  podiel, ale suma celok nemá. Najprv sprav verziu majiteľa.

### Bod 4 – Krúžky receptov v riadkoch (nekomentoval)
Odporúčanie 4A: **tlmené prázdne krúžky** (obrys vo farbe receptu, písmeno vo farbe textu). Množstvo pre recept
ostáva pri krúžku, **bez ⋯**. Majiteľ už skôr napísal: „Páčia sa mi tie prázdne jemné krúžky na recepty.“

### Bod 5 – Otázka na veľkosť balenia
> prevziat tento nadpis aj s tlacidlom preskocit a z navrhu 5A pridat maly informacny text Pozri na obal - po
> doklade si to appka zapamata k vyrobku.

- **Spodné okno (5C):** nadpis „Koľko je v balení?“ s výrobkom, **„Preskočiť“ vpravo hore**, pod nadpisom
  **malý text „Pozri na obal – po bločku si to appka zapamätá k výrobku.“**, veľké číselné pole, jednotky
  **g, kg, ml, l, ks**, čipy „Podľa bločkov“, tlačidlo „Uložiť“.
- Moja úprava: pridať aj voľbu „Predáva sa na kusy“ z 5A. Bez nej sa appka pri chlebe na kusy pýta
  pri každom nákupe znova.
- Dnes (overené): pri „Iné…“ sú len jednotky g a ks. ml a l chýbajú.

### Bod 6 – Okno pridania receptu do zoznamu (z detailu receptu)
> v podstate toto by sa mohlo ponechat s tym ze predvoleny je novy zoznam s nazvom receptu. Len lepsie nejako
> pouzivatelovi vizualne zvyraznit ze je predvoleny novy zoznam s nazvom receptu. A nasledne si bud zmeni nazov
> noveho receptu sam, alebo ho prida do existujucich zoznamov. z navrhu 6B prevezmi len zobrazenie karty kde je
> vizual ako by to vyzeralo ak by som isiel pridat aktualny recept do nakuneho zoznamu ktory uz obsahuje dva recepty.

> prevziat LEN TOTO. samozrejme povodna logika karty ostava. ine je pridavanie receptu z ochutnavaca

- **Okno a jeho logika ostávajú dnešné** (`src/features/recipes/sheets.tsx`).
- **Predvolený „Nový zoznam“ s názvom receptu výrazne zvýrazniť:** rámik vo farbe `--acc`, štítok „Predvolené“,
  pod tým názov a „Názov zmeníš nižšie“.
- **Existujúci zoznam ako karta z 6B:** názov zoznamu, pod sebou jeho recepty s tlmenými krúžkami, počet
  položiek a deň.
- Moja alternatíva: po výbere existujúceho zoznamu ukázať v jeho karte aj „+ <tento recept>“, skryť pole
  „Názov zoznamu“ a v tlačidle uviesť cieľ („Pridať do …“).
- Pôvodný bod 6 navyše žiada: bubliny „Máte doma – nekúpi sa“ dať do radu, aby zaberali menej miesta.
  Odkliknutie v tomto okne sa musí preniesť do DB (surovina sa kúpi). Zoznamy „Lidl“ sú bežné zoznamy
  s obchodom (overené v testovacej DB 16. 12.: 31 takých, 19 otvorených od majiteľa). Pri novom zozname
  z receptu obchod netreba.

### Bod 7 – Karty zoznamov na Nákupoch a Domove (nekomentoval)
Majiteľ chce: preč názvy potravín z karty, ponechať počet položiek a krúžok autora, sumu a „x z y“ prepracovať.
Odporúčanie 7B: **suma a „ceny 8 z 11“ s tenkým pruhom pokrytia.** Prototyp `3260cc4` (karty bez potravín).

### Bod 8 – Karta odhadu v otvorenom zozname (nekomentoval)
Majiteľ chce pravdivé čísla, nechce rozpätie „od – do“. Odporúčanie 8B: **suma „za položky so známou cenou“,
pruh z dielikov (1 dielik = 1 položka), „Cenu poznáme pri 6 z 9“ a mená položiek bez ceny.**
V commite `706df8e` je už „za 5 z 9 položiek“ namiesto rozpätia.

### Bod 9 – Ťuk na surovinu v zozname (nekomentoval)
Majiteľ chce: zrušiť „mám doma“, „aj pre mňa“ a ⋯ v rozbalení. Navyše položky sa píšu ručne a riadok má
ukázať „750 ml na recepty + 1 ks pre mňa“. Odporúčanie 9B: **ťuk rozbalí rozpis (koľko na ktorý recept, koľko
navyše, spolu) a jediné tlačidlo „Mám doma – nekúpiť“.** Pozor na bod 14: v surovinách receptov majiteľ
**nechce meniť množstvo potiahnutím**.

### Bod 10 – „Máte doma – nekúpi sa“
> toto je dobre ale asi to nedavaj ako rozbalovacie okno ale nech je tam vsetko vypisane co som zaskrtol ze
> mam doma a nebude sa kupovat, nech na to nemusim klikat aby som videl vsetko.

(Komentár je pripnutý na obrázku 14A, kde je zbalený riadok „Nekupuje sa – máte doma (4)“. Platí pre bod 10.
Ak majiteľ povie inak, oprav.)
- **Nič sa nerozbaľuje. Každá surovina je vypísaná raz** (bez duplicít pri podobných receptoch),
  s krúžkami receptov, ktoré ju potrebujú, a s tlačidlom **„Kúpiť“**.
- Dnes je to jedna veta „Doma máte P Hladká múka, Olej, Soľ · A Cukor, Hladká múka, Soľ“ (`.rsec-home`):
  duplicity, nedá sa ťuknúť.
- Moja alternatíva: to isté ako bubliny v dvoch riadkoch, ťuk na bublinu = kúpiť.

### Bod 11 – Pridávanie položiek navyše
> ano tak to chcem ale chcem aby napriklad aplikacia nasimulovala v tejto sekcii ked mame aj nakupy na recepty a
> ideme pridavat suroviny navyse, tak ak kliknem na klavesnicu alebo pridam produkt z bubliny, tak chcem aby to
> bolo vycentrovane ze bude nazov kategorie navyse ako keby nasimulovany vrch obrazovky a polozky sa pridavaju
> tak ako je uvedene v navrhu 11A.
> po kliknuti na najcastejsie kupovane produkty sa len upresni focus na pridanu polozku a obrazovka sa nastavi na
> zaciatok zoznamu navyse a pripadne ak sa otvori klavesnica, tak sa obrazovka nastavi tak aby bola vrchna cast
> obrazovky polozky navyse a mohol som scrollovat v zizname aj pri otvorenej klavesnici.

- **Pri prvom pridaní** (ťuk na bublinu „Často kupuješ“ alebo písanie do poľa) sa obrazovka posunie tak, že
  **hlavička „Položky navyše“ je hore** pod lištou. Nová položka sa pridá na začiatok navyše a krátko sa
  podfarbí (11A, prototyp `20bb2f5`, `669f4c8`).
- **Ďalšie ťuky na bubliny už obrazovkou nehýbu, len zvýraznia pridanú položku.**
- **Pri otvorenej klávesnici je hlavička navyše hore** a zoznam sa dá posúvať medzi lištou a poľom na písanie.
  Over na skutočnom telefóne (iOS Safari aj Android Chrome), `visualViewport`.
- **Zistené:** navyše je na konci zoznamu, takže obrazovka sa tak vysoko posunúť nedá. Pod zoznam treba
  počas pridávania dať voľné miesto vo výške obrazovky.
- Moja alternatíva: počas písania zbaliť recepty do jedného riadku „Na recepty · 2 recepty · 6 surovín“.

### Bod 12 a 14 – Riadok položky, ceny, balenia, ikona „Položky navyše“
> toto zobrazenie cien a informacie ktore su napomocne pouzivatelovi sa mi PACI NAJVIAC. Takze by som to chcel
> zanechat ale vylepsit a lepsie zakomponovat do karty produktu ak je to mozne.
> *(na obrázku dnešnej appky, bod 14)*

> prevziatlen ikonu a vrchnu sekciu kategorie polozky navyse. V zozname navyse ponechat ovladanie ako je v ostrej
> aplikacii na zmenu mnozstva alebo vymazanie polozky potiahnutim, pripadne zmenu mnozstva kliknutim na pridane
> mnozstvo produktu. cenu oramuj jemnym stvorcekom z navrhu 14C. Taktiez v surovinach na recept nechcem menit
> mnozstva potahnutim.

> toto som komentoval uz nizsie. Tam kde je ks asi nechcem mat zbytocne dalsie informacie lebo to vyzera skaredo
> podla mna. Paci sa mi ta mala znacka resp nejaka ikona akoze produktu z dokladu. Ale nemozu tam byt ceny aj za
> ks aj za cele balenie alebo kg a podobne. Alebo moze byt napriklad nejaka vseobecna priemerna cena baleni alebo
> gramov a podobne na nazve produktu z dokladu ale cena sa vypocita a vykresli v hranatej bubline pod mnozstvom na
> dany produkt? Nejako to vyzualne prepracovat aby to davalo zmysel ked sa na to clovek pozrie a hned ho napadne
> co ktora informacia znamena.

> samozrejme chcem aby boli v bublinach produktu aj informacie o cene produktu pripadne za ine mnozstva ako to
> uvadzaju obchody. Neviem ci je dobry napad tam pridavat aj informaciu ze na recepty ide tiez urcite mnozstvo.
> Alebo je to dobry napad dat tam aj informaciu ohladom toho kolko mnozstva ide na recepty ak pridam produkt
> ktory je uz v receptoch? Co ak sunku beriem ako vseobecne sunku a v recepte je napriklad bravcova sunka a ja
> napisem len sunka a kupim kuraciu? Ukaze mi tiez mnozstvo na recept ak je specifikovana sunka bravcova alebo
> kuracia a ja napisem vseobecne sunka? Toto treba tiez vyriesit.
> Ta cena pod mnozstvom je tam naco ked neviem co to je za sumu? naco sa uvadza napriklad mnozstvo za jedno vajce
> ak sa kupuju stale balenia vajec? Stale tu riesime dookola tie ceny a balenia......treba to naozaj vyriesit.

**Základ je dnešný riadok** (`.rgrp.own .row`: názov, pod ním „~2,49 € · 9,96 €/kg“, štítok výrobku z bločku,
štítok obchodu, vpravo tlačidlo množstva). Zmeny:
- **Hlavička z 14A:** ikona košíka (namiesto ceruzky) v štvorčeku a „Položky navyše“ s počtom.
- **Ovládanie navyše ostáva ako dnes:** potiahnutie mení množstvo alebo maže, ťuk na množstvo ho mení.
  **V surovinách receptov potiahnutie na zmenu množstva vypnúť.**
- **Jedno pravidlo pre ceny:**
  1. V riadku je **jedna suma**, v **jemnom hranatom rámčeku pod množstvom** (ako tlačidlo v 14C).
     Je to suma za riadok = množstvo × cena výrobku z bločku. Rovnaký rámček je pri receptoch aj pri navyše.
  2. **Výrobok z bločku** má malú **značku bločku** (ikona receipt), vedľa štítok obchodu.
  3. **Cena za jednotku len pri tovare na váhu alebo objem** (€/kg, €/l), sivo. **Nikdy €/ks.**
  4. **Balené veci v baleniach:** vajcia „1 bal.“ (výrobok „Vajcia M 10 ks“), nie „0,24 €/ks“.
  Pravidlá počítania cien sú v `docs/ODHAD-CIEN.md`, nemeň ich bez dôvodu.
- **Bubliny „Často kupuješ“:** balenie a cena („1 l · 0,99 €“). Ceny za iné množstvá sa ukážu po ťuknutí na
  pridanú položku, do bubliny sa nevojdú.
- **Množstvo na recepty pri pridaní:** áno, v hlásení po pridaní a v riadku („na recepty už 600 ml“), nie
  v bubline. Čiastočne je to už v commite `706df8e`.
- **Šunka (všeobecný názov vs. surovina receptu):** dnes `sameProduct` v `src/features/lists/qty.ts` porovnáva len
  rovnaké normalizované názvy. „šunka“ a „bravčová šunka“ sú preto dva riadky bez „na recepty už …“. Návrh: keď je
  napísaný názov časťou názvu suroviny z receptu, appka sa raz opýta „Šunka – to z receptov? V receptoch je
  Bravčová šunka 200 g. [Pridať k nej] [Iná šunka]“. Commit `706df8e` už upozorní pri jedinej podobnej
  surovine („mlieko“ → Mlieko polotučné), na to nadviaž.
- Moja alternatíva: aj €/kg z riadku dať preč, len do detailu položky. Majiteľ zatiaľ chce dnešný riadok.

### Bod 13 – Hľadanie receptov a filter
> prevezmi tuto variantu s tym ze nadpis bude ako na variante 13A.
> Len ma mrzi ze neviem kam mam zakomponovat nase bubliny kde je napisane filtrovanie z toho co mam, najrychlejsie
> a najlacnejsie. Vieme to tam nejako zakomponovat? Pripadne dat niekde nejaku znacku filtra na nejaky dodatocny
> detailnejsi filter nie len polievok ale vo vsetkych receptoch a ich kategoriach?
> *(na návrhu 13C – pole prilepené pri posúvaní)*

- **V kategórii veľký nadpis ako 13A** („Polievky“, „141 receptov“). Pod ním **pole „Hľadať v kategórii …“
  a vedľa neho tlačidlo filtra**, pod tým bubliny **„Z toho, čo mám · Najrýchlejšie · Najlacnejšie“**
  a podkategórie. Prototyp `20bb2f5` má pole v kategórii.
- **Po posune sa pole, filter, bubliny zoradenia aj podkategórie prilepia hore** (13C).
- **Filter** platí pre všetky recepty aj kategórie: zoradenie, prepínač „Vo všetkých receptoch / len v kategórii“,
  čas, náročnosť, „bez alergénu“. Čas a náročnosť sú len pri receptoch, kde ich uvádza pôvodná stránka
  (`verification.page`, pravidlo „nič vymyslené“ v `CLAUDE.md`). Filter to musí povedať.
- Pôvodný bod 13: pri hľadaní sa nad klávesnicou ukazuje spodná lišta appky. Overené 16. 12., treba ju skryť.
- Moja alternatíva: v prilepenej lište len pole, filter (s odznakom) a podkategórie, zoradenie vo filtri.

### Bod 15 – „Často kupuješ“: 10 bublín (nekomentoval)
**10 bublín namiesto 8** v jednom posuvnom rade (15A). Prototyp `20bb2f5`.

### Bod 16 – Odškrtnutie v nákupe
> implementuj len odskrtnutie a nasledne kupena polozka sa presunie na koniec zoznamu do sekcie v kosiku ako v
> navrhu 16C *(na obrázku 16A)*

> prevziat s tym, ze sa po kliknuti na kupene polozky polozky vratia naspat do nakupneho zoznamu ktory je
> aktivny. *(na obrázku 16C)*

- **Po ťuknutí sa položka na mieste preškrtne a v ikone sa objaví fajka (ako 16A).** Pôvodný bod 16 žiada
  presne toto: „aby sa preškrtol názov produktu a urobila sa fajka“.
- **Potom (asi po 2 s, ako 16C) sa presunie do sekcie „V košíku“ na konci.**
- **Ťuk na položku vo „V košíku“ ju vráti do aktívneho zoznamu.**
- Overené 16. 12. v dnešnej appke: po ťuknutí položka hneď zmizne do zbalenej sekcie „V košíku (n)“ a preškrtnutie
  na mieste nie je vidieť. Vo „V košíku“ je preškrtnutá s fajkou (`.row.done`) a ťuk ju vracia
  (`aria-label „… – vrátiť z košíka“`). Treba teda doplniť krátke zobrazenie na mieste a oneskorený presun.
- **Pozor:** v dokumente zo 16. 12. som v náhľade preškrtnutie omylom odstránil. To bolo zle, preškrtnutie ostáva.
- Moja alternatíva: hlásenie „Vajcia sú v košíku · Vrátiť“. Karta hore už dnes ukáže „✓ Vajcia +2,39 €“,
  „Vrátiť“ by mohlo byť priamo tam.

## 4. Opravy chýb z kontroly (commit `706df8e` v tejto vetve), patria do kópie
- Okno „Odstrániť recept“ ukazuje presné množstvá z receptov a pri spoločných surovinách „−350 ml“.
- Jeden výraz „navyše“ namiesto Moje položky / pre teba / Aj pre mňa. Pri položke navyše od iného člena jeho meno.
- Odhad ceny: pri chýbajúcich cenách „za 5 z 9 položiek“ namiesto rozpätia.
- Napísané „mlieko“ upozorní na jedinú podobnú surovinu receptu.
- Bublinka pridania: „Vrátiť“ ostane na obrazovke, text na 2 riadky.
- Výber zoznamu pri recepte: pri zozname z receptov sú hore recepty.
- Karty receptov: ⋯ na každej karte, názov bez zátvorky.
Prever, či sa nebije s rozhodnutiami vyššie (napr. bod 14: „navyše“ ako názov sekcie „Položky navyše“ sedí).

## 5. Ďalšie zistenia
- Biely text na oranžovom tlačidle má kontrast asi 2,8 : 1, pre bežný text treba 4,5 : 1. Platí aj dnes.
- Pri otázke na balenie sa po odškrtnutí jedinej položky oddelenie hneď zbalí. Otázka pod riadkom by preto
  nebola vidieť. Pri okne (5C) to nevadí.
- Testovací účet je opísaný v `docs/STAV-PROJEKTU.md` (`e2e-test@basket-harmony.invalid`). Heslo v repozitári
  nie je, poskytne ho majiteľ. Skripty v `testy/` ho čítajú z premenných `E2E_EMAIL`/`E2E_PASSWORD`.
  Heslo nikam nezapisuj.
- Po každom skúšaní v testovacej DB uprac dočasné zoznamy (archivovať), plány receptov (DISMISSED) a nákupy ukončiť.

## 6. Postup v novom chate
1. Prečítaj `CLAUDE.md`, `docs/STAV-PROJEKTU.md`, tento súbor a `16-bodov-majitel.md`. Komentáre v dokumente
   (`read_comments`) a výber A/B/C, ktorý majiteľ vloží.
2. Vetva `navrh/zoznamy-kopia` z `origin/design/v2-mobile-redesign`. Preber `706df8e` (cherry-pick, vyrieš konflikty).
3. Body po jednom, v poradí podľa váhy pre majiteľa: 16, 3, 12/14, 11, 6, 10, 5, 13, potom nekomentované body.
   Pri každom `npm run check` a kontrola v prehliadači (Playwright, mobil 393 × 852, téma Jantár, tmavá).
4. Push → over adresu vetvy → pošli majiteľovi odkaz a krátky zoznam, čo kde vyskúšať (napr. „Nákupy → zoznam
   → Nakupovať → ťukni Mlieko“).
5. Pripomienky opravuj priamo v kópii. Do testovacej appky až na výslovný pokyn.
