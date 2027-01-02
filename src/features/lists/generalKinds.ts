/**
 * Všeobecné názvy („korenie“, „syr“, „ryba“), pri ktorých sa appka po pridaní opýta, čo presne chceš. Poradie = čo sa
 * v bežnej domácnosti kupuje najčastejšie (prvá možnosť); čo domácnosť naozaj kupuje, má prednosť (rankKinds).
 * Možnosti sú názvy druhov z mapy cien (tools/ceny/druhy.txt), aby mali hneď cenu – stráži to generalKinds.test.ts.
 * Sem patria len slová, pod ktorými je v obchode viac naozaj rôznych vecí – „maslo“ či „mlieko“ sa nepýtajú.
 */
import { FOODS } from "@/features/recipes/foods";
import { norm, type ItemCatalog } from "./itemCatalog";
import { itemKey } from "./qty";

type General = { names: string[]; kinds: string[] };
const g = (names: string, kinds: string): General => ({ names: names.split(", "), kinds: kinds.split(", ") });

export const GENERAL: General[] = [
  g("korenie, koreniny, koreninu", "Čierne korenie, Sladká paprika, Grilovacie korenie, Korenie na kurča, Rasca, Oregano, Kurkuma, Škorica, Bobkový list, Nové korenie, Kari korenie, Chilli"),
  g("bylinky, bylinka, sušené bylinky", "Bazalka, Petržlenová vňať, Pažítka, Kôpor, Rozmarín, Tymian, Oregano, Majorán, Talianske bylinky"),
  g("syr, syry", "Eidam, Gouda, Mozzarella, Parmezán, Encián, Balkánsky syr, Feta, Tavený syr, Krémový syr, Parenica, Údený syr, Vegánsky syr"),
  g("mäso, mäsko", "Kuracie prsia, Bravčová krkovička, Mleté mäso, Bravčové karé, Bravčové pliecko, Kuracie stehná, Hovädzie mäso, Bravčová panenka, Morčacie prsia"),
  g("mleté, mleté mäsko", "Mleté mäso, Mleté hovädzie mäso, Mleté bravčové mäso, Mleté morčacie mäso"),
  g("kuracie, kuracie mäso, kura, hydina", "Kuracie prsia, Kuracie stehná, Kurča, Kuracie krídla, Horné kuracie stehná, Kuracie stehenné rezne, Kuracia pečeň, Morčacie prsia"),
  g("bravčové, bravčové mäso", "Bravčová krkovička, Bravčové karé, Bravčové pliecko, Bravčová panenka, Bravčový bôčik, Bravčové rebrá, Bravčové stehno, Bravčové koleno"),
  g("hovädzie", "Hovädzie mäso, Hovädzie na guláš, Mleté hovädzie mäso, Hovädzia roštenka, Hovädzia sviečkovica, Hovädzie predné, Hovädzia kližka, Hovädzí steak"),
  g("ryba, ryby, rybie filé, rybičky", "Losos, Treska, Pstruh, Rybie prsty, Tuniak v konzerve, Mrazená ryba, Pangasius, Makrela, Údený losos"),
  g("ovocie", "Banány, Jablká, Mandarínky, Pomaranče, Citróny, Hrozno, Hrušky, Kivi, Jahody, Čučoriedky, Maliny, Mango"),
  g("zelenina", "Paradajky, Uhorka, Paprika, Mrkva, Cibuľa, Zemiaky, Šalát, Cesnak, Brokolica, Karfiol, Cuketa, Mrazená zelenina"),
  g("šalát, šaláty, hlávkový šalát", "Ľadový šalát, Rímsky šalát, Rukola, Poľníček, Šalátová zmes, Zemiakový šalát, Parížsky šalát"),
  g("pečivo", "Rožok, Žemľa, Chlieb, Bageta, Kaiserka, Celozrnný rožok, Croissant, Toastový chlieb, Vianočka, Pagáč"),
  g("sladké pečivo, koláče, zákusky", "Croissant, Koláč, Šiška, Muffin, Závin, Vianočka, Torta"),
  g("múka", "Hladká múka, Polohrubá múka, Hrubá múka, Chlebová múka, Špaldová múka, Celozrnná múka, Ražná múka, Bezlepková múka"),
  g("cukor", "Kryštálový cukor, Práškový cukor, Krupicový cukor, Hnedý cukor, Vanilkový cukor, Kockový cukor"),
  g("ryža", "Dlhozrnná ryža, Basmati ryža, Jazmínová ryža, Guľatozrnná ryža, Rizoto ryža, Ryža vo varných vreckách, Hnedá ryža"),
  g("cestoviny, cestovina", "Špagety, Penne, Špirály, Kolienka, Farfalle, Tagliatelle, Lasagne, Niťovky, Celozrnné cestoviny, Gnocchi"),
  g("olej", "Slnečnicový olej, Olivový olej, Repkový olej, Kokosový olej, Olej na vyprážanie, Sezamový olej"),
  g("ocot", "Jablčný ocot, Balzamikový ocot, Vínny ocot, Ryžový ocot"),
  g("omáčka, omáčky", "Kečup, Paradajková omáčka, Sójová omáčka, Tatárska omáčka, BBQ omáčka, Sladká chilli omáčka, Bolonská omáčka, Teriyaki omáčka"),
  g("horčica", "Plnotučná horčica, Kremžská horčica, Dijonská horčica, Hrubozrnná horčica"),
  g("strukoviny, fazuľa, fazule", "Červená fazuľa, Biela fazuľa, Šošovica, Cícer, Červená šošovica, Farebná fazuľa, Hrach"),
  g("konzerva, konzervy", "Kukurica v konzerve, Červená fazuľa, Tuniak v konzerve, Krájané paradajky, Hrášok s mrkvou, Ananás v konzerve, Cícer v konzerve"),
  g("polievka, polievky", "Instantná polievka, Čínska polievka, Chladená polievka"),
  g("jogurt, jogurty", "Biely jogurt, Ochutený jogurt, Grécky jogurt, Skyr, Jogurtový nápoj, Sójový jogurt"),
  g("šunka", "Bravčová šunka, Kuracia šunka, Detská šunka, Serrano šunka, Hovädzia šunka"),
  g("saláma, salámy, údeniny, nárez", "Nitran, Malokarpatská saláma, Šunková saláma, Chorizo, Mortadella, Bravčová šunka, Slanina"),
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
  g("víno", "Biele víno, Červené víno, Ružové víno, Šumivé víno, Nealkoholické víno"),
  g("alkohol, tvrdý alkohol", "Pivo, Biele víno, Červené víno, Vodka, Rum, Gin, Whisky, Slivovica, Borovička"),
  g("čokoláda, čokolády", "Mliečna čokoláda, Horká čokoláda, Biela čokoláda, Čokoládová tyčinka, Bonboniéra"),
  g("sladkosti, sladké, niečo sladké", "Mliečna čokoláda, Keksy, Horalky, Cukríky, Želé cukríky, Oplátky, Čokoládová tyčinka, Zmrzlina"),
  g("slané, slaný snack, snack, snacky", "Čipsy, Chrumky, Krekry, Popcorn, Praclíky, Solené arašidy, Tyčinky"),
  g("drogéria", "Toaletný papier, Prací gél, Prostriedok na riad, Tablety do umývačky, Šampón, Sprchový gél, Zubná pasta, Tekuté mydlo"),
  g("čistiaci prostriedok, čistič, čistiace prostriedky", "Univerzálny čistič, WC čistič, Čistič na podlahy, Čistič na okná, Čistič kuchyne, Savo"),
  g("mydlo", "Tekuté mydlo, Tuhé mydlo"),
  g("vrecká, vrecia, sáčky", "Vrecia na odpad, Mikroténové vrecká"),
  g("krmivo, žrádlo", "Granule pre psa, Konzerva pre psa, Granule pre mačku, Kapsičky pre mačky, Konzerva pre mačku"),
  g("granule", "Granule pre psa, Granule pre mačku"),
];

