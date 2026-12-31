/**
 * Zdravé nákupy – výpočet (bez Reactu a bez databázy). Vstup je health_data: čo sa naozaj kúpilo a uvarilo.
 *
 * Prečo za 4 týždne a nie za jeden nákup: malý nákup (3–4 veci) alebo doplnenie múky a cukru by dali náhodnú známku.
 * Prečo podiely a nie počty: výsledok potom nezávisí od veľkosti domácnosti ani od toho, koľko sa nakupuje.
 * Rovnako hodnotia nákupy odborné indexy (Grocery Purchase Quality Index, francúzsky Healthy Purchase Index) – podľa
 * podielu skupín potravín. Hranice a váhy nižšie sú však nastavenie tejto appky, nie zdravotné vyšetrenie.
 *
 * Nič sa neukladá: skóre, výzva aj odznaky sa vždy spočítajú z nákupov, takže opravený bloček opraví aj ich.
 */
import { addDays, isoDay } from "@/features/lists/dates";
import { norm } from "@/mockup/kit";
import { foodGroup, type FoodGroup } from "./groups";

export type RawTrip = { d: string; items: [string, string | null][] };
export type HealthData = { trips: RawTrip[]; cooked: { d: string; key: string }[] };

export type Food = { name: string; g: FoodGroup };
export type Trip = { d: string; foods: Food[] };

export const WINDOW_DAYS = 28;
/** Menej potravín za 4 týždne = skóre sa neukáže (bolo by náhodné). */
export const MIN_FOODS = 15;
/** Najmenej toľko potravín, aby mal zmysel obrázok jedného nákupu. */
export const MIN_TRIP = 3;

export const rate = (items: [string, string | null][]): Food[] => items.flatMap(([name, cat]) => {
  const g = foodGroup(name, cat);
  return g ? [{ name, g }] : [];
});
export const rateTrips = (trips: RawTrip[]): Trip[] => trips.map((x) => ({ d: x.d, foods: rate(x.items) })).filter((x) => x.foods.length > 0);

/* ------------------------------------------------------------------ skóre 0–100 */
export type PartId = "veg" | "whole" | "fish" | "processed" | "sweet";
/**
 * full = podiel potravín, pri ktorom má časť plný počet bodov; zero = podiel, pri ktorom má nula (len pri „menej je lepšie“).
 * Príklad: zelenina a ovocie majú 40 bodov, plný počet pri 35 % potravín v nákupoch.
 */
export const PARTS: { id: PartId; max: number; full: number; zero?: number }[] = [
  { id: "veg", max: 40, full: 0.35 },
  { id: "whole", max: 15, full: 0.1 },
  { id: "fish", max: 10, full: 0.04 },
  { id: "processed", max: 15, full: 0.03, zero: 0.15 },
  { id: "sweet", max: 20, full: 0.08, zero: 0.3 },
];
export type Part = { id: PartId; max: number; pts: number; n: number; share: number };
export type Score = { total: number; n: number; parts: Part[] };

const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function score(foods: Food[]): Score | null {
  const n = foods.length;
  if (n < MIN_FOODS) return null;
  const parts = PARTS.map((p) => {
    const cnt = foods.filter((f) => f.g === p.id).length;
    const share = cnt / n;
    const k = p.zero === undefined ? clamp(share / p.full) : clamp((p.zero - share) / (p.zero - p.full));
    return { id: p.id, max: p.max, pts: k * p.max, n: cnt, share };
  });
  return { total: Math.round(parts.reduce((a, p) => a + p.pts, 0)), n, parts };
}

/** Úroveň podľa skóre (názvy v i18n hl.level.*). */
export const LEVELS = [0, 40, 60, 80] as const;
export const levelOf = (total: number) => LEVELS.filter((x) => total >= x).length - 1;

const between = (trips: Trip[], from: string, to: string) => trips.filter((x) => x.d >= from && x.d <= to);
const foodsOf = (trips: Trip[]) => trips.flatMap((x) => x.foods);
const day = (iso: string, n: number) => isoDay(addDays(new Date(`${iso}T12:00:00`), n));

/** Skóre za 4 týždne, ktoré sa končia daným dňom (vrátane). */
export const scoreAt = (trips: Trip[], end: string) => score(foodsOf(between(trips, day(end, 1 - WINDOW_DAYS), end)));

/** Vývoj: skóre na konci posledných `weeks` týždňov (posledné = dnes); null = málo potravín. */
export const history = (trips: Trip[], today: string, weeks = 8) =>
  Array.from({ length: weeks }, (_, i) => {
    const d = day(today, -7 * (weeks - 1 - i));
    return { d, total: scoreAt(trips, d)?.total ?? null };
  });

/* ------------------------------------------------------------------ výzva týždňa
 * Pomáha tam, kde domácnosť stráca body. Vyberá sa zo stavu pred začiatkom týždňa, aby sa počas neho nemenila, a strieda sa
 * medzi oblasťami, kde je čo získať – inak by tá istá domácnosť dostala každý týždeň to isté.
 */
