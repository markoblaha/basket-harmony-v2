/**
 * Všeobecné názvy („korenie“, „syr“, „ryba“), pri ktorých sa appka po pridaní opýta, čo presne chceš. Poradie = čo sa
 * v bežnej domácnosti kupuje najčastejšie (prvá možnosť); čo domácnosť naozaj kupuje, má prednosť (optionsFor).
 * Možnosti sú názvy druhov z mapy cien (tools/ceny/druhy.txt), aby mali hneď cenu – stráži to generalKinds.test.ts.
 * Sem patria len slová, pod ktorými je v obchode viac naozaj rôznych vecí, ktoré sa dajú zameniť. „Maslo“ tu nie je: sám názov stačí
 * a na značky sa appka začne pýtať, keď ich domácnosť kupuje viac.
 */
import { FOODS } from "@/features/recipes/foods";
import { guessCategory } from "@/lib/categories";
import { norm, resolveName, typedWords, wordScore, type ItemCatalog } from "./itemCatalog";
import { itemKey } from "./qty";

type General = { names: string[]; kinds: string[] };
const g = (names: string, kinds: string): General => ({ names: names.split(", "), kinds: kinds.split(", ") });

export const GENERAL: General[] = [
  g("korenie, koreniny, koreninu", "Mleté čierne korenie, Celé čierne korenie, Sladká paprika, Biele korenie, Grilovacie korenie, Korenie na kurča, Celá rasca, Mletá rasca, Sušený majorán, Sušené oregano, Bobkový list, Celé nové korenie, Údená paprika, Mletá štipľavá paprika, Chilli, Mletá škorica, Sušený cesnak, Kari korenie, Farebné korenie, Zelené korenie, Kajenské korenie, Muškátový orech, Mletý zázvor, Klinčeky, Kurkuma, Provensálske bylinky, Korenie na guláš, Korenie na mleté mäso, Korenie na zemiaky, Korenie na ryby, Korenie na pizzu, Korenie na gyros, Korenie na steaky"),
  // ten istý názov v inom tvare je iný výrobok: celé ≠ mleté, čerstvé ≠ sušené, solené ≠ nesolené
  g("čierne korenie", "Mleté čierne korenie, Celé čierne korenie, Mlynček na korenie"),
  g("nové korenie", "Celé nové korenie, Mleté nové korenie"),
  g("rasca", "Celá rasca, Mletá rasca, Drvená rasca"),
  g("škorica", "Mletá škorica, Celá škorica"),
  g("mak", "Mletý mak, Celý mak"),
  g("zázvor", "Čerstvý zázvor, Mletý zázvor, Nakladaný zázvor"),
  g("petržlen", "Petržlenová vňať, Petržlen koreň, Sušená petržlenová vňať"),
  g("bazalka", "Čerstvá bazalka, Sušená bazalka"),
  g("tymian, tymián", "Sušený tymian, Čerstvý tymian"),
  g("oregano", "Sušené oregano, Čerstvé oregano"),
  g("majorán, majoránka", "Sušený majorán, Čerstvý majorán"),
  g("rozmarín", "Čerstvý rozmarín, Sušený rozmarín"),
  g("koriander", "Čerstvý koriander, Sušený koriander"),
  g("kôpor", "Čerstvý kôpor, Sušený kôpor"),
  g("pažítka", "Čerstvá pažítka, Sušená pažítka"),
  g("kešu", "Kešu natural, Solené kešu"),
  g("arašidy", "Solené arašidy, Nesolené arašidy"),
  g("pistácie", "Solené pistácie, Nesolené pistácie"),
  g("bylinky, bylinka, sušené bylinky", "Bazalka, Petržlenová vňať, Pažítka, Kôpor, Mäta, Rozmarín, Tymian, Oregano, Majorán, Koriander, Šalvia, Medvedí cesnak, Ligurček, Talianske bylinky, Provensálske bylinky"),
  g("syr, syry", "Eidam, Gouda, Strúhaný syr, Mozzarella, Parmezán, Plátkový syr, Tavený syr, Krémový syr, Encián, Balkánsky syr, Feta, Údený syr, Parenica, Ementál, Čedar, Plesňový syr, Brie, Bryndza, Cottage cheese, Ricotta, Kozí syr, Halloumi, Toastový syr, Vegánsky syr"),
  g("mäso, mäsko", "Kuracie prsia, Mleté mäso, Bravčová krkovička, Bravčové karé, Bravčové pliecko, Kuracie stehná, Hovädzie mäso, Bravčová panenka, Morčacie prsia, Bravčový bôčik, Kuracie krídla, Bravčové stehno, Hovädzie na guláš, Bravčové rebrá, Teľacie mäso, Kačica, Králik, Jahňacie mäso"),
  g("mleté, mleté mäsko", "Mleté mäso, Mleté hovädzie mäso, Mleté bravčové mäso, Mleté morčacie mäso"),
  g("kuracie, kuracie mäso, kura, hydina", "Kuracie prsia, Kuracie stehná, Kurča, Kuracie krídla, Horné kuracie stehná, Kuracie stehenné rezne, Kuracia pečeň, Morčacie prsia"),
  g("bravčové, bravčové mäso", "Bravčová krkovička, Bravčové karé, Bravčové pliecko, Bravčová panenka, Bravčový bôčik, Bravčové rebrá, Bravčové stehno, Bravčové koleno"),
  g("hovädzie", "Hovädzie mäso, Hovädzie na guláš, Mleté hovädzie mäso, Hovädzia roštenka, Hovädzia sviečkovica, Hovädzie predné, Hovädzia kližka, Hovädzí steak"),
  g("ryba, ryby, rybie filé, rybičky", "Losos, Treska, Pstruh, Rybie prsty, Tuniak v konzerve, Mrazená ryba, Pangasius, Makrela, Údený losos, Údená makrela, Kapor, Zubáč, Pražma, Sardinky, Sleď"),
  g("ovocie", "Banány, Jablká, Mandarínky, Pomaranče, Citróny, Hrozno, Hrušky, Kivi, Jahody, Čučoriedky, Maliny, Mango, Avokádo, Ananás, Grapefruit, Limetky, Melón, Broskyne, Nektárinky, Slivky, Granátové jablko"),
  g("zelenina", "Paradajky, Uhorka, Paprika, Mrkva, Cibuľa, Zemiaky, Šalát, Cesnak, Brokolica, Karfiol, Cuketa, Šampiňóny, Kapusta, Petržlen, Zeler, Pór, Reďkovky, Baklažán, Špenát, Tekvica, Batat, Mrazená zelenina"),
  g("šalát, šaláty, hlávkový šalát", "Ľadový šalát, Rímsky šalát, Rukola, Poľníček, Šalátová zmes, Zemiakový šalát, Parížsky šalát"),
  g("pečivo", "Rožok, Žemľa, Chlieb, Bageta, Kaiserka, Celozrnný rožok, Toastový chlieb, Croissant, Vianočka, Pagáč, Ciabatta, Tortilla, Hamburgerové žemle"),
  g("sladké pečivo, koláče, zákusky", "Croissant, Koláč, Šiška, Muffin, Závin, Vianočka, Torta"),
  g("múka", "Hladká múka, Polohrubá múka, Hrubá múka, Chlebová múka, Špaldová múka, Celozrnná múka, Ražná múka, Bezlepková múka"),
  g("cukor", "Kryštálový cukor, Práškový cukor, Krupicový cukor, Hnedý cukor, Vanilkový cukor, Kockový cukor"),
  g("ryža", "Dlhozrnná ryža, Basmati ryža, Jazmínová ryža, Guľatozrnná ryža, Parboiled ryža, Rizoto ryža, Sushi ryža, Ryža vo varných vreckách, Hnedá ryža"),
  g("cestoviny, cestovina", "Špagety, Penne, Špirály, Kolienka, Farfalle, Tagliatelle, Fliačky, Niťovky, Slíže, Lasagne, Tarhoňa, Gnocchi, Čerstvé cestoviny, Ravioli, Celozrnné cestoviny, Bezlepkové cestoviny"),
  g("olej", "Slnečnicový olej, Olivový olej, Repkový olej, Kokosový olej, Olej na vyprážanie, Sezamový olej, Tekvicový olej, Ľanový olej, Olej v spreji"),
  g("ocot", "Jablčný ocot, Balzamikový ocot, Vínny ocot, Ryžový ocot"),
  g("omáčka, omáčky", "Kečup, Paradajková omáčka, Sójová omáčka, Tatárska omáčka, BBQ omáčka, Chilli omáčka, Sladká chilli omáčka, Bolonská omáčka, Worcesterová omáčka, Teriyaki omáčka, Rybia omáčka, Ustricová omáčka, Holandská omáčka, Sriracha, Tabasco"),
  g("horčica", "Plnotučná horčica, Kremžská horčica, Dijonská horčica, Hrubozrnná horčica"),
  g("strukoviny, fazuľa, fazule", "Červená fazuľa, Biela fazuľa, Šošovica, Cícer, Červená šošovica, Farebná fazuľa, Hrach"),
  g("konzerva, konzervy", "Kukurica v konzerve, Červená fazuľa, Tuniak v konzerve, Krájané paradajky, Hrášok s mrkvou, Ananás v konzerve, Cícer v konzerve"),
  g("polievka, polievky", "Instantná polievka, Čínska polievka, Chladená polievka"),
  g("jogurt, jogurty", "Biely jogurt, Ochutený jogurt, Grécky jogurt, Skyr, Jogurtový nápoj, Sójový jogurt"),
  g("šunka", "Bravčová šunka, Kuracia šunka, Detská šunka, Hovädzia šunka, Prosciutto, Serrano šunka"),
  g("saláma, salámy, údeniny, nárez", "Nitran, Malokarpatská saláma, Uherák, Šunková saláma, Suchý salám, Chorizo, Mortadella, Bravčová šunka, Slanina"),
  g("klobása, klobásy", "Suchá klobása, Grilovacia klobása, Kabanos, Chorizo"),
  g("párky", "Viedenské párky, Kuracie párky, Detské párky"),
  g("nátierka, nátierky, pomazánka", "Krémový syr, Bryndza, Paštéta, Hummus, Vajíčková nátierka, Cesnaková nátierka, Rybacia nátierka, Nutella"),
  g("orechy, oriešky, orešky", "Vlašské orechy, Mandle, Lieskové orechy, Kešu, Arašidy, Pistácie, Pekanové orechy, Zmes orechov"),
  g("semienka, semiačka", "Slnečnicové semienka, Tekvicové semienka, Chia semienka, Ľanové semienka, Sezam, Mak"),
  g("sušené ovocie", "Hrozienka, Datle, Sušené slivky, Sušené marhule, Sušené brusnice, Figy, Sušený banán"),
  g("džem, lekvár, džemy, marmeláda", "Jahodový džem, Marhuľový džem, Slivkový lekvár, Malinový džem, Čučoriedkový džem, Višňový džem, Šípkový lekvár"),
  g("cereálie, müsli, vločky", "Ovsené vločky, Müsli, Cereálie, Kukuričné lupienky, Granola, Ovsená kaša"),
  g("huby, hríby", "Šampiňóny, Hliva, Huby shiitake, Sušené huby, Mrazené huby"),
  g("čaj, čaje", "Čierny čaj, Zelený čaj, Ovocný čaj, Bylinkový čaj"),
  g("káva", "Zrnková káva, Mletá káva, Instantná káva, Kávové kapsuly, Cappuccino, Bezkofeínová káva"),
  g("nápoj, nápoje, pitie", "Minerálka, Cola, Džús, Sirup, Ľadový čaj, Limonáda, Energetický nápoj, Pivo"),
  g("džús, džúsy", "Pomarančový džús, Jablkový džús, Multivitamínový džús, Ananásový džús, Nektár"),
  g("voda, vody", "Neperlivá voda, Minerálka, Pramenitá voda, Ochutená minerálka"),
  g("limonáda, malinovka, sladený nápoj", "Cola, Kofola, Sprite, Fanta, Vinea, Tonic, Ľadový čaj"),
  g("víno", "Biele víno, Červené víno, Ružové víno, Šumivé víno, Prosecco, Šampanské, Portské víno, Nealkoholické víno"),
  g("alkohol, tvrdý alkohol", "Pivo, Biele víno, Červené víno, Vodka, Rum, Gin, Whisky, Slivovica, Borovička, Hruškovica, Brandy, Tequila, Prosecco, Aperol"),
  g("čokoláda, čokolády", "Mliečna čokoláda, Horká čokoláda, Biela čokoláda, Čokoládová tyčinka, Bonboniéra"),
  g("sladkosti, sladké, niečo sladké", "Mliečna čokoláda, Keksy, Horalky, Cukríky, Želé cukríky, Oplátky, Čokoládová tyčinka, Zmrzlina"),
  g("slané, slaný snack, snack, snacky", "Čipsy, Chrumky, Krekry, Popcorn, Praclíky, Solené arašidy, Tyčinky"),
  g("drogéria", "Toaletný papier, Prací gél, Prostriedok na riad, Tablety do umývačky, Šampón, Sprchový gél, Zubná pasta, Tekuté mydlo"),
  g("čistiaci prostriedok, čistič, čistiace prostriedky", "Univerzálny čistič, WC čistič, Čistič na podlahy, Čistič na okná, Čistič kuchyne, Savo"),
  g("mydlo", "Tekuté mydlo, Tuhé mydlo"),
  g("vrecká, vrecia, sáčky", "Vrecia na odpad, Mikroténové vrecká"),
  g("krmivo, žrádlo", "Granule pre psa, Konzerva pre psa, Granule pre mačku, Kapsičky pre mačky, Konzerva pre mačku"),
  g("smotana, smotany", "Smotana na varenie, Kyslá smotana, Smotana na šľahanie, Smotana do kávy, Šľahačka v spreji, Rastlinná smotana, Sójová smotana, Kokosová smotana"),
  g("mlieko, mliečko", "Polotučné mlieko, Plnotučné mlieko, Čerstvé mlieko, Trvanlivé mlieko, Bezlaktózové mlieko, Ovsené mlieko, Mandľový nápoj, Sójový nápoj, Ryžový nápoj, Kokosové mlieko, Kozie mlieko, Kondenzované mlieko"),
  g("rastlinné mlieko, rastlinný nápoj", "Ovsené mlieko, Mandľový nápoj, Sójový nápoj, Ryžový nápoj, Kokosový nápoj"),
  g("tvaroh", "Hrudkovitý tvaroh, Odtučnený tvaroh, Cottage cheese, Ricotta, Mascarpone"),
  g("tuk, tuky", "Maslo, Margarín, Tuk na pečenie, Bravčová masť, Ghí, Nátierkové maslo"),
  g("chlieb, chleba", "Pšenično-ražný chlieb, Toastový chlieb, Tmavý chlieb, Veka, Bezlepkový chlieb, Proteínový chlieb, Pita chlieb, Knäckebrot"),
  g("soľ", "Kuchynská soľ, Morská soľ, Himalájska soľ, Hrubozrnná soľ, Soľ do umývačky"),
  g("paprika, papriky", "Červená paprika, Biela paprika, Zelená paprika, Žltá paprika, Štipľavá paprička, Sladká paprika, Údená paprika, Zavárané papriky"),
  g("paradajky, paradajka, rajčiny", "Čerstvé paradajky, Cherry paradajky, Krájané paradajky, Lúpané paradajky, Passata, Sušené paradajky"),
  g("cibuľa", "Žltá cibuľa, Červená cibuľa, Jarná cibuľka, Šalotka, Pražená cibuľa, Sušená cibuľa"),
  g("zemiaky, krumple", "Konzumné zemiaky, Nové zemiaky, Batat, Lúpané zemiaky, Americké zemiaky, Hranolky"),
  g("uhorka, uhorky", "Šalátová uhorka, Mini uhorky, Kyslé uhorky"),
  g("kapusta", "Kyslá kapusta, Biela kapusta, Červená kapusta, Čínska kapusta, Špicatá kapusta, Kel, Sterilizovaná červená kapusta"),
  g("tekvica", "Hokkaido, Maslová tekvica, Špagetová tekvica"),
  g("hrozno", "Biele hrozno, Červené hrozno, Hrozienka"),
  g("melón", "Melón červený, Žltý melón"),
  g("maliny", "Čerstvé maliny, Mrazené maliny, Lyofilizované maliny"),
  g("hrášok", "Mrazený hrášok, Sterilizovaný hrášok, Cukrový hrášok, Hrášok s mrkvou"),
  g("kukurica", "Kukurica v konzerve, Mrazená kukurica, Kukuričný klas"),
  g("špenát", "Mrazený špenát, Listový špenát"),
  g("cvikla", "Sterilizovaná cvikla, Červená repa, Predvarená cvikla"),
  g("cícer", "Cícer v konzerve, Suchý cícer"),
  g("šošovica", "Hnedá šošovica, Červená šošovica, Šošovica v konzerve"),
  g("losos", "Čerstvý losos, Údený losos, Losos v konzerve"),
  g("tuniak", "Tuniak v konzerve, Tuniakový steak, Tuniakový šalát"),
  g("pečeň, pečienka, pečienky", "Kuracia pečeň, Bravčová pečienka, Teľacia pečeň"),
  g("kačica, kačacie", "Celá kačica, Kačacie prsia, Kačacie stehno"),
  g("morčacie, morka, morčacie mäso", "Morčacie prsia, Morčacie stehno, Mleté morčacie mäso, Morčacie krídla"),
  g("steak, steaky", "Hovädzí steak, Rib eye steak, Tuniakový steak"),
  g("slanina", "Anglická slanina, Oravská slanina, Pancetta"),
  g("masť", "Bravčová masť, Kačacia masť, Husacia masť"),
  g("knedľa, knedle", "Kysnutá knedľa, Parená knedľa, Karlovarská knedľa, Slivkové knedle, Ovocné knedle"),
  g("rezance", "Niťovky, Vaječné rezance, Ryžové rezance, Udon rezance, Ramen rezance"),
  g("cesto", "Lístkové cesto, Cesto na pizzu, Linecké cesto, Zemiakové cesto, Mrazené lístkové cesto"),
  g("droždie, kvasnice", "Čerstvé droždie, Sušené droždie"),
  g("puding", "Vanilkový puding, Čokoládový puding, Karamelový puding, Proteínový puding"),
  g("kaša", "Ovsená kaša, Ryžová kaša, Mliečna krupica, Mliečna ryža, Detská kaša"),
  g("kompót, kompóty", "Broskyne v kompóte, Ananás v konzerve, Ovocný kokteil, Mandarínky v kompóte, Hrušky v kompóte, Marhule v kompóte, Jahodový kompót, Višňový kompót, Čerešňový kompót, Slivkový kompót, Jablkový kompót"),
  g("tofu", "Tofu natural, Údené tofu"),
  g("sirup, sirupy", "Ovocný sirup, Bazový sirup, Javorový sirup, Agávový sirup, Datľový sirup"),
  g("tyčinky, tyčinka", "Slané tyčinky, Čokoládová tyčinka, Müsli tyčinka, Proteínová tyčinka"),
  g("zmrzlina, zmrzliny", "Zmrzlina vo vaničke, Nanuk, Kornútok"),
  g("pivo, pivá, pivko", "Pilsner Urquell, Zlatý Bažant, Radegast, Šariš, Corgoň, Velkopopovický Kozel, Staropramen, Krušovice, Heineken, Budweiser Budvar, Gambrinus, Urpiner, Smädný mních, Nealkoholické pivo, Radler, Tmavé pivo"),
  g("nealko", "Nealkoholické pivo, Radler, Nealkoholické víno, Cola, Kofola, Minerálka, Džús"),
  g("prací prostriedok, prášok na pranie, pranie", "Prací gél, Prací prášok, Gélové kapsuly na pranie, Aviváž, Odstraňovač škvŕn"),
  g("umývačka, do umývačky", "Tablety do umývačky, Soľ do umývačky, Leštidlo do umývačky"),
  g("vložky", "Hygienické vložky, Slipové vložky, Tampóny"),
  g("utierky", "Kuchynské utierky, Vlhčené utierky, Handričky"),
  g("papier", "Toaletný papier, Papier na pečenie, Kuchynské utierky, Vlhčený toaletný papier"),
  g("fólia", "Potravinová fólia, Alobal"),
  g("granule", "Granule pre psa, Granule pre mačku"),
];

