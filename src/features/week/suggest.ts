/**
 * Návrh jedál na voľné dni týždňa (čistý výpočet). Vyberá len zo skutočných receptov knihy a vlastných, nič nevymýšľa.
 *
 * Čo rozhoduje, podľa váhy: čo ste už varili a máte radi (obľúbené, „Chcem“ z Ochutnávača) · čo týždňu chýba (ryba,
 * strukoviny) · spoločné čerstvé suroviny s jedlami, ktoré už v týždni sú (menej zvyškov) · cez pracovný týždeň rýchlejšie
 * jedlo. Neopakuje, čo sa varilo za posledné 3 týždne, ani dve jedlá tej istej kategórie za sebou.
 */
import { FOODS } from "@/features/recipes/foods";
import { maxMinutes } from "@/features/recipes/filter";
import type { Recipe } from "@/features/recipes/types";
import { foodGroup, type FoodGroup } from "./groups";
import { shift } from "./week";

const groupCache = new Map<string, Record<FoodGroup, number>>();
/** Skupiny surovín receptu (každá surovina raz). */
export function recipeGroups(r: Recipe): Record<FoodGroup, number> {
  const hit = r.mine ? undefined : groupCache.get(r.id);
  if (hit) return hit;
  const n: Record<FoodGroup, number> = { veg: 0, whole: 0, fish: 0, processed: 0, sweet: 0, other: 0 };
  for (const key of new Set(r.ingredients.map((i) => i.food || i.label || ""))) {
    const f = FOODS[key];
    const g = foodGroup(f?.name ?? key, f?.cat ?? "other");
    if (g) n[g]++;
  }
  if (!r.mine) groupCache.set(r.id, n);
  return n;
}

/** Druhy jedál, z ktorých sa dá najesť (bez sladkého, raňajok, chleba a prílohových receptov). */
const MAIN = new Set(["polievky", "maso", "hydina", "ryby", "cestoviny", "ryza", "muctne", "bezmasa", "salaty", "pizza"]);
const NOT_MAIN = new Set(["vyvary", "chlieb", "knedle", "sendvice"]);
export const isMainDish = (r: Recipe) => MAIN.has(r.category) && !NOT_MAIN.has(r.sub ?? "");

/** Prečo je jedlo v návrhu – ukáže sa jedno, najsilnejšie. */
export type Why = "fav" | "again" | "fish" | "whole" | "shared" | "quick" | "new";
export type Pick = { day: string; r: Recipe; why: Why; /** Spoločná čerstvá surovina (why = shared). */ food?: string };

export type SuggestInput = {
  recipes: Recipe[];
  days: string[];
  /** Jedlá, ktoré v týždni už sú (naplánované aj uvarené). */
  inWeek: Recipe[];
  /** Uvarené a naplánované: kľúč receptu a posledný deň. */
  history: { key: string; day: string }[];
  liked: Set<string>;
  today: string;
  /** Iný návrh = iné číslo. */
  seed: number;
  /** Recepty, ktoré človek v tomto návrhu odmietol. */
  skip?: Set<string>;
  /** „Raz stačilo“ – už nenavrhovať. */
  never?: Set<string>;
};

