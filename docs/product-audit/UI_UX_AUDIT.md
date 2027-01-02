# Audit dizajnu frontendu – čo dorobiť na úroveň veľkého štúdia

Stav k 2. 12. 2026 (testovacia appka, commit `71b5cea`). Zadanie majiteľa: skontrolovať dizajn všetkých kariet,
notifikácie, animácie a celkový vzhľad – či je to spravené ako profesionálna appka veľkej firmy – a spísať, čo vylepšiť.
Zistenia sú aj v registri (`issues.json` → `ISSUE_REGISTER.md`) pod číslami UI-018 až UI-028, UX-006 až UX-013,
A11Y-007 až A11Y-009 a FRONTEND-003. Čo je už hotové a čo čaká na schválenie v náhľade: kap. 4, „Stav realizácie“.

---

## 1. Verdikt v skratke

**Appka vyzerá dobre a pôsobí profesionálne – na úrovni dobrej menšej appky z App Store. Na úroveň „veľkého štúdia“
jej nechýbajú nové obrazovky, ale poriadok pod nimi.** Každá obrazovka sama osebe je pekná. Rozdiel je v tom, že
veľké štúdio má *jeden* dizajnový systém: jeden typ panela, jednu hlášku, jednu sadu ikon, jednu stupnicu písma
a jeden „rytmus“ animácií. Basket Harmony má pod sebou tri vrstvy (starý dizajn z Tailwindu, prenesený mockup
a dolaďovacie štýly), a preto sa na mnohých miestach objavujú drobné rozdiely – panel raz s krížikom, raz bez neho,
hláška v starom štýle, dve sady ikon vedľa seba. Jednotlivo sú malé, spolu tvoria dojem „takmer dokonalé“.

| Oblasť | Hodnotenie | Prečo (dôkaz) |
|---|---|---|
| Vizuálna identita, témy | **Silné** | 5 tém × svetlý/tmavý, sklenené karty, navrhnuté pozadia; vo všetkých 4 skúšaných témach čisté |
| Rozloženie, responzivita | **Silné** | 36 obrazoviek × 320/390/1440 px: 0 pretečení, 0 prekrytí, 0 orezaného textu (automatická kontrola) |
| Animácie prechodov | **Silné** | plynulé posuny obrazoviek, panely so švihom, rešpektuje „Obmedziť pohyb“; overené snímkami po 60–150 ms |
| Notifikácie a hlášky | **Treba dorobiť** | hlášky v starom štýle, vyzerajú ako tlačidlo, zakrývajú ovládanie, nesúhlasné čísla (kap. 3.A) |
| Konzistentnosť súčiastok | **Treba dorobiť** | 3 druhy panelov, 5 druhov hlavičiek, 2 sady ikon (kap. 3.B) |
| Stavy načítania / chyby | **Dobré, s dierami** | žiadne „kostry“ obrazoviek, pomlčka „–“ namiesto sumy, chybová obrazovka receptu bez vysvetlenia (kap. 3.C) |
| Systém pohybu | **Dobré, neusporiadané** | 86 rôznych dĺžok animácií a 32 kriviek; koniec nákupu trvá ~3,5 s (kap. 3.D) |
| Prístupnosť | **Dobré** | axe: jediné pravidlo (37×); chýba presun zamerania do panelov pre VoiceOver (kap. 3.E) |
| Typografia | **Dobré** | čitateľné; varenie má príliš hrubé a husté písmo, 38 rôznych veľkostí písma (kap. 3.F) |

---

## 2. Čo je už na profesionálnej úrovni (nemeniť)

- **Témy a pozadia** – Jantár, Oceán, Smaragd, Indigo, Grafit pôsobia ako jeden produkt, nie ako prefarbenie;
  tmavé režimy majú vlastné tiene a kontrasty (Smaragd tmavá je vizuálne najsilnejšia).
- **Prihlásenie** – jasný nadpis s hodnotou appky, Google aj e-mail, chyba „Nesprávny e-mail alebo heslo“ priamo pri poli.
- **Nákup** – horná karta s krúžkom postupu, kategórie v poradí obchodu, odškrtnutie so zelenou fajkou a presunom do
  „V košíku“, pokojná obrazovka „Ukončiť nákup?“, koncová obrazovka s taškou. Snímky ukázali plynulé rozostrenie a návrat.
