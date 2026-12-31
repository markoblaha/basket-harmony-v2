/** Recepty, ktoré pomôžu s výzvou týždňa – vyberá sa podľa surovín receptu, nič sa nevymýšľa. */
import { FOODS } from "@/features/recipes/foods";
import type { Recipe } from "@/features/recipes/types";
import { foodGroup, type FoodGroup } from "./groups";
import type { PartId } from "./score";

/** Skupiny surovín receptu (každá surovina raz). */
export function recipeGroups(r: Recipe): Record<FoodGroup, number> {
  const n: Record<FoodGroup, number> = { veg: 0, whole: 0, fish: 0, processed: 0, sweet: 0, other: 0 };
  for (const key of new Set(r.ingredients.map((i) => i.food || i.label || ""))) {
    const f = FOODS[key];
    const g = foodGroup(f?.name ?? key, f?.cat ?? "other");
    if (g) n[g]++;
  }
  return n;
}

const fits: Record<PartId, (g: Record<FoodGroup, number>) => boolean> = {
  veg: (g) => g.veg >= 4,
  whole: (g) => g.whole >= 1,
  fish: (g) => g.fish >= 1,
  // menej údenín a sladkého = jedlá, ktoré sa bez nich zaobídu a majú základ zo zeleniny
  processed: (g) => g.veg >= 2,
  sweet: (g) => g.veg >= 3,
};

/** seed = začiatok týždňa: výber sa počas týždňa nemení, ďalší týždeň sú iné recepty. */
export function recipesFor(part: PartId, recipes: Recipe[], seed: string, max = 8): Recipe[] {
  const s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const mix = (id: string) => [...id].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, s);
  return recipes
    .filter((r) => r.category !== "sladke")
    .filter((r) => { const g = recipeGroups(r); return !g.processed && !g.sweet && fits[part](g); })
    .map((r) => ({ r, k: mix(r.id) }))
    .sort((a, b) => a.k - b.k)
    .slice(0, max)
    .map((x) => x.r);
}

/** Z čoho sa varilo za posledné 4 týždne. */
export function cookedMix(keys: string[], find: (id: string) => Recipe | undefined) {
  const gs = keys.map((k) => find(k)).filter((r): r is Recipe => !!r).map(recipeGroups);
  return { all: keys.length, veg: gs.filter((g) => g.veg >= 2).length, fish: gs.filter((g) => g.fish > 0).length, whole: gs.filter((g) => g.whole > 0).length };
}
