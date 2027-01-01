/**
 * Zdravé nákupy – do ktorej skupiny potravín položka patrí.
 *
 * Rozhoduje názov, nie kategória položky: kategória hovorí, v ktorom oddelení sa vec kupuje, a býva aj zle určená
 * („Jablkový džús“ v ovocí, „Soľ“ v sladkostiach). Kategória je len záloha pre názvy, ktoré pravidlá nepoznajú.
 * Skupiny vychádzajú z toho, na čom sa odporúčania WHO zhodujú: viac zeleniny a ovocia (bez zemiakov), strukovín,
 * celozrnných potravín a orechov, menej voľných cukrov (aj v džúsoch, sirupoch a mede) a menej údenín.
 */
import { guessCategory } from "@/lib/categories";
import { norm } from "@/mockup/kit";

/**
 * veg = zelenina a ovocie · whole = strukoviny, celozrnné, orechy a semienka · fish = ryby · processed = údeniny a instantné
 * jedlá · sweet = sladkosti, slané pochúťky, sladené nápoje a cukor · other = ostatné potraviny (chlieb, mlieko, mäso, vajcia,
 * oleje…), ani plus, ani mínus · null = nehodnotí sa (korenie, káva, voda, alkohol, drogéria, neznáme).
 */
export type FoodGroup = "veg" | "whole" | "fish" | "processed" | "sweet" | "other";
export const GROUPS: FoodGroup[] = ["veg", "whole", "fish", "other", "processed", "sweet"];

const FOOD_CATS = new Set(["groceries", "produce", "bakery", "dairy_eggs", "deli_chilled", "meat_fish", "frozen", "pantry", "breakfast", "snacks_sweets", "beverages", "alcohol", "other"]);