- **Pridávanie** – bubliny s počtom a mínusom, emoji „preletí“ do zoznamu, časté veci nad klávesnicou.
- **Prechody** – dopredu sprava, späť doprava, celoobrazovkové okná zdola, medzi záložkami jemné vynorenie
  (View Transitions mimo hlavného vlákna, takže sa nezasekávajú).
- **Panely** – ťah úchytom sleduje prst, rýchly švih zavrie, pozadie stmavne podľa ťahu.
- **Potvrdenie mazania** – spodný dialóg „Nechať / Zmazať“ s presným následkom („Ostatní v domácnosti ho prestanú vidieť“).
- **Hlášky** – dĺžka zobrazenia podľa dĺžky textu, kým na nej je prst, nezmizne; chyby nikdy nemiznú potichu.
- **Prístupnosť základu** – viditeľné zameranie klávesnicou, ťukacie plochy ≥ 24 px na všetkých obrazovkách, nadpisy `h1`,
  `aria-live` pri hláškach, globálne vypnutie pohybu pri „Obmedziť pohyb“.

---

## 3. Zistenia a odporúčania

Závažnosť: **P2** = viditeľný problém kvality, ktorý stojí za opravu pred vydaním; **P3** = drobnosť/nejednotnosť;
**P4** = voliteľné vylepšenie. Pri každom bode: čo je zle → prečo to veľké štúdiá robia inak → čo urobiť.

### A. Notifikácie a hlášky – najväčšia medzera

**UI-018 (P2) Hláška (toast) je v starom dizajne a vyzerá ako tlačidlo.**
Appka nepoužíva hlášku z mockupu (tmavé sklo, ikona, zaoblenie 22 px), ale starú z `src/design.css`: plná pilulka
vo farbe hlavného tlačidla témy (`--ink` = `--primary`). V Jantári je teda oranžovo-hnedá ako „Nakupovať“ – človek ju
môže považovať za tlačidlo. Nemá ikonu, takže úspech, informácia a chyba sa líšia len farbou (chyba = celá červená).
*Profesionálne:* hláška je neutrálna (tmavá v svetlom režime, svetlejšia vo vrstve v tmavom), s ikonou podľa druhu
(✓ / i / !) a jednou akciou vpravo („Vrátiť“). *Urobiť:* jedna súčiastka `Toast` v štýle mockupu (`.bhm .toast`
v `prototyp/css`), ikona podľa tónu, chyba = červená ikona a tmavší podklad, nie celá červená plocha. Najprv náhľad
na schválenie (zmena vzhľadu).

**UX-006 (P2) Hláška po vytvorení zoznamu je zbytočná a 4 s zakrýva „Často kupuješ“.**
Po „Vytvoriť“ sa ukáže „Zoznam Audit dizajnu 08:00 · zajtra“ – bez slovesa (čo sa stalo?), a človek ten zoznam práve
vidí na obrazovke. Hláška pritom leží presne nad bublinami častých vecí, ktoré chce v tej chvíli ťukať (snímky
`toast-vytvoreny`, `pridane`). *Urobiť:* pri vytvorení z Nákupov hlášku vynechať; ukázať ju len keď zoznam vznikol
inde (hlas, recept) – vtedy „Zoznam vytvorený · Otvoriť“.

**UX-007 (P3) Naraz len jedna hláška – nová prepíše starú.**
Ak príde chyba a hneď po nej informácia, chyba zmizne skôr, než ju človek prečíta. *Urobiť:* rad hlášok (vidno jednu,
ďalšia po nej), chyba má prednosť a neprepíše ju informácia.

**UI-019 (P3) Štyri rodiny upozornení, každá iná.**
Bublina hore (pridané), hláška dole alebo hore (podľa toho, či je lišta), banner hore (udalosť od člena), pásik
„Bez signálu“ / „Obnovujem spojenie“ (plochý pás z Tailwindu, nie sklo – snímka `offline`). *Profesionálne:* jasná
hierarchia – (1) stav priamo na mieste, (2) hláška = výsledok mojej akcie, (3) banner = čo urobil niekto iný,
(4) systémový pásik = pripojenie. Každá má jeden vzhľad a jedno miesto. *Urobiť:* pásik pripojenia prerobiť do
skla témy (ikona + text, bez plnej farby), banner a bublinu zjednotiť s novým `Toast`.