let index: Map<string, General> | null = null;
/** Všeobecný názov? „Korenie“ áno, „čierne korenie“ nie – porovnáva sa celý názov. */
export function generalOf(name: string): General | null {
  index ??= new Map(GENERAL.flatMap((x) => x.names.map((n) => [norm(n), x] as const)));
  return index.get(norm(name)) ?? null;
}

/** Možnosti k všeobecnému názvu: najprv tie, ktoré domácnosť kupuje (najčastejšie prvé), potom podľa bežného poradia. */
export type KindOption = { name: string; categoryId: string | null; bought: boolean };
export function rankKinds(gen: General, catalog: ItemCatalog | undefined): KindOption[] {
  const count = new Map<string, number>();
  for (const x of [...(catalog?.kinds ?? []), ...(catalog?.names ?? [])]) count.set(itemKey(x.label), Math.max(count.get(itemKey(x.label)) ?? 0, x.count));
  const rows = gen.kinds.map((name, i) => ({ name, i, n: count.get(itemKey(name)) ?? 0 }));
  return rows.sort((a, b) => b.n - a.n || a.i - b.i).map((x) => ({ name: x.name, categoryId: categoryOf(x.name, catalog), bought: x.n > 0 }));
}

/** Kategória druhu z mapy cien (ponúkaný druh domácnosť ešte nemusela kupovať). */
function categoryOf(name: string, catalog: ItemCatalog | undefined): string | null {
  const own = [...(catalog?.kinds ?? []), ...(catalog?.names ?? [])].find((x) => itemKey(x.label) === itemKey(name));
  const k = own ? null : catalog?.shop?.find((x) => x.names.includes(name));
  return own?.category ?? k?.category ?? (k?.food ? (FOODS[k.food]?.cat ?? null) : null);
}