const hash = (s: string, seed: number) => {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
/** Čerstvé suroviny, ktoré sa oplatí dojesť (nie cibuľa a cesnak, tie sú všade). */
const fresh = (r: Recipe) => new Set(r.ingredients.map((i) => i.food).filter((k) => FOODS[k]?.cat === "produce" && !/cibul|cesnak|zemiak|citron|petrzlen|mrkv/.test(k)));
const weekday = (d: string) => new Date(`${d}T12:00:00`).getDay();

export function suggestMeals({ recipes, days, inWeek, history, liked, today, seed, skip, never }: SuggestInput): Pick[] {
  const recent = new Set(history.filter((h) => h.day >= shift(today, -21)).map((h) => h.key));
  const before = new Set(history.map((h) => h.key));
  const pool = recipes.filter((r) => isMainDish(r) && !recent.has(r.id) && !skip?.has(r.id) && !never?.has(r.id) && (r.mine || !!r.book?.photos));
  const out: Pick[] = [];
  const week = [...inWeek];
  for (const day of days) {
    const prev = out[out.length - 1]?.r;
    const has = (g: FoodGroup) => week.some((r) => recipeGroups(r)[g] > 0);
    const needFish = !week.some((r) => r.category === "ryby" || r.meat === "ryby");
    const needWhole = !has("whole");
    const soups = week.filter((r) => r.category === "polievky").length;
    const freshNow = new Set(week.flatMap((r) => [...fresh(r)]));
    // čo týždňu chýba, je každým ďalším dňom návrhu dôležitejšie
    const late = out.length * 0.35;
    const wd = weekday(day);
    const limit = wd === 0 || wd === 6 ? 150 : 60;
    let best: { r: Recipe; v: number; why: Why; food?: string } | null = null;
    for (const r of pool) {
      if (week.includes(r)) continue;
      const min = maxMinutes(r);
      if (min !== undefined && min > limit) continue;
      if (r.category === "polievky" && soups >= 1) continue;
      const g = recipeGroups(r);
      let v = hash(r.id, seed) * 2.2;
      const why: [number, Why, string?][] = [[0.1, before.has(r.id) ? "again" : "new"]];
      const add = (n: number, w: Why, food?: string) => {
        v += n;
        why.push([n, w, food]);
      };
      if (liked.has(r.id)) add(2.4, "fav");
      else if (before.has(r.id)) add(1.2, "again");
      if (needFish && (r.category === "ryby" || r.meat === "ryby")) add(1.9 + late, "fish");
      if (needWhole && g.whole > 0) add(1.3 + late, "whole");
      const same = [...fresh(r)].filter((k) => freshNow.has(k));
      if (same.length) add(Math.min(0.8, same.length * 0.4), "shared", FOODS[same[0]!]?.name);
      if (min !== undefined && min <= 30 && limit === 60) add(0.5, "quick");
      if (min === undefined && !r.mine) v -= 0.6;
      if (g.veg >= 3) v += 0.5;
      if (g.processed) v -= 0.8;
      if (prev && (prev.category === r.category || (prev.meat !== "bez" && prev.meat === r.meat))) v -= 2;
      if (!needFish && (r.category === "ryby" || r.meat === "ryby")) v -= 1.5;
      if (r.meat !== "bez" && week.filter((x) => x.meat === r.meat).length >= 2) v -= 1.5;
      if (!best || v > best.v) {
        const top = why.sort((a, b) => b[0] - a[0])[0]!;
        best = { r, v, why: top[1], food: top[2] };
      }
    }
    if (!best) continue;
    out.push({ day, r: best.r, why: best.why, ...(best.food ? { food: best.food } : {}) });
    week.push(best.r);
  }
  return out;
}

/** Jeden recept na to, čo týždňu chýba (obľúbené prednostne); null = nič vhodné. */
export function recipeFor(need: "veg" | "whole" | "fish", recipes: Recipe[], liked: Set<string>, avoid: Set<string>, seed: string): Recipe | null {
  const s = [...seed].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const ok = (r: Recipe) => {
    const g = recipeGroups(r);
    return need === "fish" ? r.category === "ryby" || r.meat === "ryby" : need === "whole" ? g.whole >= 1 : g.veg >= 4;
  };
  return recipes.filter((r) => isMainDish(r) && !avoid.has(r.id) && (r.mine || !!r.book?.photos) && ok(r)).map((r) => ({ r, v: hash(r.id, s) + (liked.has(r.id) ? 1 : 0) - ((maxMinutes(r) ?? 90) > 60 ? 0.5 : 0) })).sort((a, b) => b.v - a.v)[0]?.r ?? null;
}
