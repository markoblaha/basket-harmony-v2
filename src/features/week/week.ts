/**
 * Týždeň – jeden výpočet pre Domov, Recepty → Týždeň, koniec nákupu aj koniec varenia (bez Reactu a databázy).
 *
 * Jedlo prejde tromi stavmi: naplánované → nakúpené → uvarené. Stav sa nikde neukladá, vyplýva z toho, čo človek aj tak
 * robí (recipe_plans, shopping_lists, health_data), takže nič netreba potvrdzovať navyše a nič sa nemôže rozísť.
 */
import { addDays, isoDay } from "@/features/lists/dates";
import { norm } from "@/mockup/kit";
import { foodGroup, type FoodGroup } from "./groups";

export type PlanLite = { id: string; recipe_key: string; recipe_name: string; portions: number; list_id: string | null; status: string; created_at: string; cooked_at: string | null; planned_on: string | null; meal?: string | null; /** Jedlo navarené dopredu: plán, z ktorého zostane. */ leftover_of?: string | null };
export type ListLite = { id: string; planned_for: string | null; completed_at: string | null };

export const shift = (iso: string, n: number) => isoDay(addDays(new Date(`${iso}T12:00:00`), n));
/** Pondelok týždňa, do ktorého deň patrí. */
export const weekStart = (iso: string) => shift(iso, -((new Date(`${iso}T12:00:00`).getDay() + 6) % 7));
export const weekDays = (monday: string) => Array.from({ length: 7 }, (_, i) => shift(monday, i));

/* ------------------------------------------------------------------ jedlá */
/** cooked = uvarené · left = navarené dopredu, netreba variť · ready = suroviny sú doma · listed = kúpia sa v nákupe · todo = suroviny ešte nikde nie sú. */
export type MealState = "cooked" | "left" | "ready" | "listed" | "todo";

/** missing = koľko surovín receptu nie je doma (len keď recept nemá nákup). */
export function mealState(p: PlanLite, lists: ListLite[], missing: number): MealState {
  if (p.status === "COOKED") return "cooked";
  if (p.leftover_of) return "left";
  const list = p.list_id ? lists.find((l) => l.id === p.list_id) : undefined;
  if (list) return list.completed_at ? "ready" : "listed";
  return missing ? "todo" : "ready";
}

/** Deň jedla: uvarené podľa skutočného dňa varenia, inak deň v pláne, inak deň nákupu. */
export function mealDay(p: PlanLite, lists: ListLite[]): string | null {
  if (p.status === "COOKED") return p.cooked_at ? isoDay(new Date(p.cooked_at)) : null;
  return p.planned_on || (p.list_id ? (lists.find((l) => l.id === p.list_id)?.planned_for ?? null) : null);
}

const rank = (m: string | null | undefined) => ({ breakfast: 0, lunch: 1, dinner: 3, snack: 4 })[m ?? ""] ?? 2;

export type WeekDay<P extends PlanLite = PlanLite, L extends ListLite = ListLite> = { k: string; meals: P[]; trips: L[] };

/** Sedem dní týždňa s jedlami (uvarené prvé) a nákupmi (dokončené podľa dňa nákupu, ostatné podľa plánu). */
export function weekModel<P extends PlanLite, L extends ListLite>(plans: P[], lists: L[], monday: string): WeekDay<P, L>[] {
  return weekDays(monday).map((k) => ({
    k,
    meals: plans
      .filter((p) => p.status !== "DISMISSED" && mealDay(p, lists) === k)
      .sort((a, b) => Number(b.status === "COOKED") - Number(a.status === "COOKED") || rank(a.meal) - rank(b.meal) || a.created_at.localeCompare(b.created_at)),
    trips: lists.filter((l) => (l.completed_at ? isoDay(new Date(l.completed_at)) : l.planned_for) === k).sort((a, b) => (a.completed_at ?? "9").localeCompare(b.completed_at ?? "9")),
  }));
}

/* ------------------------------------------------------------------ z čoho sú nákupy */
export type RawTrip = { d: string; items: [string, string | null][] };
export type WeekData = { trips: RawTrip[]; cooked: { d: string; key: string }[] };
export type Food = { name: string; g: FoodGroup };
export type Trip = { d: string; foods: Food[] };

export const rate = (items: [string, string | null][]): Food[] =>
  items.flatMap(([name, cat]) => {
    const g = foodGroup(name, cat);
    return g ? [{ name, g }] : [];
  });
