/**
 * Minúť čím skôr (čistý výpočet): čo sa nakúpilo, čoskoro sa pokazí a nemá to v pláne žiadne jedlo.
 *
 * Trvanlivosť je rovnaká tabuľka, akou sa plán delí do nákupov (keepDays) – opatrný odhad, nie dátum z obalu. Berie len
 * potraviny, ktoré appka pozná podľa názvu z receptov, a len tie, z ktorých vie niečo uvariť. Iné radšej neukáže.
 */
import { addDays, isoDay } from "@/features/lists/dates";
import { FOODS } from "@/features/recipes/foods";
import { maxMinutes } from "@/features/recipes/filter";
import { keepDays } from "@/features/recipes/split";
import type { Recipe } from "@/features/recipes/types";
import { norm } from "@/mockup/kit";
import { isMainDish } from "./suggest";
import type { PlanLite, RawTrip } from "./week";

const shift = (iso: string, n: number) => isoDay(addDays(new Date(`${iso}T12:00:00`), n));
/** Najviac toľko dní pred koncom sa to ukáže. */
const SOON = 3;
const MAX = 3;
/** Z mliečnych len to, čo sa kupuje na varenie – mlieko a jogurt sa minú samy. */
const COOKING = /smotan|mozzarell|ricott|mascarpon|tvaroh|bryndz|feta|balkansk/;

let names: Map<string, string> | null = null;
/** Názov z nákupu → potravina z receptov. */
const foodOf = (name: string) => (names ??= new Map(Object.entries(FOODS).map(([k, f]) => [norm(f.name), k]))).get(norm(name));

export type SoonFood = { food: string; name: string; bought: string; /** Posledný deň, keď by to ešte malo byť v poriadku. */ until: string };
export const usedKey = (food: string, bought: string) => `${food}|${bought}`;
const uses = (r: Recipe | undefined, food: string) => !!r?.ingredients.some((i) => i.food === food);

export function soonFoods(x: { trips: RawTrip[]; plans: PlanLite[]; find: (id: string) => Recipe | undefined; recipes: Recipe[]; used: Set<string>; today: string }): SoonFood[] {
  const out = new Map<string, SoonFood>();
  for (const trip of x.trips) {
    if (trip.d > x.today || trip.d < shift(x.today, -8)) continue;
    for (const [name, cat] of trip.items) {
      const food = foodOf(name);
      if (!food || !(cat === "produce" || cat === "meat_fish" || (cat === "dairy_eggs" && COOKING.test(norm(name))))) continue;
      const keep = keepDays(name, cat);
      if (keep === Infinity) continue;
      const until = shift(trip.d, keep);
      // kúpené znova → platí novší nákup
      const had = out.get(food);
      if (!had || had.until < until) out.set(food, { food, name: FOODS[food]!.name, bought: trip.d, until });
    }
  }
  return [...out.values()]
    .filter((f) => f.until >= x.today && f.until <= shift(x.today, SOON) && !x.used.has(usedKey(f.food, f.bought)))
    .filter((f) => !x.plans.some((p) => p.status !== "DISMISSED" && (p.status === "PENDING" || isoDay(new Date(p.cooked_at ?? 0)) >= f.bought) && uses(x.find(p.recipe_key), f.food)))
    .filter((f) => x.recipes.some((r) => isMainDish(r) && uses(r, f.food)))
    .sort((a, b) => a.until.localeCompare(b.until) || a.name.localeCompare(b.name, "sk"))
    .slice(0, MAX);
}

/** Hlavné jedlo, ktoré z nich minie najviac (obľúbené a rýchlejšie prednostne). */
export function soonRecipe(foods: SoonFood[], recipes: Recipe[], liked: Set<string>, avoid: Set<string>): { r: Recipe; n: number } | null {
  let best: { r: Recipe; n: number; v: number } | null = null;
  for (const r of recipes) {
    if (!isMainDish(r) || avoid.has(r.id) || !(r.mine || r.book?.photos)) continue;
    const n = foods.filter((f) => uses(r, f.food)).length;
    if (!n) continue;
    const v = n * 10 + (uses(r, foods[0]!.food) ? 4 : 0) + (liked.has(r.id) ? 3 : 0) - (maxMinutes(r) ?? 90) / 60;
    if (!best || v > best.v) best = { r, n, v };
  }
  return best && { r: best.r, n: best.n };
}
