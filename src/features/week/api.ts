/** Týždeň – údaje pre obrazovky: plány, nákupy, recepty a zloženie nákupov na jednom mieste. Výpočet je vo week.ts. */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { isoDay } from "@/features/lists/dates";
import { useLists } from "@/features/lists/api";
import { useFavorites, useRecipeLikes, useRecipePlans, useRecipes, type RecipePlan } from "@/features/recipes/api";
import { mergeIngredients } from "@/features/recipes/logic";
import { useHave } from "@/features/recipes/mk";
import type { Recipe } from "@/features/recipes/types";
import { mealDay, mealState, rateTrips, weekModel, weekStart, type MealState, type WeekData } from "./week";

export function useWeekData(householdId: string, enabled = true) {
  const q = useQuery({
    queryKey: ["health", householdId],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("health_data", { p_household_id: householdId });
      if (error) throw error;
      return data as unknown as WeekData;
    },
  });
  return useMemo(() => (q.data ? rateTrips(q.data.trips) : null), [q.data]);
}

/** Obľúbené a „Chcem“ z Ochutnávača celej domácnosti. */
export function useLiked(householdId: string) {
  const favs = useFavorites(householdId).data;
  const likes = useRecipeLikes(householdId).data;
  return useMemo(() => new Set([...(favs ?? []), ...(likes ?? []).map((l) => l.recipe_key)]), [favs, likes]);
}

export type Meal = { p: RecipePlan; r: Recipe | undefined; state: MealState; missing: number };

/** Jedlá a nákupy týždňa, ktorý sa začína daným pondelkom (predvolene tento). */
export function useWeek(householdId: string, monday?: string) {
  const plansQ = useRecipePlans(householdId);
  const listsQ = useLists(householdId);
  const recipes = useRecipes(householdId, { defer: true });
  const { isHome } = useHave();
  const today = isoDay(new Date());
  const mon = monday ?? weekStart(today);
  const plans = useMemo(() => plansQ.data ?? [], [plansQ.data]);
  const lists = useMemo(() => listsQ.data ?? [], [listsQ.data]);
  const meal = (p: RecipePlan): Meal => {
    const r = recipes.find(p.recipe_key);
    const linked = !!p.list_id && lists.some((l) => l.id === p.list_id);
    const missing = r && p.status === "PENDING" && !linked ? mergeIngredients([{ recipeId: r.id, portions: p.portions }], recipes.find).filter((row) => !row.sources.every((s) => isHome(s.recipeId, row))).length : 0;
    // recept sa ešte nenačítal (alebo už nie je) – radšej „treba nakúpiť“ ako nepravdivé „všetko máš“
    return { p, r, missing, state: mealState(p, lists, r ? missing : 1) };
  };
  const days = weekModel(plans, lists, mon).map((d) => ({ ...d, meals: d.meals.map(meal) }));
  const upcoming = plans
    .filter((p) => p.status === "PENDING" && (mealDay(p, lists) ?? "") >= today)
    .sort((a, b) => mealDay(a, lists)!.localeCompare(mealDay(b, lists)!));
  const all = days.flatMap((d) => d.meals);
  return {
    today,
    monday: mon,
    days,
    plans,
    lists,
    recipes,
    meal,
    /** Neuvarené od dneška (aj ďalšie týždne), najbližšie prvé. */
    upcoming,
    cooked: all.filter((m) => m.state === "cooked").length,
    left: all.filter((m) => m.state !== "cooked").length,
    isPending: plansQ.isPending || listsQ.isPending,
  };
}
export type Week = ReturnType<typeof useWeek>;