export const rateTrips = (trips: RawTrip[]): Trip[] => trips.map((x) => ({ d: x.d, foods: rate(x.items) })).filter((x) => x.foods.length > 0);

/** Koľko rôznych druhov („Červená paprika“ a „Paprika“ sú jeden, „Jablko“ a „Jablká“ tiež). */
const ADJ = /^(cerven|zelen|zlt|biel|jarn|cerstv|bio|mlad|ladov|kysl|mrazen|susen|sladk|volne|slovensk|baby|mini)/;
export const kinds = (foods: Food[], g: FoodGroup) =>
  new Set(
    foods
      .filter((f) => f.g === g)
      .map((f) => {
        const w = norm(f.name).split(" ");
        return (w.find((x) => !ADJ.test(x)) ?? w[0]!).slice(0, 4);
      }),
  ).size;

export type MixId = "veg" | "whole" | "fish" | "less";
/** usual = koľko to býva v iných týždňoch domácnosti (null = ešte nie je s čím porovnať). */
export type MixRow = { id: MixId; n: number; usual: number | null; ok: boolean };
export type Mix = { foods: number; rows: MixRow[]; /** Koľko zo štyroch vecí sedí. */ good: number; /** Čo najviac chýba. */ need: Exclude<MixId, "less"> | null };

/** Menej potravín za týždeň = zloženie by bolo náhodné, neukáže sa. */
export const MIN_WEEK = 8;
/** Týždeň má aspoň toľko druhov zeleniny a ovocia; sladké a údeniny najviac pätinu potravín. */
const VEG_KINDS = 6;
const LESS_SHARE = 0.2;

const count = (foods: Food[], id: MixId) => (id === "veg" ? kinds(foods, "veg") : id === "less" ? foods.filter((f) => f.g === "sweet" || f.g === "processed").length : foods.filter((f) => f.g === id).length);

/** Zloženie nákupov jedného týždňa oproti tomu, čo táto domácnosť nakupuje zvyčajne (8 týždňov predtým). */
export function weekMix(trips: Trip[], monday: string): Mix | null {
  const of = (m: string) => trips.filter((x) => x.d >= m && x.d <= shift(m, 6)).flatMap((x) => x.foods);
  const now = of(monday);
  if (now.length < MIN_WEEK) return null;
  const past = Array.from({ length: 8 }, (_, i) => of(shift(monday, -7 * (i + 1)))).filter((f) => f.length >= MIN_WEEK);
  const ok: Record<MixId, (n: number) => boolean> = { veg: (n) => n >= VEG_KINDS, whole: (n) => n >= 2, fish: (n) => n >= 1, less: (n) => n <= now.length * LESS_SHARE };
  const rows = (["veg", "whole", "fish", "less"] as MixId[]).map((id) => {
    const n = count(now, id);
    return { id, n, usual: past.length >= 2 ? Math.round(past.reduce((a, f) => a + count(f, id), 0) / past.length) : null, ok: ok[id](n) };
  });
  const need = rows.find((r) => !r.ok && r.id === "veg") ?? rows.find((r) => !r.ok && r.id === "fish") ?? rows.find((r) => !r.ok && r.id === "whole");
  return { foods: now.length, rows, good: rows.filter((r) => r.ok).length, need: (need?.id as Mix["need"]) ?? null };
}

/**
 * Najzaujímavejšia pravdivá vec o práve dokončenom nákupe; null = nič výnimočné (potom appka radšej mlčí).
 * best = najviac druhov zeleniny a ovocia spomedzi nákupov za 8 týždňov; fish / whole = prvýkrát tento týždeň.
 */
export function tripNote(before: Trip[], items: [string, string | null][], today: string): { id: "best" | "veg" | "fish" | "whole"; n: number } | null {
  const foods = rate(items);
  const n = kinds(foods, "veg");
  const from = shift(today, -56);
  const past = before.filter((x) => x.d >= from && x.d <= today);
  if (n >= 5 && past.length >= 3 && past.every((x) => kinds(x.foods, "veg") < n)) return { id: "best", n };
  const week = before.filter((x) => x.d >= weekStart(today) && x.d <= today).flatMap((x) => x.foods);
  const first = (g: FoodGroup) => foods.some((f) => f.g === g) && !week.some((f) => f.g === g);
  if (first("fish")) return { id: "fish", n: 1 };
  if (n >= 3) return { id: "veg", n };
  if (first("whole")) return { id: "whole", n: 1 };
  return null;
}
