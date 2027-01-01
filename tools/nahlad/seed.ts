/**
 * Vymyslená ukážková domácnosť: členovia, minulé nákupy s bločkami, uvarené jedlá a plán tohto týždňa.
 * Ceny sú napísané ručne len pre ukážku (€ za balenie, pri vážených veciach € za kg). Nič z toho nie sú údaje ozajstnej domácnosti.
 */
import { FOODS, STAPLE_KEYS } from "@/features/recipes/foods";
import { mergeIngredients, toListEntry } from "@/features/recipes/logic";
import type { Recipe } from "@/features/recipes/types";
import books from "./recipes.json";

export const HID = "nahlad-dom";
export const ME = "nahlad-nina";
export const OTHER = "nahlad-tomas";

/** kľúč potraviny: cena */
const P: Record<string, number> = Object.fromEntries(
  `olivovy_olej 6.49;vyvar 1.39;sol .39;korenie 1.29;muka .69;cukor .99;vanilka 2.19;prasok .25;soda .35;cokolada_biela 1.39;cokolada_horka 1.49;bobkovy_list .59;sosovica 1.49;paprika_stiplava .99;struhanka .89;rasca .79;paprika_mleta .99;majoran .55;kapusta 1.09;paradajky_kraj .95;pretlak .59;vino_cervene 4.49;korenie_cele 1.39;nove_korenie .75;cestoviny .99;med 5.49;tymian .65;olej 1.89;kecup 1.69;horcica .69;majoneza 1.79;balsamico 2.29;fazula_biela_konz .89;kokosove_mlieko 1.59;chilli 1.09;ryza 1.89;vino_biele 4.29;specle 1.79;kari_pasta 1.99;rybia_omacka 2.49;sezam 1.19;kari_korenie .99;skrob .99;sojova_omacka 1.69;tuniak_konzerva 1.49;kesu 2.29;susene_paradajky 2.49;cicer 1.39;olivy 1.49;oregano .55;kukurica .89;ovsene_vlocky .79;chia 2.49;orechy 2.19;skorica .69;javorovy_sirup 4.49;arasidove_maslo 2.99;dzem 1.99;mandle 1.99;ocot .59;muskat .89;bulgur 1.69;cicer_vareny .89;cesnak_suseny .89;tortilla 1.59;lieskove_oriesky 2.29;spagety .99;hrasok .85;gochujang 3.49;huby_susene 2.49;kurkuma .89;pohanka 1.89;
cibula .89;mrkva .95;zeler_stopkovy 1.79;cesnak .59;spenat 1.49;brokolica 2.79;petrzlenova_vnat .79;petrzlen 1.99;cibulka_jarna .69;zemiaky .89;tekvica 2.29;zeler 1.79;pomaranc 1.49;citron 1.99;chilli_paprika .35;paprika_cervena 3.49;cervena_cibula 1.29;paradajky 2.49;bazalka .99;paprika 2.99;por 1.19;avokado 6.9;zazvor 4.99;rozmarin .99;karfiol 2.19;sampinony 1.59;klicky_mungo 1.49;koriander .99;limetka 4.9;baklazan 2.69;cuketa 2.29;pazitka .79;uhorka 2.49;banan 1.39;cucoriedky 1.99;kopor .79;kapusta_biela .79;
cedar 2.29;kysla_smotana .79;maslo 2.49;vajce 2.59;smotana .95;bechamel 1.99;parmezan 2.49;jogurt_grecky .89;zltok 2.59;mozzarella .99;mlieko .99;smotana_sojova 1.39;jogurt_biely .45;smotana_sladka 1.29;mascarpone 2.29;balkansky_syr 1.69;bryndza 1.99;drozdie .25;ementaler 1.99;ricotta 1.79;pecorino 2.99;tofu 1.99;
mlete_hovadzie 5.49;hovadzie_predne 9.9;mast 1.29;krkovicka 6.49;mlete 3.99;kurca 3.49;kuracie_prsia 6.99;hovadzie 12.9;telecie 17.9;bravcova_panenka 9.49;slanina 1.79;pliecko 5.49;losos 5.49;kuracie_stehna 3.49;pstruh 9.9;treska 13.9;morcacie_prsia 8.9;klobasa 2.49;
knedla 1.49;chlieb 1.79;zemla .25;toastovy_chlieb 1.19;bageta .79;hrasok_mrazeny 1.49;fazulka 1.59`
    .replace(/\n/g, "")
    .split(";")
    .map((x) => x.trim().split(" "))
    .map(([k, v]) => [k!, Number(v)]),
);
/** Bežné veci mimo receptov: názov, kategória, cena, veľkosť. */
const X: [string, string, number, number | null, string | null][] = [
  ["Jablká", "produce", 1.59, null, "kg"], ["Mandarínky", "produce", 1.89, null, "kg"], ["Hrozno", "produce", 2.99, null, "kg"],
  ["Rožky", "bakery", 0.12, 1, "ks"], ["Šunka", "deli_chilled", 2.19, 100, "g"], ["Eidam", "dairy_eggs", 1.79, 200, "g"], ["Tvaroh", "dairy_eggs", 1.09, 250, "g"],
  ["Minerálka", "beverages", 0.69, 1500, "ml"], ["Džús pomarančový", "beverages", 1.79, 1000, "ml"], ["Káva zrnková", "beverages", 9.99, 1000, "g"],
  ["Čokoláda mliečna", "snacks_sweets", 1.29, 100, "g"], ["Sušienky", "snacks_sweets", 1.19, 150, "g"], ["Zemiakové lupienky", "snacks_sweets", 1.59, 140, "g"],
  ["Toaletný papier", "personal_care", 4.99, 8, "ks"], ["Prací gél", "household_cleaning", 8.99, 2000, "ml"], ["Šampón", "personal_care", 3.49, 400, "ml"], ["Tablety do umývačky", "household_cleaning", 7.99, 40, "ks"],
];
type Prod = { id: string; name: string; cat: string; price: number; kg: boolean; size: number | null; unit: string | null };
const prods = new Map<string, Prod>();
for (const [k, price] of Object.entries(P)) {
  const f = FOODS[k];
  if (!f) throw new Error(`neznáma potravina ${k}`);
  const [u, v] = f.pack ? (Object.entries(f.pack)[0] as [string, number]) : [null, null];
  prods.set(k, { id: `p-${k}`, name: f.name, cat: f.cat, price, kg: f.loose, size: v, unit: u });
}
for (const [name, cat, price, size, unit] of X) prods.set(name, { id: `p-${name}`, name, cat, price, kg: unit === "kg", size, unit: unit === "kg" ? null : unit });
const prod = (k: string) => {
  const p = prods.get(k);
  if (!p) throw new Error(`neznáma položka ${k}`);
  return p;
};

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Deň vzdialený n dní od pondelka 11. 1. 2027 a čas v ňom. */
const at = (n: number, h = 17, m = 20) => new Date(2027, 0, 11 + n, h, m).toISOString();
const day = (n: number) => iso(new Date(2027, 0, 11 + n));