let index: Map<string, General> | null = null;
/** Všeobecný názov? „Korenie“ áno, „čierne korenie“ nie – porovnáva sa celý názov. */
export function generalOf(name: string): General | null {
  index ??= new Map(GENERAL.flatMap((x) => x.names.map((n) => [norm(n), x] as const)));
  return index.get(norm(name)) ?? null;
}

/** Kúpené pred 90 dňami váži polovicu: appka sa preučí na to, čo domácnosť kupuje teraz. */
const HALF_LIFE = 90;
/** Odškrtnutý nákup v zozname je slabší dôkaz než bloček, ale učí aj domácnosť bez bločkov. */
const LIST_WEIGHT = 0.5;
const MAX_BOUGHT = 10;
/** Zvyk = kúpené aspoň v toľkých rôznych dňoch. Jeden nákup kurkumy ju nesmie dať pred čierne korenie. */
const HABIT_DAYS = 2;

/** bought = domácnosť to naozaj opakovane kupuje; také možnosti idú prvé, ostatné ostávajú podľa bežnosti. */
export type KindOption = { name: string; categoryId: string | null; bought: boolean };
/** Vlastné položky zoznamov (nie z receptov) kúpené v aspoň dvoch rôznych dňoch (bought_names v DB). */
type Listed = { name: string; days: number; category_id: string };