**UX-008 (P2) Chýbajúce bločky: tri rôzne čísla a „alarm“ všade.**
Domov „Chýba 59 bločkov“ a Výdavky „z 59 nákupov“ počítajú 30 dní (`MISSING_MS`), História „Bez bločku · 60“ počíta
všetky; lišta ukazuje červené „9+“ natrvalo, avatar má červenú bodku a v Histórii má každý riadok červený štítok
„chýba bloček“. Keď je červené všetko, človek si prestane všímať aj dôležité (únava z upozornení). *Urobiť:*
(1) jedna definícia čísla na všetkých miestach; (2) odznak na lište len za nové od poslednej návštevy Výdavkov
(alebo za posledných 7 dní); (3) v Histórii namiesto červeného štítku tichý sivý text „bez bločku“ – filter
„Bez bločku“ ich aj tak zoskupí. Rozhodnutie majiteľa (15. 11. už bol návrh nepripomínať bločky staršie ako 14 dní).

**UX-009 (P3) Upozornenia: prepínače svietia, hoci telefón upozornenia zakázal.**
Hore je oznam „Upozornenia sú v telefóne zakázané“, pod ním 6 prepínačov zapnutých na plnú farbu. *Urobiť:* kým
telefón nepovolí, prepínače stlmiť (voľby ostanú uložené) a pri ťuknutí ukázať, kde to povoliť.

### B. Jeden dizajnový systém namiesto troch vrstiev

**UI-020 (P2) Tri rôzne spodné panely – vidno to.**
V kóde sú tri súčiastky panela: `mockup/Sheet` (napr. Kam pridať, Naplánovať, Rozpočet), `components/kit` `BottomSheet`
(Nová domácnosť, Export, Košík receptu…) a `components/ui` `Sheet` (bloček, položka bločku). Výsledok: niektoré panely
majú krížik a menší nadpis (17 px), iné nemajú krížik a nadpis 22 px; pole „Názov domácnosti“ má sivú výplň s dvojitým
oranžovým rámom, inde biele pole. Podobne sú zdvojené prepínače (2× `Seg`, na stránke receptu oba naraz), počítadlá
(2× `Stepper`), vypínače (`Toggle`/`Switch`), avatary (5 súčiastok), tlačidlá (`Button` 11× vs `Btn` 69×).
*Urobiť:* jeden panel (mockup) s voliteľným nadpisom, podnadpisom a krížikom; preniesť naň všetky panely a staré
súčiastky zmazať. Rovnako tlačidlá, prepínače a avatary. Po každom kroku preklikanie 10 vzhľadov.

**UI-021 (P2) Päť druhov hlavičiek a nejednotné „Späť“.**
(1) veľký nadpis + pilulka späť s názvom rodiča („‹ Nákupy“) – väčšina; (2) Párovanie: okrúhla šípka bez textu, malý
nadpis nad veľkým; (3) Hľadanie: šípka a nadpis v jednom riadku; (4) Viac: „‹ Späť“ a malé „Viac“ v strede;
(5) hlavné záložky Domov, Nákupy, Recepty, Výdavky nemajú nadpis vôbec – orientácia je len podľa lišty.
*Profesionálne (Apple HIG):* hlavná záložka má veľký nadpis, detail má späť s menom rodiča a nadpis. *Urobiť:* dve
varianty (záložka / detail), „Späť“ vždy s menom predchádzajúcej obrazovky. Nadpisy hlavných záložiek = rozhodnutie
majiteľa (mockup ich zámerne nemá; odporúčam aspoň Nákupy, Recepty, Výdavky).

**UI-022 (P3) Nadpisy sekcií v dvoch štýloch.**
Raz VEĽKÉ RIEDKE PÍSMENÁ („NA ZOZNAME, NIE NA BLOČKU (2)“, „KAM PRIDAŤ“, „MESIACE“), inde tučná veta („Čo sa kúpilo“,
„Kúpené“, „Obchody a ceny“). *Urobiť:* pravidlo – tučná veta = nadpis sekcie na obrazovke; veľké písmená len ako
popis poľa vnútri karty alebo panela.

