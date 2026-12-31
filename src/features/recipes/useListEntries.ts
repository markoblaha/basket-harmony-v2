/** Položky receptu do konkrétneho zoznamu: zlúčené s tým, čo v ňom už je (pozri listEntries v logic.ts). */
import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { itemsQuery, useItems } from "@/features/lists/api";
import { useRecipePlans, useRecipes } from "./api";
import { listEntries, toListEntry, type CartEntry, type ListEntry, type ListPlanLite, type Row } from "./logic";

export function useListPlans(householdId: string, listId: string | null | undefined): ListPlanLite[] {
  const plans = useRecipePlans(householdId).data ?? [];
  return listId ? plans.filter((p) => p.list_id === listId && p.status === "PENDING").map((p) => ({ recipeId: p.recipe_key, name: p.recipe_name, portions: p.portions })) : [];
}

/**
 * `await entriesFor(rows, adds)` – položky na odoslanie. Položky zoznamu si najprv načíta (ťuk hneď po výbere
 * zoznamu by inak prišiel skôr, ako sú načítané, a surovina by sa nezlúčila, ale pridala druhýkrát).
 * Tretí údaj = iný zoznam (rozdelenie plánu do viacerých nákupov, SplitSheet); null = nový zoznam.
 */
export function useListEntries(householdId: string, listId: string | null | undefined) {
  const qc = useQueryClient();
  useItems(listId ?? undefined); // načítať vopred, kým človek vyberá
  const plans = useRecipePlans(householdId).data;
  const { find } = useRecipes(householdId);
  return useCallback(
    async (rows: Row[], adds: CartEntry[], into = listId): Promise<ListEntry[]> => {
      if (!into) return rows.map(toListEntry);
      const items = await qc.ensureQueryData(itemsQuery(into));
      const lp = (plans ?? []).filter((p) => p.list_id === into && p.status === "PENDING").map((p) => ({ recipeId: p.recipe_key, name: p.recipe_name, portions: p.portions }));
      // riadky, ktoré už v zozname presne sú (recept pridaný znova), sa neposielajú
      return listEntries(rows, adds, lp, items, find).filter((e) => !e.same);
    },
    [qc, listId, plans, find],
  );
}
