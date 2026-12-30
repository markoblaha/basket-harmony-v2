/**
 * Otvorené zoznamy vo výbere „kam to pridať“ (vejár, diktovanie): poradie ako na Domove a v Nákupoch,
 * prvý je najbližší nákup. Popis pod názvom: deň · počet položiek, alebo že sa v ňom práve nakupuje.
 */
import { useMemo } from "react";
import { useUserId } from "@/features/auth/AuthProvider";
import { t, tn } from "@/i18n";
import { useRecipePlans } from "@/features/recipes/api";
import { useHubSessions, useListStats, useLists } from "./api";
import { listDay } from "./dates";
import { compareTrips } from "./tripOrder";
import { listRecipeNames, useListTitle } from "./useListTitle";

export type OpenList = { id: string; name: string; day: string | null; sub: string; /** nakupuje v ňom niekto iný – položky pôjdu ako žiadosť */ others: boolean; recipes: string[] };

export function useOpenLists(householdId: string): OpenList[] {
  const lists = useLists(householdId).data;
  const stats = useListStats(householdId).data;
  const sessions = useHubSessions(householdId).data;
  const plans = useRecipePlans(householdId).data;
  const title = useListTitle(householdId);
  const me = useUserId();
  return useMemo(
    () =>
      (lists ?? [])
        .filter((l) => !l.completed_at)
        .sort((a, b) => compareTrips(a, b))
        .map((l) => {
          const busy = (sessions ?? []).filter((s) => s.list_id === l.id);
          return {
            id: l.id,
            name: title(l),
            day: l.planned_for?.slice(0, 10) ?? null,
            sub: busy.length ? t("plus.busy") : `${listDay(l)} · ${tn("li.items", stats?.get(l.id)?.open ?? 0)}`,
            others: busy.some((s) => s.shopper_id !== me),
            recipes: listRecipeNames(l.id, plans ?? []),
          };
        }),
    [lists, stats, sessions, plans, title, me],
  );
}