**UI-023 (P3) Dve sady ikon vedľa seba.**
Väčšina appky používa Phosphor (309 použití), ale hlášky, krížiky panelov, plus/mínus, bannery, ikony kategórií
a oko pri hesle sú z Lucide (25 súborov) – iná hrúbka čiary a zaoblenie, vidno to napr. v paneli Nová domácnosť.
*Urobiť:* všetko na Phosphor (`src/mockup/icons.ts`), balík `lucide-react` odstrániť (menší kód).

**UI-024 (P3) Farba „hotovo“ a „vybrané“ nemá pravidlo.**
Fajka pri položke je zelená, fajka „Všetko v košíku“ a odznak tašky vo farbe témy; vybraný čip (deň, 2 ks, 800 €)
je čierny, hlavné tlačidlo vo farbe témy. *Urobiť:* rozhodnúť raz – napr. „hotovo = zelená všade“, „vybrané = farba
témy“ – a zapísať do štýlov.

**A11Y-008 (P3) Obľúbený obchod sa líši len farbou hviezdy.**
Moje obchody: obľúbený = ružová plná hviezda, ostatné = čierna plná hviezda (ružová nie je ani vo farbách témy).
Kto horšie rozlišuje farby, rozdiel nevidí (WCAG 1.4.1). *Urobiť:* obľúbený = plná hviezda vo farbe témy, ostatné
= obrys hviezdy.

**UI-025 (P3) Dizajnové hodnoty sú definované, ale nepoužívajú sa.**
V štýloch je 38 rôznych veľkostí písma (13; 13,5; 14; 14,5; 15; 15,5 px…), 24 hrúbok (440–820), 61 rozostupov
písmen, 47 zaoblení, 257 tieňov, 34 vrstiev (z-index) a ~1 470 farieb zapísaných natvrdo mimo palety. Jednotlivo
neviditeľné, spolu dávajú „takmer rovnaké“ veľkosti a hrúbky na susedných kartách. *Urobiť (postupne, bez zmeny
vzhľadu):* stupnica písma 7 krokov (12/13/15/17/20/28/34), hrúbky 400/500/600/700/800, zaoblenia 8/12/16/22/28/pilulka,
pomenované vrstvy (obsah, lišta, panel, hláška, návod). Súvisí s FRONTEND-003.

### C. Stavy obrazoviek – načítanie, prázdno, chyba

**UI-026 (P2) Žiadne „kostry“ obrazoviek pri načítaní.**
Na 29 miestach (Výdavky – produkt, obchod, kategória; recept; varenie; párovanie…) sa pri prvom načítaní ukážu tri
bodky „Načítavam…“ na prázdnej ploche. Veľké appky ukazujú sivé obrysy budúcich kariet (skeleton) – obsah potom
„dosadne“ na svoje miesto a appka pôsobí rýchlejšie. Čiastočne to zachraňuje pamäť v telefóne (známe obrazovky sú
hneď). *Urobiť:* súčiastka `Skeleton` (riadok zoznamu, veľké číslo, graf, karta receptu) s jemným leskom, ktorý sa pri
„Obmedziť pohyb“ zastaví; použiť pri prvom načítaní.

**UX-010 (P2) Pomlčka „–“ namiesto sumy pôsobí ako chyba.**
Detail nákupu bez bločku: „SPOLU –“; zoznam bez položiek alebo so všetkým v košíku: „Odhad nákupu –“. *Urobiť:*
„Suma príde z bločku · odhad ~7 €“, pri prázdnom zozname číslo skryť a nechať len „pridaj položky dole“.

**UX-011 (P3) Chybové obrazovky sú každá iná.**
„Zoznam už neexistuje“ je vzor (ikona, vysvetlenie, tlačidlo „Na zoznamy“). „Recept sa nenašiel“ má len ikonu
a nadpis na prázdnej obrazovke – bez vysvetlenia a tlačidla. Neznáma adresa potichu skočí na Domov. Chyba načítania
(`ErrorState`) používa starý banner z Tailwindu. *Urobiť:* jedna súčiastka „stav“ v štýle mockupu (ikona, nadpis,
veta, hlavná akcia) pre prázdno, nenájdené a chybu.

