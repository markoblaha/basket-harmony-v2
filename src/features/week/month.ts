/** Mesiac ako mozaika (čistý výpočet): dni s jedlami a pár pravdivých čísel o tom, čo sa varilo. */
import { isoDay } from "@/features/lists/dates";
import { shift, weekModel, weekStart, type ListLite, type PlanLite, type WeekDay } from "./week";

/** Mesiac „RRRR-MM“, v ktorom je väčšina týždňa (štvrtok). */
export const monthOf = (monday: string) => shift(monday, 3).slice(0, 7);
export const shiftMonth = (ym: string, n: number) => {
  const d = new Date(`${ym}-15T12:00:00`);
  d.setMonth(d.getMonth() + n);
  return isoDay(d).slice(0, 7);
};

export function monthModel<P extends PlanLite, L extends ListLite>(plans: P[], lists: L[], ym: string) {
  const weeks: { monday: string; days: WeekDay<P, L>[] }[] = [];
  for (let m = weekStart(`${ym}-01`); m.slice(0, 7) <= ym; m = shift(m, 7)) weeks.push({ monday: m, days: weekModel(plans, lists, m) });
  const cooked = plans.filter((p) => p.status === "COOKED" && !!p.cooked_at);
  const day = (p: P) => isoDay(new Date(p.cooked_at!));
  const now = cooked.filter((p) => day(p).startsWith(ym));
  const first = new Map<string, string>();
  for (const p of cooked) if (!first.has(p.recipe_key) || day(p) < first.get(p.recipe_key)!) first.set(p.recipe_key, day(p));
  const times = new Map<string, { p: P; n: number }>();
  for (const p of now) times.set(p.recipe_key, { p, n: (times.get(p.recipe_key)?.n ?? 0) + 1 });
  const top = [...times.values()].sort((a, b) => b.n - a.n)[0];
  return {
    weeks,
    cooked: now.length,
    /** Uvarené prvýkrát (pokiaľ siaha história v appke). */
    fresh: [...times.keys()].filter((k) => first.get(k)!.startsWith(ym)).length,
    top: top && top.n >= 2 ? top : null,
  };
}