/** Minulé nákupy: deň (od pondelka tohto týždňa), obchod a potraviny. */
const BASE = ["mlieko", "chlieb", "vajce", "Rožky"];
const BASKETS = [
  "mrkva zemiaky cibula brokolica kuracie_prsia jogurt_grecky Jablká banan Šunka ovsene_vlocky",
  "paradajky uhorka paprika balkansky_syr cestoviny mlete Eidam Čokoláda\u00a0mliečna maslo",
  "losos citron spenat ryza cuketa Mandarínky Tvaroh jogurt_biely orechy",
  "zemiaky krkovicka kapusta kysla_smotana smotana Sušienky Minerálka klobasa Jablká",
  "tekvica mrkva por sosovica paradajky_kraj Eidam Hrozno parmezan zeler",
  "kuracie_stehna karfiol zemiaky cervena_cibula paprika_cervena banan Zemiakové\u00a0lupienky Džús\u00a0pomarančový",
  "hovadzie cibula paprika_cervena pretlak Toaletný\u00a0papier Prací\u00a0gél maslo Jablká",
];
type TripSeed = { n: number; store: string; items: string[] };
const PAST: TripSeed[] = [];
for (let w = 9; w >= 1; w--) {
  PAST.push({ n: -7 * w + 0, store: w % 3 ? "Lidl" : "Kaufland", items: [...BASE, ...BASKETS[(w * 2) % 7]!.split(" ")] });
  PAST.push({ n: -7 * w + (w % 2 ? 3 : 4), store: w % 2 ? "Kaufland" : "Tesco", items: [...BASE.slice(0, 2), ...BASKETS[(w * 2 + 1) % 7]!.split(" ")] });
}
const clean = (s: string) => s.replace(/\u00a0/g, " ");