/** Slová druhu sú všetky v názve a názov sa ním začína („Káva zrnková“ je zrnková káva, „Nátierka s pažítkou“ nie je pažítka). */
function isKind(kind: string[], text: string): boolean {
  const ws = typedWords(text);
  return !!ws.length && kind.every((k) => ws.some((w) => wordScore(k, w) > 0)) && kind.some((k) => wordScore(k, ws[0]!) > 0);
}

/**
 * Možnosti k napísanému názvu. Najprv to, čo domácnosť opakovane kupuje (bločky a odškrtnuté položky, novšie váži viac) –
 * pri značkovom tovare značky („pivo“ → Radegast, Kozel…), potom bežné druhy. Názov, ktorý v GENERAL nie je, sa
 * pýta až vtedy, keď domácnosť kupuje aspoň dva jeho druhy alebo značky. Prázdne pole = netreba sa pýtať.
 */
export function optionsFor(name: string, catalog: ItemCatalog | undefined, listed: Listed[] = [], now = Date.now()): KindOption[] {
  const gen = generalOf(name);
  const known = gen ? null : catalog ? resolveName(catalog, name) : null;
  if (!gen && known?.level !== "general") return [];
  const ws = typedWords(name);
  const self = itemKey(name);
  const fixed = (gen?.kinds ?? []).map((k) => ({ name: k, key: itemKey(k), ws: typedWords(k), categoryId: categoryOf(k, catalog) }));
  // „mlieko“ nie je telové mlieko: berú sa len kategórie ponúkaných druhov
  const cats = new Set(gen ? fixed.map((f) => f.categoryId) : [known!.category]);
  const says = (text: string) => ws.length > 0 && ws.every((w) => typedWords(text).some((x) => wordScore(w, x) > 0));
  const score = new Map<string, number>();
  const habit = new Set<string>();
  const days = new Map<string, Set<string>>();
  const own = new Map<string, { name: string; categoryId: string | null }>();
  const add = (label: string, categoryId: string | null, n: number) => {
    const key = itemKey(label);
    if (key === self || !(n > 0)) return;
    if (!fixed.some((f) => f.key === key) && !own.has(key)) own.set(key, { name: label, categoryId });
    score.set(key, (score.get(key) ?? 0) + n);
  };

  // značky sa ponúkajú tam, kde rozhodujú (pivo, maslo); pri korení je dôležitý druh, nie výrobca
  const branded = !gen || gen.names.includes("pivo");
  const seen = (label: string, p: { buys: { d: string }[] }) => {
    const key = itemKey(label);
    const set = days.get(key) ?? new Set<string>();
    for (const b of p.buys) set.add(b.d.slice(0, 10));
    days.set(key, set);
    if (set.size >= HABIT_DAYS) habit.add(key);
  };
  const products = catalog?.products ?? [];
  // značka, ktorá sama povie, čo to je: všetky jej výrobky domácnosti sú táto vec (Radegast = pivo, K-Classic nie)
  const brandOk = new Map<string, boolean>();
  for (const p of products) if (p.brand) brandOk.set(norm(p.brand), (brandOk.get(norm(p.brand)) ?? true) && says(p.kind || p.name));
  for (const p of products) {
    const n = p.buys.reduce((a, b) => a + 0.5 ** (Math.max(0, now - Date.parse(b.d)) / 86_400_000 / HALF_LIFE), 0);
    if (!n || !cats.has(p.category_id)) continue;
    const hit = fixed.filter((f) => isKind(f.ws, p.name) || (p.kind && isKind(f.ws, p.kind))).sort((a, b) => b.ws.length - a.ws.length)[0];
    const brand = p.brand && brandOk.get(norm(p.brand)) && (branded || !hit) ? p.brand : null;
    if (brand) {
      add(brand, p.category_id, n);
      habit.add(itemKey(brand));
    }
    if (hit) {
      add(hit.name, hit.categoryId, n);
      seen(hit.name, p);
    } else if (!brand && says(p.kind || p.name)) {
      const plain = typedWords(p.name).length <= ws.length;
      const label = plain && p.brand ? `${p.brand} ${name.trim().toLowerCase()}` : p.name;
      add(label, p.category_id, n);
      seen(label, p);
      if (!gen) habit.add(itemKey(label));
    }
  }
  for (const x of listed) {
    if (x.days < HABIT_DAYS) continue;
    // „čierne korenie celé“ = „celé čierne korenie“: tie isté slová v inom poradí
    const same = fixed.find((f) => f.ws.length === typedWords(x.name).length && isKind(f.ws, x.name));
    if (same || own.has(itemKey(x.name)) || (cats.has(x.category_id) && says(x.name))) {
      add(same?.name ?? x.name, x.category_id, x.days * LIST_WEIGHT);
      habit.add(itemKey(same?.name ?? x.name));
    }
  }

  const bought = [...own.entries()].map(([key, o]) => ({ ...o, key, i: fixed.length }));
  const rows = [...bought, ...fixed.map((f, i) => ({ name: f.name, categoryId: f.categoryId, key: f.key, i }))]
    .map((x) => ({ ...x, n: habit.has(x.key) ? (score.get(x.key) ?? 0) : 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i);
  const mine = rows.filter((x) => x.n > 0);
  if (!gen && mine.length < 2) return [];
  const top = new Set(mine.slice(0, MAX_BOUGHT));
  return rows.filter((x) => x.i < fixed.length || top.has(x) || x.n === 0).map((x) => ({ name: x.name, categoryId: x.categoryId, bought: x.n > 0 }));
}

/** Kategória druhu z mapy cien (ponúkaný druh domácnosť ešte nemusela kupovať). */
function categoryOf(name: string, catalog: ItemCatalog | undefined): string | null {
  const own = [...(catalog?.kinds ?? []), ...(catalog?.names ?? [])].find((x) => itemKey(x.label) === itemKey(name));
  const k = own ? null : catalog?.shop?.find((x) => x.names.includes(name));
  const guess = guessCategory(name); // bez mapy cien (nenačítala sa) aspoň odhad podľa názvu
  return own?.category ?? k?.category ?? (k?.food ? (FOODS[k.food]?.cat ?? null) : null) ?? (guess === "other" ? null : guess);
}