**Súvisiace texty (P3, patrí k UX-011):** Bločky „0 bločkov · spolu 0,00 €“ hneď nad „Na kontrolu 12“ (súhrn zrejme nezapočíta
bločky na kontrolu, ale vyzerá to ako rozpor); Výdavky → Rok „▲ 1 617 € viac ako k 2. 12.“ – chýba „vlani“.

### D. Pohyb a animácie

**UI-027 (P3) Animácie nemajú spoločný rytmus.**
Štýly majú pripravené hodnoty (`--dur-1…5`, `--ease-out/in/spring`), ale 383 animácií má dĺžku zapísanú natvrdo
(217 používa premenné): spolu 86 rôznych dĺžok a 32 kriviek, z toho 12 rôznych „pružných“ prekmitov. Veľké štúdiá
majú „gramatiku pohybu“: drobnosť 100–150 ms, prvok 200–250 ms, panel/obrazovka 280–350 ms, oslava do ~1,2 s; tri
krivky (vstup, výstup, štandard) a jedna pružina. *Urobiť:* zapísať pravidlo do štýlov, natvrdo zapísané hodnoty
nahradiť premennými (vzhľad sa takmer nezmení, zjednotí sa „pocit“).

**UX-012 (P3) Koniec nákupu trvá ~3,5 s.**
Meranie snímkami: posledná fajka 0 s → zoznam sa rozostrí ~1,1 s → taška ~2,0 s → konečný stav ~3,4 s, tlačidlá
sa ešte dofarbujú. Ťuk animáciu preskočí, ale kto to nevie, čaká pri každom nákupe (2–3× týždenne). *Odporúčanie:*
celé do ~1,5 s (položky padnú do tašky naraz), dlhšia verzia len pri prvom nákupe. Rozhodnutie majiteľa (vybral návrh D).

**Nekonečné animácie (P4):** v štýloch je 74 nekonečných animácií (pulz karty živého nákupu, bežiaci text, lesk,
„dýchanie“). Pravidlo veľkých appiek: nekonečne sa hýbe len to, čo je naozaj živé (nákup práve beží, nahrávanie);
ozdoby zastanú po 2–3 opakovaniach. Overiť na iPhone, ktoré bežia na hlavných obrazovkách, a zvyšné obmedziť.

### E. Prístupnosť (VoiceOver, klávesnica)

**A11Y-007 (P2) Panely a dialógy nepresunú zameranie.**
Žiadny z troch panelov ani potvrdzovací dialóg, Pomocník a návod po otvorení nepresunie zameranie do seba, nedrží ho
vnútri a po zatvorení ho nevráti na tlačidlo, ktoré ho otvorilo; obsah za panelom nie je vypnutý (`inert`). S VoiceOverom
sa dá „zablúdiť“ za panel. *Urobiť (vzor ARIA APG – Dialog):* v jednotnom paneli (UI-020) – zameranie na nadpis pri
otvorení, `inert` na zvyšok appky, návrat zamerania pri zatvorení. Jedna oprava pokryje všetky panely.

**A11Y-009 (P3) Hlasový názov sa nezhoduje s viditeľným textom (axe, 37×).**
Stĺpce grafov majú názov „sep: 681 €“, hoci vidno „681“ a „sep“; bubliny častých vecí „Chlieb – ťukaním pridáš kusy“,
hoci vidno „Chlieb ~1,09 €“ (WCAG 2.5.3 – kto ovláda telefón hlasom, povie, čo vidí). *Urobiť:* názov začať viditeľným
textom („Chlieb, ~1,09 €“), nápovedu dať do popisu (`aria-describedby`).

**UX-013 (P3) Jediný systémový dialóg prehliadača.** Zlúčenie výrobkov (Výdavky → výrobok) sa pýta cez `window.confirm` –
sivé okno prehliadača s adresou stránky, úplne mimo vzhľadu appky. *Urobiť:* `ConfirmDialog` ako pri mazaní zoznamu.

### F. Typografia a čitateľnosť

**UI-028 (P2) Varenie: krok je stena hrubého písma.**
Text kroku má ~22 px tučne, riadkovanie ~1,25, biely na fotke; dlhý krok (1. krok sviečkovej) zaberá celú obrazovku
a končí pod tlačidlami. Profesionálne režimy varenia používajú stredne hrubé písmo (500), 20–22 px, riadkovanie 1,45–1,5,
odseky po vetách. *Urobiť:* hrúbka 500, riadkovanie 1,45, zvýraznené suroviny ostanú tučné vo farbe – tak vyniknú
(dnes je tučné všetko). Súvisí s otvoreným A11Y-004 (kontrast oranžovej na fotke).