/** Uvarené v minulých týždňoch: deň a recept (kľúč v knihe). */
const COOKED: [number, string][] = [
  [-62, "hovadzi_gulas_klasicky"], [-60, "brokolicova_polievka"], [-58, "spagety_carbonara_klasicke"], [-56, "kuraci_vyvar"],
  [-55, "maminkino_kura_na_paprike"], [-53, "kremova_tekvicova_polievka"], [-50, "domaca_pizza"], [-48, "sosovicova_polievka"],
  [-46, "kuraci_rezen_v_sezame"], [-44, "segedinsky_gulas_s_knedlou"], [-42, "losos_s_citronovou_omackou"], [-41, "kremova_tekvicova_polievka"],
  [-39, "penne_s_kuracim_masom_brokolicou_a_mascarpon"], [-37, "bryndzove_halusky_s_cibulkou_a_slaninou"], [-35, "gulasova_polievka"], [-34, "zelene_kuracie_kari"],
  [-32, "cuketove_placky_s_udenou_slaninkou"], [-30, "pravy_viedensky_rezen"], [-28, "kuraci_vyvar"], [-27, "spagety_s_cockovou_bolonskou_omackou"],
  [-25, "treska_s_cesnakovo_citronovym_maslom"], [-23, "prave_talianske_lasagne_bolognese"], [-21, "americke_cookies"], [-20, "sosovicovy_privarok_s_fasirkou"],
  [-18, "pecene_kuracie_stehna_s_karfiolom_a_zemiakmi"], [-16, "spagety_carbonara_klasicke"], [-13, "gulasova_polievka"], [-11, "grecky_salat_s_marinovanym_kuracim_masom"],
  [-9, "janina_bolonska_omacka_se_spagetami"], [-8, "domaca_pizza"], [-7, "kremova_tekvicova_polievka"], [-5, "filety_zo_pstruha_so_spenatom_a_zemiakmi"], [-4, "kuraci_paprikas_so_spenatom_a_sampinonmi"], [-2, "bryndzove_halusky_s_cibulkou_a_slaninou"],
  [0, "polievka_z_cervenej_sosovice"], [1, "teriyaki_kura_s_ryzou_grilovanou_brokolicou"], [3, "farfalle_s_balkanskym_syrom_spenatom_a_susen"],
];
/** Tento týždeň. Dnes je piatok (deň 4): losos je nakúpený zo štvrtka, guláš sa kúpi v sobotu, nedeľa je voľná. */
const WEEK_TRIPS: TripSeed[] = [
  { n: 0, store: "Lidl", items: [...BASE, ..."kuracie_prsia brokolica sosovica mrkva zazvor kokosove_mlieko Jablká banan jogurt_grecky".split(" ")] },
  { n: 3, store: "Kaufland", items: [..."losos baklazan cuketa paprika_cervena cervena_cibula paradajky_kraj balkansky_syr susene_paradajky cestoviny spenat sampinony cibulka_jarna kysla_smotana chlieb Mandarínky Čokoláda\u00a0mliečna".split(" ")] },
];

type Row = Record<string, unknown>;
export type Db = Record<string, Row[]>;
let seq = 0;
export const uid = (p = "n") => `${p}-${(++seq).toString(36).padStart(4, "0")}-${Math.random().toString(36).slice(2, 8)}`;

export const LIST = { household_id: HID, created_by: ME, is_archived: false, is_private: false, note: null, planned_time: null, receipt_id: null, receipt_state: "NONE", store_key: null, completed_at: null };
export const ITEM = { household_id: HID, added_by: ME, client_op_id: null, needs: null, note: null, purchased_at: null, purchased_by: null, qty_manual: false, recipe_keys: null, status: "OPEN", quantity: null, unit: null, category_id: "other" };
export const PLAN = { household_id: HID, created_by: ME, status: "PENDING", list_id: null, cooked_at: null, cooked_by: null, cook_seconds: null, planned_on: null, home: null, meal: null, leftover_of: null };
const recipe = (k: string) => {
  const r = (books as unknown as Recipe[]).find((x) => x.id === k);
  if (!r) throw new Error(`neznámy recept ${k}`);
  return r;
};
const find = (k: string) => recipe(k);

