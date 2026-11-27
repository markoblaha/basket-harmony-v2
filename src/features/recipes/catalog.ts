/*
 * Kategórie receptov – jediný zoznam pre knihu, vlastné recepty, obrazovky aj AI (návrh schválený 26. 11.).
 * Dve úrovne: kategória = typ jedla, podkategória = druh v nej. Recept má práve jednu podkategóriu, kategória z nej
 * vyplýva. Ostatné (hlavná surovina, kuchyňa, čas, cena, príležitosť, pre deti) sú filtre, nie kategórie.
 * Rovnaký zoznam je v databáze (funkcia recipe_subcategory_ok v migrácii …047_recipe_taxonomy) – meniť spolu.
 * Názvy: t("rk.cat.<id>"), t("rk.sub.<id>").
 */
import type { RecipeCategory } from "./types";

export type CategoryDef = {
  id: RecipeCategory;
  /** 3D emoji dlaždice bez fotky a jej farba */
  e: string;
  bg: string;
  /** farba a ikona vlastného receptu bez fotky */
  hue: number;
  icon: string;
  subs: string[];
};

export const TAXONOMY: CategoryDef[] = [
  { id: "polievky", e: "stew", bg: "peach", hue: 95, icon: "Soup", subs: ["vyvary", "kremove", "zeleninove", "masove"] },
  { id: "maso", e: "meat", bg: "rose", hue: 15, icon: "Beef", subs: ["hovadzie", "bravcove", "mlete", "jahnacie_zverina"] },
  { id: "hydina", e: "poultry", bg: "rose", hue: 30, icon: "Drumstick", subs: ["kuracie", "kacica_hus", "morka"] },
  { id: "ryby", e: "fish", bg: "sky", hue: 200, icon: "Fish", subs: ["ryby", "morske"] },
  { id: "cestoviny", e: "spaghetti", bg: "butter", hue: 45, icon: "UtensilsCrossed", subs: ["paradajkove", "smotanove", "olejove", "zapekane", "azijske"] },
  { id: "ryza", e: "rice", bg: "butter", hue: 55, icon: "Wheat", subs: ["rizota", "ryzove", "obilniny"] },
  { id: "muctne", e: "dumpling", bg: "butter", hue: 40, icon: "CookingPot", subs: ["halusky", "pirohy", "knedle", "zemiakove"] },
  { id: "bezmasa", e: "broccoli", bg: "sage", hue: 110, icon: "Carrot", subs: ["zeleninove_jedla", "syr_vajcia", "strukoviny"] },
  { id: "salaty", e: "salad", bg: "sage", hue: 130, icon: "Salad", subs: ["zeleninove_salaty", "cestovinove_salaty", "masove_salaty"] },
  { id: "pizza", e: "pizza", bg: "rose", hue: 10, icon: "Pizza", subs: ["pizza", "slane_kolace", "chlieb", "sendvice"] },
  { id: "ranajky", e: "pancakes", bg: "butter", hue: 50, icon: "Egg", subs: ["sladke_ranajky", "slane_ranajky", "kase"] },
  { id: "sladke", e: "cake", bg: "rose", hue: 340, icon: "CakeSlice", subs: ["torty", "cheesecaky", "kolace_rezy", "kysnute", "zakusky", "cukrovie", "muffiny", "dezerty", "sladke_jedla"] },
];

export const CATEGORY_IDS = TAXONOMY.map((c) => c.id);
export const categoryDef = (id: string) => TAXONOMY.find((c) => c.id === id);
/** Kategória, do ktorej podkategória patrí. */
export const SUB_PARENT: Record<string, RecipeCategory> = Object.fromEntries(TAXONOMY.flatMap((c) => c.subs.map((s) => [s, c.id])));
/** Kategória sa na úvode ukáže až od tohto počtu receptov (prázdna či takmer prázdna pôsobí nedokončene). */
export const MIN_SHOW = 6;

export const MEATS = ["kuracie", "bravcove", "hovadzie", "zverina", "ryby", "bez"] as const;
