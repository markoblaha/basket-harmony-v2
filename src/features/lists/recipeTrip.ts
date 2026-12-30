import { tn } from "@/i18n";
import { shortDish } from "@/lib/dishName";

export type Trip = { title: string; recipes: string[]; generic: boolean; extra: boolean };

/**
 * Názov karty nákupu a recepty pod ním (Domov, Nákupy, zoznam; pokyn majiteľa 29. 11. a 15. 12.).
 * - Zoznam z receptu sa v databáze volá ako prvý recept. Pri jednom recepte ostáva jeho názov (30. 12.) a pod ním
 *   sa už neopakuje; od dvoch receptov „Nákup na 2 recepty“, „Nákup na 5 receptov“ a recepty sú pod ním.
 * - extra = v zozname sú aj vlastné položky mimo receptov → za nadpisom „+ položky navyše“.
 * - Vlastný názov zoznamu (napr. „Víkend“, „Lidl“) ostáva vždy; recepty sú pod ním, bez „+ položky navyše“.
 */
export function recipeTrip(listName: string, recipeNames: string[], extra = false): Trip {
  const name = listName.trim();
  const recipes = [...new Set(recipeNames.map((r) => r.trim()).filter(Boolean))];
  // Na karte len jedlo bez prílohy („Vyprážané kuracie krídelká“) – celý názov je v recepte.
  if (recipes.length === 1 && recipes[0] === name) return { title: shortDish(name), recipes: [], generic: true, extra };
  if (recipes.includes(name)) return { title: tn("shop.recipesTripN", recipes.length), recipes: recipes.map(shortDish), generic: true, extra };
  return { title: shortDish(listName), recipes: recipes.map(shortDish), generic: false, extra: false };
}