export function seed(): Db {
  const lists: Row[] = [], items: Row[] = [], receipts: Row[] = [], rows: Row[] = [], plans: Row[] = [];
  const buys = new Map<string, Row[]>();
  const trip = (x: TripSeed, i: number): string => {
    const id = `l-${i}`, rid = `r-${i}`, when = at(x.n, 17, 10 + (i % 5) * 7), d = day(x.n);
    let sum = 0;
    x.items.map(clean).forEach((k, j) => {
      const p = prod(k);
      // cena sa medzi nákupmi trochu líši, nech odhad a prehľady nie sú na cent rovnaké
      const unit = Math.round(p.price * (0.97 + ((i * 7 + j * 3) % 7) / 100) * 100) / 100;
      const q = p.kg ? [0.5, 0.75, 1][(i + j) % 3]! : k === "Rožky" ? 8 : k === "mlieko" ? 2 : 1;
      const total = Math.round(unit * q * 100) / 100;
      sum += total;
      items.push({ ...ITEM, id: `i-${i}-${j}`, list_id: id, name: p.name, category_id: p.cat, quantity: q, unit: p.kg ? "kg" : "ks", status: "PURCHASED", purchased_at: when, purchased_by: i % 3 ? ME : OTHER, added_by: j % 3 ? ME : OTHER, created_at: at(x.n - 1, 19, j), updated_at: when });
      rows.push({ id: `ri-${i}-${j}`, receipt_id: rid, household_id: HID, category_id: p.cat, discount: 0, line_total: total, name_key: p.name.toLowerCase(), position: j, product_id: p.id, quantity: q, raw_name: p.name, unit: p.kg ? "kg" : "ks", unit_price: unit });
      buys.set(p.id, [...(buys.get(p.id) ?? []), { d, s: x.store, k: x.store.toLowerCase(), t: total, q, u: p.kg ? "kg" : "ks", p: unit, a: false, z: null }]);
    });
    sum = Math.round(sum * 100) / 100;
    lists.push({ ...LIST, id, name: x.store, store_key: x.store.toLowerCase(), planned_for: d, created_at: at(x.n - 1), updated_at: when, completed_at: when, receipt_id: rid, receipt_state: "ATTACHED" });
    receipts.push({ id: rid, household_id: HID, category_id: null, created_at: when, updated_at: when, currency: "EUR", discount_total: 0, duplicate_of: null, error_text: null, image_checksum: rid, image_path: "", items_sum: sum, list_id: id, match_score: 1, origin: "RECEIPT", purchased_on: d, purchased_time: null, queued_at: null, read_attempts: 1, read_started_at: null, review_reason: null, source: "APP", status: "OK", store_key: x.store.toLowerCase(), store_name: x.store, total: sum, uploaded_by: ME });
    return id;
  };
  PAST.forEach(trip);
  const [, thu] = WEEK_TRIPS.map((x, i) => trip(x, 100 + i));
  // potraviny, ktoré sa v nákupoch nevyskytli, majú v ukážke aspoň jednu staršiu cenu
  for (const p of prods.values()) if (!buys.has(p.id)) buys.set(p.id, [{ d: day(-40), s: "Kaufland", k: "kaufland", t: p.price, q: 1, u: p.kg ? "kg" : "ks", p: p.price, a: false, z: null }]);

  const plan = (k: string, x: Row) => {
    const r = recipe(k);
    plans.push({ ...PLAN, id: `pl-${plans.length}`, recipe_key: k, recipe_name: r.name, portions: r.portions, created_at: at(-1, 20, plans.length), ...x });
  };
  for (const [n, k] of COOKED) plan(k, { status: "COOKED", planned_on: day(n), cooked_at: at(n, 18, 30), cooked_by: n % 2 ? ME : OTHER, cook_seconds: 2400, meal: "dinner", created_at: at(n - 2) });
  plan("losos_na_zelenine", { planned_on: day(4), list_id: thu, meal: "dinner" });

  // sobotný nákup: suroviny na guláš presne tak, ako ich appka prenáša z receptu, a pár vlastných vecí
  const sat = "l-sat";
  lists.push({ ...LIST, id: sat, name: recipe("hovadzi_gulas_klasicky").name, planned_for: day(5), created_at: at(3, 20), updated_at: at(3, 20) });
  const pantry = new Set<string>(STAPLE_KEYS);
  const need = mergeIngredients([{ recipeId: "hovadzi_gulas_klasicky", portions: 4 }], find).filter((x) => !x.food || !pantry.has(x.food));
  need.forEach((row, j) => {
    const e = toListEntry(row) as Row;
    items.push({ ...ITEM, id: `i-sat-${j}`, list_id: sat, name: e.name, quantity: e.quantity, unit: e.unit, note: e.note || null, category_id: e.category_id, recipe_keys: e.recipes ?? null, needs: e.needs ?? null, created_at: at(3, 20, j), updated_at: at(3, 20, j) });
  });
  ["mlieko", "banan", "Káva zrnková"].forEach((k, j) => {
    const p = prod(k);
    items.push({ ...ITEM, id: `i-own-${j}`, list_id: sat, name: p.name, quantity: p.kg ? 1 : 2 - Number(j === 2), unit: p.kg ? "kg" : "ks", category_id: p.cat, added_by: OTHER, created_at: at(4, 8, j), updated_at: at(4, 8, j) });
  });
  plan("hovadzi_gulas_klasicky", { planned_on: day(5), list_id: sat, meal: "dinner", home: [] });
  const dm = "l-dm";
  lists.push({ ...LIST, id: dm, name: "Drogéria", store_key: "dm", planned_for: day(8), created_by: OTHER, created_at: at(2, 20), updated_at: at(2, 20) });
  ["Šampón", "Tablety do umývačky", "Toaletný papier"].forEach((k, j) => items.push({ ...ITEM, id: `i-dm-${j}`, list_id: dm, name: k, quantity: 1, unit: "ks", category_id: prod(k).cat, added_by: OTHER, created_at: at(2, 20, j), updated_at: at(2, 20, j) }));

  const catalog = [...prods.values()].map((p) => ({ id: p.id, name: p.name, kind: p.name, brand: null, category_id: p.cat, size_value: p.size, size_unit: p.unit, buys: buys.get(p.id)!.slice(-12) }));
  const old = { created_at: at(-70), updated_at: at(-70) };
  return {
    households: [{ id: HID, name: "Ukážková domácnosť", pantry: null, ...old }],
    profiles: [{ id: ME, display_name: "Nina", ...old }, { id: OTHER, display_name: "Tomáš", ...old }],
    household_members: [{ household_id: HID, user_id: ME, role: "OWNER", joined_at: at(-70) }, { household_id: HID, user_id: OTHER, role: "MEMBER", joined_at: at(-69) }],
    household_invitations: [], addition_requests: [], shopping_sessions: [], pack_answers: [], recipes: [], receipt_pages: [], recipe_taste: [{ id: "t-1", household_id: HID, recipe_key: "hovadzi_gulas_klasicky", again: true, note: "Nabudúce menej rasce", updated_at: at(-61) }], used_up: [],
    budgets: [{ id: "b", household_id: HID, category_id: null, amount: 420, ...old }],
    favorite_tiles: ["Mlieko polotučné", "Chlieb", "Banán"].map((x, i) => ({ id: `f-${i}`, household_id: HID, user_id: ME, label: x, item_name: x, position: i, ...old })),
    shopping_lists: lists, shopping_list_items: items, receipts, receipt_items: rows, recipe_plans: plans,
    products: catalog.map((p) => ({ ...p, buys: undefined, household_id: HID })), catalog,
    recipe_favorites: ["losos_s_citronovou_omackou", "cestoviny_s_brokolicovym_pestom_pecorinom", "tekvicove_rizoto"].map((k) => ({ household_id: HID, recipe_key: k, user_id: ME })),
    recipe_likes: [{ household_id: HID, recipe_key: "ratatouille", user_id: ME }, { household_id: HID, recipe_key: "tekvicove_rizoto", user_id: OTHER }],
    book_recipes: (books as Row[]).map((r) => ({ ...r, updated_at: at(-70) })),
  };
}
