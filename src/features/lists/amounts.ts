/**
 * Presné množstvá surovín z receptov (návrh 2, pokyn majiteľa 14. 12.).
 *
 * Surovina z receptov ukazuje to, čo recepty naozaj chcú – bez prepočtu na balenia: rovnaká jednotka sa sčíta
 * (550 g + 200 g = 750 g), rôzne ostanú vedľa seba („100 g + 2 lyžice“), bez čísla text receptu („podľa chuti“).
 * Vlastná položka ostáva presne taká, ako ju človek napísal („1 ks“, „1 kg“).
 *
 * Toto je jediný výpočet pre zoznam (riadok aj rozbalenie), aktívny nákup aj odhad ceny – nikde sa neukáže
 * iné číslo. Množstvo na kúpu v databáze (quantity/unit = počet balení) ostáva len pre staršie časti appky.
 */
import { FOODS } from "@/features/recipes/foods";
import { itemNeeds, needRecipes, needsRow, rowAmount, type Need } from "@/features/recipes/logic";
import { t } from "@/i18n";
import { fmtQty } from "./qty";

type AmountItem = { name: string; category_id: string | null; needs?: unknown };

export type RecipePart = { key: string; name: string; text: string };
export type RecipeAmount = {
  /** Spolu na recepty: „750 g“, „100 g + 2 lyžice“, „podľa chuti“, bez čísla „bez množstva“. */
  total: string;
  /** Koľko chce ktorý recept, v poradí, ako recepty prišli. */
  per: RecipePart[];
  /** Spolu v jednej jednotke (na odhad ceny): g/ml, kusy alebo jednotka receptu; null = bez množstva. */
  qty: number | null;
  unit: string | null;
  /** Potravina z databázy receptov (foods.ts) – na odhad ceny (hmotnosť kusu, prepočet lyžíc). */
  food: string | null;
  /** Časti súčtu, ako ich ukazuje total: [{1, ks}, {0, podla_potreby}] – na sčítanie s vlastnou položkou v nákupe. */
  parts: { qty: number; unit: string }[];
};

/** Text množstva z potrieb: „750 g“, „1 lyžica + 150 g“; bez čísla „bez množstva“ (nikdy prázdne). */
function needsText(name: string, cat: string, needs: Need[]) {
  return rowAmount(needsRow(name, cat, needs)) || t("li.noAmount");
}

const memo = new WeakMap<object, RecipeAmount | null>();

/** Presné množstvo suroviny z receptov; vlastná alebo staršia položka (bez needs) → null. */
export function recipeAmount(it: AmountItem): RecipeAmount | null {
  const hit = memo.get(it);
  if (hit !== undefined) return hit;
  const nd = itemNeeds(it);
  let out: RecipeAmount | null = null;
  if (nd) {
    const cat = it.category_id ?? "other";
    const row = needsRow(it.name, cat, nd);
    out = {
      total: rowAmount(row) || t("li.noAmount"),
      per: needRecipes(nd).map((r) => ({ key: r.key, name: r.name, text: needsText(it.name, cat, nd.filter((x) => x.r === r.key)) })),
      qty: row.qty > 0 ? row.qty : null,
      unit: row.qty > 0 && row.unit ? row.unit : null,
      food: row.food,
      parts: row.parts ?? (row.qty > 0 || row.unit ? [{ qty: row.qty, unit: row.unit }] : []),
    };
  }
  memo.set(it, out);
  return out;
}

/** Potreby viacerých položiek spolu (v nákupe: tá istá surovina z receptov v dvoch položkách) ako jedno množstvo. */
export function recipeAmountOf(items: AmountItem[]): RecipeAmount | null {
  const withNeeds = items.filter((i) => itemNeeds(i));
  if (withNeeds.length <= 1) return withNeeds[0] ? recipeAmount(withNeeds[0]) : null;
  return recipeAmount({ name: withNeeds[0]!.name, category_id: withNeeds[0]!.category_id, needs: withNeeds.flatMap((i) => itemNeeds(i)!) });
}

/** Množstvo vlastnej položky tak, ako ju človek napísal: „1 ks“, „3 ks“, „1 kg“ (bez jednotky = ks). */
export const ownAmount = (it: { quantity: number | null; unit: string | null }) => fmtQty(it.quantity, it.unit);

/**
 * Množstvo položky na odhad ceny. Surovina z receptov podľa presnej potreby (750 g smotany → toľko balení, koľko
 * má výrobok z bločkov; bez známej veľkosti bežné balenie), aby sa známa veľkosť balenia naozaj prejavila.
 * Ručne zmenené množstvo (qty_manual) a vlastné položky podľa quantity/unit.
 */
export function priceQty(it: AmountItem & { quantity: number | null; unit: string | null; qty_manual?: boolean | null }): { quantity: number | null; unit: string | null; food: string | null } {
  const a = it.qty_manual ? null : recipeAmount(it);
  if (!a) return { quantity: it.quantity, unit: it.unit, food: null };
  return { quantity: a.qty, unit: a.unit, food: a.food && FOODS[a.food] ? a.food : null };
}