**Menšie typografické body (P3):**
- Čas receptu „< 20 min“, „> 60 min“ – matematické znaky pôsobia technicky; zobraziť „do 20 min“ / „nad 60 min“
  (údaj v DB sa nemení, ide len o zobrazenie – rozhodnutie majiteľa vzhľadom na pravidlo „ako na stránke“).
- Alergény v pilulke sa zalomia na 2 riadky a pilulka (zaoblenie 99 px) sa zdeformuje – pri dlhom zozname zaoblený
  obdĺžnik alebo čip na každý alergén.
- 320 px (iPhone SE 1. gen.): popisy na lište sa dotýkajú („Recepty Výdavky“), zástupné texty sa odseknú („Napíš alebo
  nadiktuj polož“, „Hľadať jedlo alebo surc“) – kratšie texty alebo menšie písmo lišty pod 340 px.
- Plán týždňa → Bez dňa: názov receptu stlačený do 5 riadkov vedľa „Určiť deň“ – tlačidlo pod názov.
- Recepty → Naplánované: jediná karta je užšia ako ostatné (je to posuvný pás) – pri jednej karte na celú šírku.

### G. Tablet a počítač (P4)

Na 768 aj 1440 px je appka jeden stĺpec ~640 px v strede – čisté, bez chýb. Pre telefónovú appku stačí. Dvojstĺpcové
rozloženie (zoznamy vľavo, detail vpravo) dáva zmysel len ak má appka cieliť na iPad/počítač – teraz neodporúčam.

### H. Kód štýlov – aby sa kvalita dala udržať (FRONTEND-003, P3)

22 súborov štýlov (~430 kB) sa načíta naraz a výsledok závisí od poradia (neskorší prepíše skorší), 136× `!important`.
V generovanom `mockup.css` ostali štýly zrušených tém (`.w`, 177 pravidiel), `styles.css` a `design.css` sú vrstva
spred mockupu (z nej je aj hláška z UI-018). To je hlavná príčina nejednotností vyššie: každá oprava sa robí „navrch“.
*Urobiť postupne, bez zmeny vzhľadu:* (1) zmazať štýly zrušených tém; (2) hlášky, bannery a stavy presunúť do mockupu;
(3) zlúčiť malé súbory; cieľ < 250 kB. Po každom kroku preklikanie 10 vzhľadov × 36 obrazoviek = 0 nálezov.

---

## 4. Navrhovaný postup

| Etapa | Čo | Body | Náročnosť | Treba schválenie? |
|---|---|---|---|---|
| 1. Rýchle opravy | pomlčky „–“, chybová obrazovka receptu, `window.confirm`, hviezdy obchodov, hlasové názvy (axe), stlmené prepínače upozornení, texty súhrnov, 320 px lišta | UX-010, UX-011, UX-013, A11Y-008, A11Y-009, UX-009, UI-021 (časť „Späť“) | malá (≈ 1 deň) | nie – len oprava, vzhľad ostáva |
| 2. Notifikácie | nová hláška (náhľad → schválenie), rad hlášok, zbytočná hláška po vytvorení, pásik pripojenia, pravidlo pre bločky | UI-018, UX-006, UX-007, UI-019, UX-008 | stredná | **áno** – náhľad hlášky a pravidlo odznakov |
| 3. Jednotné súčiastky | jeden panel (+ zameranie pre VoiceOver), hlavičky, nadpisy sekcií, ikony, farba hotovo/vybrané | UI-020, A11Y-007, UI-021, UI-022, UI-023, UI-024 | väčšia | áno – nadpisy hlavných záložiek |
| 4. Pohyb a načítanie | kostry obrazoviek, gramatika pohybu, kratší koniec nákupu, varenie | UI-026, UI-027, UX-012, UI-028 | stredná | áno – koniec nákupu, varenie |
| 5. Upratanie štýlov | mŕtve štýly, stupnica písma a zaoblení, menej `!important` | UI-025, FRONTEND-003 | väčšia, nevidno ju | nie |