export type Challenge = { id: PartId; done: number; goal: number; ok: boolean; /** „Najviac“ namiesto „aspoň“: menej je lepšie. */ less: boolean };

/** Pondelok týždňa, do ktorého deň patrí. */
export function weekStart(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  return isoDay(addDays(d, -((d.getDay() + 6) % 7)));
}
/** Koľko rôznych druhov („Červená paprika“ a „Paprika“ sú jeden, „Jablko“ a „Jablká“ tiež). */
const ADJ = /^(cerven|zelen|zlt|biel|jarn|cerstv|bio|mlad|ladov|kysl|mrazen|susen|sladk|volne|slovensk|baby|mini)/;
export const kinds = (foods: Food[], g: FoodGroup) =>
  new Set(foods.filter((f) => f.g === g).map((f) => { const w = norm(f.name).split(" "); return (w.find((x) => !ADJ.test(x)) ?? w[0]!).slice(0, 4); })).size;

/** Aspoň toľko bodov musí byť v oblasti čo získať, aby mala vlastnú výzvu. */
const MIN_GAIN = 3;

export function challenge(trips: Trip[], today: string): Challenge | null {
  const mon = weekStart(today);
  const base = scoreAt(trips, day(mon, -1));
  if (!base) return null;
  const open = base.parts.filter((p) => p.max - p.pts >= MIN_GAIN).sort((a, b) => b.max - b.pts - (a.max - a.pts));
  const week = Math.round(new Date(`${mon}T00:00:00Z`).getTime() / 604800000);
  // Všetko takmer naplno: udržať pestrosť zeleniny a ovocia.
  const id = open.length ? open[week % open.length]!.id : "veg";
  const now = foodsOf(between(trips, mon, today));
  const n = now.filter((f) => f.g === id).length;
  const more = (done: number, goal: number): Challenge => ({ id, done: Math.min(done, goal), goal, ok: done >= goal, less: false });
  if (id === "veg") return more(kinds(now, "veg"), 5);
  if (id === "whole") return more(n, 2);
  if (id === "fish") return more(n, 1);
  return { id, done: n, goal: 1, ok: n <= 1, less: true };
}

/* ------------------------------------------------------------------ odznaky – raz získaný už nezmizne */
export type BadgeId = "first" | "rainbow" | "legume" | "fish" | "nomeat" | "score60" | "score80" | "cook10" | "explore";
export type Badge = { id: BadgeId; n: number; goal: number; got: boolean };

export function badges(trips: Trip[], cooked: HealthData["cooked"]): Badge[] {
  const byWeek = new Map<string, Food[]>();
  for (const x of trips) byWeek.set(weekStart(x.d), [...(byWeek.get(weekStart(x.d)) ?? []), ...x.foods]);
  const weeks = [...byWeek.values()];
  const weeksWith = (ok: (foods: Food[]) => boolean) => weeks.filter(ok).length;
  const best = Math.max(0, ...[...new Set(trips.map((x) => x.d))].map((d) => scoreAt(trips, d)?.total ?? 0));
  const make = (id: BadgeId, n: number, goal: number): Badge => ({ id, n: Math.min(n, goal), goal, got: n >= goal });
  return [
    make("first", trips.filter((x) => x.foods.length >= MIN_TRIP).length, 1),
    make("rainbow", Math.max(0, ...weeks.map((f) => kinds(f, "veg"))), 7),
    make("legume", weeksWith((f) => f.some((x) => x.g === "whole")), 4),
    make("fish", weeksWith((f) => f.some((x) => x.g === "fish")), 4),
    make("nomeat", weeksWith((f) => f.length >= 8 && !f.some((x) => x.g === "processed")), 3),
    make("score60", best, 60),
    make("score80", best, 80),
    make("cook10", cooked.length, 10),
    make("explore", new Set(cooked.map((x) => x.key)).size, 15),
  ];
}

/** Čo priniesol práve dokončený nákup: jeho potraviny, nové odznaky a či splnil výzvu týždňa. */
export function tripResult(before: Trip[], cooked: HealthData["cooked"], items: [string, string | null][], today: string) {
  const foods = rate(items);
  if (foods.length < MIN_TRIP) return null;
  const after = [...before, { d: today, foods }];
  const had = new Set(badges(before, cooked).filter((b) => b.got).map((b) => b.id));
  const was = challenge(before, today);
  const now = challenge(after, today);
  return {
    foods,
    good: foods.filter((f) => f.g === "veg" || f.g === "whole" || f.g === "fish").length,
    newBadges: badges(after, cooked).filter((b) => b.got && !had.has(b.id)),
    challenge: now,
    challengeDone: !!now && !now.less && now.ok && !was?.ok,
  };
}
export type TripResult = NonNullable<ReturnType<typeof tripResult>>;
