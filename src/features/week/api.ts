/** Týždeň – údaje pre obrazovky: plány, nákupy, recepty a zloženie nákupov na jednom mieste. Výpočet je vo week.ts. */
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { isoDay } from "@/features/lists/dates";
import { useLists } from "@/features/lists/api";
import { useFavorites, useRecipeLikes, useRecipePlans, useRecipes, type RecipePlan } from "@/features/recipes/api";
import { mergeIngredients } from "@/features/recipes/logic";
import { useHave } from "@/features/recipes/mk";
import type { Recipe } from "@/features/recipes/types";
import { usedKey } from "./soon";
import { mealDay, mealState, rateTrips, weekModel, weekStart, type MealState, type RawTrip, type WeekData } from "./week";

function useRawWeeks(householdId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["health", householdId],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("health_data", { p_household_id: householdId });
      if (error) throw error;
      return data as unknown as WeekData;
    },
  });
}
export function useWeekData(householdId: string, enabled = true) {
  const q = useRawWeeks(householdId, enabled);
  return useMemo(() => (q.data ? rateTrips(q.data.trips) : null), [q.data]);
}
const NO_TRIPS: RawTrip[] = [];
/** Čo sa kedy nakúpilo (názov a oddelenie) – pre „Minúť čím skôr“. */
export const useBought = (householdId: string) => useRawWeeks(householdId, true).data?.trips ?? NO_TRIPS;

/* ------------------------------------------------------------------ už nie je, ako chutilo */
/** Potraviny, pri ktorých niekto z domácnosti povedal „už nie je“ (kľúč usedKey). */
export function useUsedUp(householdId: string) {
  return useQuery({
    queryKey: ["used-up", householdId],
    queryFn: async () => {
      const { data, error } = await supabase.from("used_up").select("name_key, bought_on").eq("household_id", householdId);
      if (error) throw error;
      return new Set((data ?? []).map((x) => usedKey(x.name_key, x.bought_on)));
    },
  });
}
export function useSetUsedUp(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { key: string; bought: string; used: boolean }) => {
      const { error } = await supabase.rpc("set_used_up", { p_household_id: householdId, p_name_key: v.key, p_bought_on: v.bought, p_used: v.used });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["used-up", householdId] }),
  });
}

/** again = false: „raz stačilo“, appka jedlo nenavrhne. note = poznámka domácnosti nabudúce. */
export type Taste = { recipe_key: string; again: boolean | null; note: string | null };
export function useTastes(householdId: string) {
  const q = useQuery({
    queryKey: ["taste", householdId],
    queryFn: async () => {
      const { data, error } = await supabase.from("recipe_taste").select("recipe_key, again, note").eq("household_id", householdId);
      if (error) throw error;
      return data as Taste[];
    },
  });
  return useMemo(() => new Map((q.data ?? []).map((x) => [x.recipe_key, x])), [q.data]);
}
export function useSetTaste(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: Taste) => {
      const { error } = await supabase.rpc("set_taste", { p_household_id: householdId, p_recipe_key: v.recipe_key, p_again: v.again, p_note: v.note });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["taste", householdId] }),
  });
}

/** Obľúbené a „Chcem“ z Ochutnávača celej domácnosti. */
export function useLiked(householdId: string) {
  const favs = useFavorites(householdId).data;
  const likes = useRecipeLikes(householdId).data;
  return useMemo(() => new Set([...(favs ?? []), ...(likes ?? []).map((l) => l.recipe_key)]), [favs, likes]);
}

export type Meal = { p: RecipePlan; r: Recipe | undefined; state: MealState; missing: number; /** Pri navarenom dopredu: plán, z ktorého zostane. */ from?: RecipePlan };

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
    const missing = r && p.status === "PENDING" && !p.leftover_of && !linked ? mergeIngredients([{ recipeId: r.id, portions: p.portions }], recipes.find).filter((row) => !row.sources.every((s) => isHome(s.recipeId, row))).length : 0;
    // recept sa ešte nenačítal (alebo už nie je) – radšej „treba nakúpiť“ ako nepravdivé „všetko máš“
    return { p, r, missing, state: mealState(p, lists, r ? missing : 1), from: p.leftover_of ? plans.find((x) => x.id === p.leftover_of) : undefined };
  };
  const days = weekModel(plans, lists, mon).map((d) => ({ ...d, meals: d.meals.map(meal) }));
  const upcoming = plans
    .filter((p) => p.status === "PENDING" && !p.leftover_of && (mealDay(p, lists) ?? "") >= today)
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
    left: all.filter((m) => m.state !== "cooked" && m.state !== "left").length,
    isPending: plansQ.isPending || listsQ.isPending,
  };
}
export type Week = ReturnType<typeof useWeek>;
