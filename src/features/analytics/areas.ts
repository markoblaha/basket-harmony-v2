/**
 * Oblasti rodinného rozpočtu: kategórie zoskupené tak, ako o peniazoch rozmýšľa
 * domácnosť (Strava, Auto a benzín, Bývanie...). Je to len pohľad – v databáze
 * zostávajú podrobné kategórie, takže sa nič nestratí.
 */
import { t } from "@/i18n";

export type Area = { id: string; name: string; hue: number; categories: string[] };

export const AREAS: Area[] = [
  {
    id: "food",
    get name() {
      return t("area.food");
    },
    hue: 140,
    categories: [
      "groceries", "produce", "bakery", "dairy_eggs", "deli_chilled", "meat_fish", "frozen", "pantry",
      "breakfast", "snacks_sweets", "beverages", "dining",
    ],
  },
  { id: "alcohol", get name() {
      return t("area.alcohol");
    }, hue: 350, categories: ["alcohol"] },
  { id: "household", get name() {
      return t("area.household");
    }, hue: 290, categories: ["household_cleaning", "personal_care", "home", "pet"] },
  { id: "kids", get name() {
      return t("area.kids");
    }, hue: 310, categories: ["baby", "toys_hobby"] },
  { id: "car", get name() {
      return t("area.car");
    }, hue: 275, categories: ["fuel", "transport"] },
  { id: "housing", get name() {
      return t("area.housing");
    }, hue: 25, categories: ["housing"] },
  { id: "telecom", get name() {
      return t("area.telecom");
    }, hue: 200, categories: ["telecom"] },
  { id: "health", get name() {
      return t("area.health");
    }, hue: 0, categories: ["health"] },
  { id: "clothing", get name() {
      return t("area.clothing");
    }, hue: 260, categories: ["clothing"] },
  { id: "leisure", get name() {
      return t("area.leisure");
    }, hue: 60, categories: ["leisure", "electronics"] },
  { id: "finance", get name() {
      return t("area.finance");
    }, hue: 220, categories: ["insurance", "fees"] },
  { id: "other", get name() {
      return t("area.other");
    }, hue: 280, categories: ["other", "deposit", "_unassigned", "_receipt_discount"] },
];

const BY_CATEGORY = new Map(AREAS.flatMap((a) => a.categories.map((c) => [c, a] as const)));

/** Oblasť kategórie; neznáma kategória patrí do Ostatné. */
export function areaOf(categoryId: string): Area {
  return BY_CATEGORY.get(categoryId) ?? AREAS[AREAS.length - 1]!;
}

export type AreaTotal = {
  area: Area;
  amount: number;
  prev: number;
  categories: { id: string; amount: number; items: number; prev_amount: number }[];
};

/** Sčíta kategórie do oblastí (zoradené od najväčšej). */
export function groupByArea(categories: { id: string; amount: number; items: number; prev_amount: number }[]): AreaTotal[] {
  const map = new Map<string, AreaTotal>();
  for (const c of categories) {
    const area = areaOf(c.id);
    const t = map.get(area.id) ?? { area, amount: 0, prev: 0, categories: [] };
    t.amount += c.amount;
    t.prev += c.prev_amount;
    t.categories.push(c);
    map.set(area.id, t);
  }
  return [...map.values()]
    .map((t) => ({ ...t, amount: Math.round(t.amount * 100) / 100, prev: Math.round(t.prev * 100) / 100 }))
    .filter((t) => t.amount !== 0 || t.prev !== 0)
    .sort((a, b) => b.amount - a.amount);
}

/** Riadok „Kam peniaze odišli“: jedna kategória, alebo „Jedlo a pitie“ spolu z viacerých (parts). */
export type MoneyRow = { id: string; amount: number; prev: number; parts?: { id: string; amount: number }[] };
export const FOOD_ROW = "_food";

/** Potraviny z viacerých kategórií spojí do jedného riadku, ostatné nechá samostatne; zoradené od najväčšej sumy. */
export function moneyRows(cats: { id: string; amount: number; prev_amount: number }[]): MoneyRow[] {
  const shown = cats.filter((c) => !c.id.startsWith("_") && c.amount > 0.5).sort((a, b) => b.amount - a.amount);
  // Reštaurácia či bufet („Jedlo von“) nie je nákup potravín – ostáva samostatne, rovnako ako alkohol.
  const isFood = (id: string) => id !== "dining" && areaOf(id).id === "food";
  const food = shown.filter((c) => isFood(c.id));
  const one = (c: (typeof shown)[number]): MoneyRow => ({ id: c.id, amount: c.amount, prev: c.prev_amount });
  if (food.length < 2) return shown.map(one);
  const round = (v: number) => Math.round(v * 100) / 100;
  // Minulé obdobie zo všetkých potravinových kategórií, aj z tých, ktoré teraz nemajú nákup.
  const prev = cats.filter((c) => !c.id.startsWith("_") && isFood(c.id)).reduce((a, c) => a + c.prev_amount, 0);
  const sum: MoneyRow = { id: FOOD_ROW, amount: round(food.reduce((a, c) => a + c.amount, 0)), prev: round(prev), parts: food.map((c) => ({ id: c.id, amount: c.amount })) };
  return [sum, ...shown.filter((c) => !food.includes(c)).map(one)].sort((a, b) => b.amount - a.amount);
}
