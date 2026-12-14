/**
 * Názov zoznamu, ako ho ukazuje appka (Domov, Nákupy, detail zoznamu, výber zoznamu pri receptoch, nákup…).
 *
 * Zoznam založený z receptu sa v databáze volá ako prvý recept („Vafle s broskyňami“). Keď pribudnú ďalšie recepty,
 * uložený názov sa nemení (môže ho kedykoľvek prepísať človek), ale appka ho ukazuje ako „Nákup na recepty“ –
 * inak by zoznam s troma receptami vyzeral ako nákup na jeden. Vlastný názov („Lidl“, „Víkend“) ostáva vždy.
 */
import { useCallback } from "react";
import { useRecipePlans, type RecipePlan } from "@/features/recipes/api";
import { recipeTrip } from "./recipeTrip";

type Named = { id: string; name: string };

/** Názvy receptov čakajúcich na uvarenie, ktorých suroviny sú v zozname. */
export const listRecipeNames = (listId: string, plans: RecipePlan[]) =>
  [...new Set(plans.filter((p) => p.list_id === listId && p.status === "PENDING").map((p) => p.recipe_name))];

export function listTitle(list: Named, plans: RecipePlan[]): string {
  const trip = recipeTrip(list.name, listRecipeNames(list.id, plans));
  return trip.generic ? trip.title : list.name;
}

/** `title(list)` – názov zoznamu na zobrazenie (pozri vyššie). */
export function useListTitle(householdId: string) {
  const plans = useRecipePlans(householdId).data;
  return useCallback((list: Named) => listTitle(list, plans ?? []), [plans]);
}
