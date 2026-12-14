import { t } from "@/i18n";
import { shortDish } from "@/lib/dishName";

/**
 * Názov karty nákupu a recepty pod ním (Domov, Nákupy; pokyn majiteľa 29. 11.).
 * - Zoznam z receptu nesie názov receptu. Keď sú v ňom 2 a viac receptov, karta sa volá „Nákup na recepty“
 *   a pod ňou sú všetky recepty (inak by jeden recept vyzeral ako celý nákup).
 * - Jeden recept s rovnakým názvom ako zoznam sa neopakuje.
 * - Vlastný názov zoznamu (napr. „Víkend“, „Lidl“) ostáva vždy; recepty sú pod ním.
 */
export function recipeTrip(listName: string, recipeNames: string[]): { title: string; recipes: string[]; generic: boolean } {
  const name = listName.trim();
  const recipes = [...new Set(recipeNames.map((r) => r.trim()).filter(Boolean))];
  // Na karte len jedlo bez prílohy („Vyprážané kuracie krídelká“) – celý názov je v zozname (DishTitle).
  if (recipes.length >= 2 && recipes.includes(name)) return { title: t("shop.recipesTrip"), recipes: recipes.map(shortDish), generic: true };
  return { title: shortDish(listName), recipes: recipes.filter((r) => r !== name).map(shortDish), generic: false };
}