Každá etapa: `npm run check`, preklikanie 10 vzhľadov, panely, tok nákupu a pridávania, nasadenie do testovacej appky
a vyskúšanie majiteľom na iPhone. Väčšie zmeny vzhľadu najprv ako náhľad v `prototyp/`.

### Stav realizácie (2. 12. 2026)

**Etapa 1 – hotová, v testovacej appke** (commit `97833af`, vetva `design/v2-mobile-redesign`), vzhľad sa nemenil:

| Bod | Čo sa zmenilo |
|---|---|
| UX-010 | Namiesto „–“ veta alebo odhad: v detaile nákupu „Odhad ~6 €“, „Suma príde z bločku“ či „Suma nie je známa“; na karte odhadu „Všetko je v košíku“ alebo „Cena zatiaľ neznáma“ |
| UX-011 | Chybová obrazovka v dizajne appky (ikona, text, Skúsiť znova / Prihlásiť sa); „Recept sa nenašiel“ s cestou späť aj na detaile; súhrny so zmyslom („December: 0 bločkov · spolu 0,00 €“, „viac ako vlani k 2. 12.“) |
| UX-013 | Zlúčenie výrobkov sa pýta dialógom appky, nie oknom prehliadača |
| A11Y-008 | Obľúbený obchod: plná hviezda vo farbe témy, ostatné len obrys |
| A11Y-009 | Hlasové názvy sa zhodujú s viditeľným textom – axe 37× → 0 |
| UX-009 | **Inak, než navrhoval audit:** prepínače sa nestlmia, lebo ovládajú aj oznámenia vnútri appky, nielen v telefóne – stlmenie by klamalo. Text pod nimi povie, že kým upozornenia do telefónu nie sú zapnuté, voľby platia pre upozornenia v otvorenej appke. |
| UI-021 (časť) | Lišta a prepínače sa zmestia aj na 320 px; tlačidlo „Späť“ z Nastavení vedie na záložku, z ktorej človek prišiel |

Vedome nespravené: hlavičky Párovania a Hľadania (patria do etapy 3, UI-021) a stránka 404 (appka je z plochy
telefónu, adresu nikto nepíše – neznáma adresa ostáva presmerovaná na Domov).

Pri kontrole náhľadu sa našla aj stará chyba varenia (commit `c7f1d80`, tiež v testovacej appke): čip suroviny bez
množstva ukazoval „0 undefined“ a čipy pri kroku brali množstvo z inej časti receptu (krok plnky ukazoval soľ do cesta) –
FUNCTIONAL-003.

**Schválené návrhy – v testovacej appke** (rozhodnutie majiteľa 2. 12.: „všetky okrem čísla 3“). Porovnanie Pred/Po
so snímkami: https://claude.ai/artifact/Fe6xP4xwwH7cY4rtW8khky. Každý návrh je samostatný commit vo vetve
`design/v2-mobile-redesign` (v náhľadovej vetve pôvodne `f0c9a5c`–`37998a5`):

| Návrh | Commit | Čo sa zmenilo |
|---|---|---|
| UI-018, UX-007, UX-006 | `d3b42e9` | Hláška v sklenenom štýle s ikonou (úspech/info/chyba); hlášky sa radia, chyba predbehne; po vytvorení zoznamu žiadna hláška |
| UX-008 | `762840f` | Odznak len za nové chýbajúce bločky (7 dní); v Histórii sivý text namiesto červených štítkov; všade rovnaké číslo |
| UX-012 | `568138c` | Koniec nákupu ~1,5 s namiesto ~3,3 s |
| UI-028 | `5957945` | Varenie: väčšie písmo, nie tučné, voľnejšie riadky; suroviny ostávajú len farebné (pokyn 29. 11.) |
| UI-026 | `3ba09ea` | Pri pomalom načítaní kostra obrazovky namiesto troch bodiek |

**Zamietnuté:** veľký nadpis na hlavných záložkách (UI-021, náhľad `12cdc1e`) – platí pokyn z 30. 11., názov je len
v spodnej lište. V náhľadovej vetve vrátené (`3b682cc`) a tá je zlúčená s testovacou (má celý jej kód).