/** Prvé pravidlo, ktoré sedí, platí. Názov je bez diakritiky, malými písmenami. */
const RULES: [RegExp, FoodGroup | null][] = [
  // zdravo znejúce slová v názve niečoho iného
  [/\b(pre psa|pre macku|granule pre|na holenie|do kupela)\b|\b(vanilk|skoric)\w* cukor/, null],
  [/\bv majonez|\bmuka\b(?<!(celozrnna|spaldova|grahamova|razna) muka)/, "other"],
  [/\b(peceni\w* musli|granola|musli tycin|cornflakes|kukuricne lupienky|cerealie)/, "sweet"],
  [/\b(krabi\w* tycin|surimi)|^(\w+ )?(jogurt|skyr|tvaroh)/, "other"],
  [/\b(ustricov\w*|rybi\w*|sojov\w*|worcest\w*|hoisin|teriyaki|gyoza) omack/, null],
  [/\bsojov\w* (tycin|smotan|napoj|mliek|jogurt)|\b(ovsen|mandlov|kokosov|ryzov)\w* (smotan|napoj|mliek)/, "other"],
  [/\b(nealko\w*|bez alkoholu)\b/, null],
  // sladké a slané pochúťky, sladené nápoje, voľné cukry
  [/\b(lupienk|chips|cips|kreker|krekr|praclik|slane (tycin|pecivo)|chrumk|popcorn|snack\b)/, "sweet"],
  [/\b(cokolad|cukrik|bonbon|susienk|keks|oblatk|horalk|piskot|donut|siska\b|sisky\b|siskov|croissant|loupak|muffin|kolac|zakusok|zakusk|zmrzlin|nanuk|dezert|tiramisu|puding|termix|nutell|nugat|lizank|zuvack|zele\b|marshmallow|marcipan|fondan|karamel|perni[kc](?!ov)|ovocne rolk|tortov|torta\b|torty\b|vianocka|lotus|cukrov\w* zdob|sladkost)/, "sweet"],
  [/\b(kofol|cola|coca|pepsi|fanta|sprite|limonad|malinovk|tonic|energetick|sirup|dzus|juice|nektar|stava|ladovy caj|caj ladovy|ovocn\w* napoj|syten\w* napoj|capri sun|smoothie)/, "sweet"],
  [/^(\w+ov\w* )?(med|cukor)\b|\bcukor\b|\b(dzem|lekvar|marmelad|melas|kandizovan|kondenzovan|sladene pyre|pyre sladene)/, "sweet"],
  // kupuje sa takmer pri každom nákupe, ale zje sa z toho pár gramov – ako „zelenina a ovocie“ by skóre nadhodnotili
  [/^(\w+ )?(cesnak|citron\w*|limet\w*|zazvor)\b(?! *(jablk|hrusk))/, null],
  // chute, prísady, nápoje bez cukru a alkohol – kupujú sa zriedka alebo v troškách, skóre by len skreslili
  [/\b(pivo|piva|vino|vina|sekt|prosecco|vodka|rum|gin|whisk\w*|liker|brandy|konak|slivovic\w*|borovick\w*|ceresnovic\w*|amaretto|becherovk\w*|tequila|cider|radler)\b/, null],
  [/\b(kava|kavy|kavu|caj|caje|cajov\w*|matcha|kakao|voda|vody|mineral\w*|sodovk\w*|lad)\b/, null],
  [/\b(sol\b|soli\b|soda\b|sody\b|koreni|rasca|rascu|kmin|majoran|oregan|tymian|rozmarin|bazalk|safran|salvi|badian|aniz|kardamo|klincek|klinck|muskat|kurkum|skoric|bobkov|galangal|citronova trava|libec|perila|mata|kopor|pazitk|petrzlenova vnat|koriander|bylink|borievk|kafirov|kari\b|kvety)/, null],
  [/\b(mlet\w*|susen\w*|udena|drven\w*|granulovan\w*) (sladk\w* |stiplav\w* |paliv\w* )?(papri\w*|cesnak|cibul\w*|chil\w*|cil\w*|zazvor)|\b(papri\w*|chil\w*|cili|zazvor|cesnak) (\w+ )?(mlet|susen|drven)/, null],
  [/\b(omack|kecup|horcic|majonez|dresing|pesto|ajvar|ocot|vyvar|bujon|vegeta|maggi|miso|wasabi|gochujang|tamarind|harissa|catni|chren|mirin|tahini|past[ay] (kari|sezam)|kari past|(rajcin|paradajk)\w* pretlak|pretlak|tatarsk|topping|zapra?zk|zavark|cervene zlato|kapary|feferon)/, null],
  [/\b(kypriac|prasok|drozdi|kvasok|zelatin|skrob|vanilk\w* struk|vanilka mlet|extrakt|aroma|farbiv|kyselina|stuzovac|kora\b|riasa|riasy|nori|slahacka v)/, null],
  // ryby (pred údeninami – údený losos je ryba)
  [/\b(losos|tunia|tresk|makrel|pstruh|kapor|sardin|sled\b|slede|ancovic|zubac|prazma|stuka|sumcek|morsky vlk|morske plody|krevet|kalmar|kaviar|musl|chobotnic|ryba\b|ryby\b|rybac|rybi|filet\w* z ryb)/, "fish"],
  // údeniny a instantné jedlá
  [/\b(sunk|salam|parky|parok|klobas|spekack|spekacik|slanin|chorizo|jaternic|krvavnic|tlacenk|pastet|mortadel|prosciutto|bacon|debrecins|skvark|udenin|udene (bravc|maso|kolen|rebr)|instantn)/, "processed"],
  // strukoviny, celozrnné, orechy a semienka (zelená fazuľka a hrášok sú zelenina)
  [/\b(zelen\w* fazulk|fazulk\w* zelen|fazulka|fazulky|hrask|hrasok|fazulov\w* struk)/, "veg"],
  [/\b(sosovic|fazul|cicer|hrach|soja\b|sojov\w* (bob|kock|mas)|tofu|edamame|humus|hummus|strukovin|hrstkov|celozrn|graham|razn|viaczrn|ovsen|vlock|musli|bulgur|quinoa|pohank|pseno|krupy|jacmenn|spaldov|orech|oriesk|mandl|kesu|pistac|arasid|semienk|semiack|chia|lanov|sezam|mak\b)/, "whole"],
  // škrobové a iné prílohy, ktoré WHO medzi zeleninu nepočíta; mliečne, pečivo a oleje s ovocím či zeleninou v názve
  [/\b(zemiak|batat|hranolk|gnocchi|sulanc|lokse|halus|specle|olej|olivy|olivov|zmes oliv|kokos|jogurt|hogurt|skyr|tvaroh|syr\b|syry|syrov|natierk|pomazank|maslo|mast\b|bageta|baget|chlieb|chleb|rozok|rozky|pizz|cest[oa]\b|knedl|ryz|cestovin|rezanc|tarhon|krutony|uzol)/, "other"],
  [/\b(pasirovan|krajan\w* paradajk|lupan\w* paradajk|kysl\w* kapust|susen\w* (ovoc|marhul|slivk|paradajk)|hrozienk|datl|goji|kompot|zelenin|kukurica|ovocie|ovocia|hub[ya]\b|hliva)/, "veg"],
];

const byCat: Record<string, FoodGroup | null> = { produce: "veg", snacks_sweets: "sweet", deli_chilled: "other", alcohol: null, beverages: null, other: null, groceries: null };

const cache = new Map<string, FoodGroup | null>();
export function foodGroup(name: string, categoryId?: string | null): FoodGroup | null {
  const key = `${name}|${categoryId ?? ""}`;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const cat = categoryId ?? "other";
  let g: FoodGroup | null = null;
  if (FOOD_CATS.has(cat)) {
    const n = norm(name);
    const rule = RULES.find(([re]) => re.test(n));
    if (rule) g = rule[1];
    else {
      // názov sám hovorí, čo to je („Mandarínky“ uložené v nápojoch); až potom kategória položky
      const own = guessCategory(name);
      const c = own === "other" ? cat : own;
      g = !FOOD_CATS.has(c) ? null : c in byCat ? byCat[c]! : "other";
    }
  }
  cache.set(key, g);
  return g;
}