### Rozhodnutia pre majiteľa
1. ~~Veľký nadpis na hlavných záložkách~~ – 2. 12. zamietnuté.
2. ~~Nová hláška~~ – 2. 12. schválený variant tmavé sklo s ikonou.
3. ~~Chýbajúce bločky~~ – 2. 12. schválené: odznak za 7 dní, sivý text v Histórii.
4. ~~Koniec nákupu ~1,5 s a písmo varenia~~ – 2. 12. schválené.
5. Čas receptu zobrazovať slovami („do 20 min“)? – otvorené.
6. Čipy surovín pri varení podľa množstiev v texte (FUNCTIONAL-004)? – otvorené.

---

## 5. Ako sa kontrolovalo (a čo sa neoverilo)

Testovacia appka, testovací účet (len testovacia DB), Chromium s veľkosťou telefónu:
- `testy/audit-ui.cjs` – 36 obrazoviek pri 390×844, 320×568 a 1440×900 (Jantár svetlá), axe-core pri 390 px:
  0 nálezov rozloženia, 0 malých ťukacích plôch, axe len `label-content-name-mismatch` (37×).
- `testy/panely.cjs` – 8 panelov svetlý aj tmavý režim: 0 nálezov; `testy/nakup.cjs` 10/10; `testy/pridavanie.cjs` 13/13.
- Vlastný skript (scratchpad, `stavy.cjs`): prihlásenie svetlé/tmavé a s chybou, bez signálu, potvrdenie mazania,
  hlášky, prechod záložky a do detailu, otvorenie panela, odškrtnutie, „Ukončiť nákup?“ a taška snímané po 60–150 ms,
  chybové obrazovky, tablet 768 a počítač 1440 px; 0 chýb JS.
- Ďalšie témy: Smaragd tmavá, Grafit svetlá, Indigo tmavá × 6 obrazoviek: 0 nálezov.
- Rozbor kódu: 22 súborov štýlov (počty veľkostí, farieb, animácií), zdieľané súčiastky a ich použitie.

Etapa 1 na nasadenej testovacej appke (2. 12.): vlastná kontrola 24/24, `preklikanie.cjs` 10 vzhľadov × 36 obrazoviek
0 nálezov, `audit-ui.cjs` 11 veľkostí × 36 obrazoviek 0 nálezov (aj axe), panely svetlé aj tmavé 0, nákup 10/10,
pridávanie 13/13. Náhľad lokálne (build staging): `nahlad.cjs` – hláška, rad hlášok, chyba, nadpisy, História,
časová os konca nákupu (otvorí sa ~0,5 s, tlačidlá ~1,5 s po poslednej položke), písmo varenia, kostry pri
oneskorených dátach; `npm run check` 510 testov.

Schválené návrhy na nasadenej testovacej appke (2. 12. popoludní): `nahlad.cjs` – všetkých 14 kontrol schválených
návrhov OK (hláška info aj chyba, rad hlášok, Domov = História 63 = 63, bez hlášky po vytvorení zoznamu, koniec nákupu
1,5 s, písmo varenia 500/1,40, čipy bez „undefined“, kostry, 0 chýb JS; kontroly veľkých nadpisov vynechané – zamietnuté);
hláška a kostra v témach Jantár, Smaragd a Indigo tmavá a Grafit svetlá; `preklikanie.cjs` 10 vzhľadov × 36 obrazoviek
0 nálezov; `audit-ui.cjs` 11 veľkostí × 36 obrazoviek, axe 0 (jeden nález „obchody“ pri 360 px bola jednorazová chyba
siete 404, 3 opakovania bez chyby); panely svetlé aj tmavé 0; nákup 10/10; pridávanie 14/14 (verzia testu z `39da19f` –
paralelná úprava bublín „Často kupuješ“; starý test hlásil chybu len preto, že čítal číslo bubliny po starom).

**Neoverené:** Safari na skutočnom iPhone (iné písmo – SF Pro namiesto Inter, iný rozmazaný podklad), plynulosť
60 snímok/s na telefóne (posudzované zo sekvencií snímok), VoiceOver naživo, Android. Testy pridali do testovacej
domácnosti ukončené nákupy („Tok nákupu 12-02 …“, „Audit dizajnu 08:00“) – preto tam teraz „Chýba 63 bločkov“.
