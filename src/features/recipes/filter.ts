/*
 * Filter receptov (bod 13, pokyn majiteľa 16. 12.): jeden filter pre celú knihu – hlavná stránka Receptov aj každá
 * kategória. Zoradenie (Z toho, čo mám / Najrýchlejšie / Najlacnejšie), čas prípravy, náročnosť, mäso a „bez alergénu“.
 * Platí do zatvorenia appky (sessionStorage) – pri prechode medzi kategóriami a receptom sa nestratí, pri ďalšom
 * otvorení appky začína knihu čistú.
 *
 * Len skutočné údaje: pri receptoch z knihy čas a náročnosť zo stránky zdroja (bez nich recept filtrom neprejde),
 * alergény zo surovín (recept so surovinou bez údaja o alergénoch filtrom „bez alergénu“ neprejde).
 */
import { useSyncExternalStore } from "react";
import { ALLERGENS, type Allergen } from "./foods";
import { recipeAllergens } from "./kniha";
import type { Meat, Recipe } from "./types";

export type RSort = "have" | "fast" | "cheap";
export type RFilter = {
  sort: RSort;
  /** do koľkých minút (30, 60, 120) */
  time: number | null;
  diff: (1 | 2 | 3)[];
  meat: Meat | null;
  /** bez týchto alergénov */
  free: Allergen[];
};

export const EMPTY: RFilter = {
  sort: "have",
  time: null,
  diff: [],
  meat: null,
  free: [],
};
export const TIMES = [30, 60, 120] as const;
export const MEAT_OPTS: Meat[] = [
  "kuracie",
  "bravcove",
  "hovadzie",
  "ryby",
  "zverina",
  "bez",
];
/** Alergény, ktoré sú vo filtri hneď; ostatné po „Ďalšie“. */
export const MAIN_ALLERGENS: Allergen[] = [
  "lepok",
  "mlieko",
  "vajcia",
  "orechy",
  "arasidy",
  "soja",
];
export const MORE_ALLERGENS: Allergen[] = ALLERGENS.filter(
  (a) => !MAIN_ALLERGENS.includes(a),
);

/* ------------------------------------------------------------ čas zo stránky */
/**
 * Hranice času zo stránky zdroja: „30 min“, „1 h 30 min“, „2 h“ = presne; „< 45 min“ = najviac 45;
 * „> 60 min“ = viac ako 60 (horná hranica neznáma). „0 min“ a nečitateľné = nevieme.
 */
export function pageBounds(raw?: string | null): {
  max?: number;
  min?: number;
} {
  const s = raw?.trim();
  if (!s) return {};
  const lt = s.match(/^<\s*(\d+)\s*min$/);
  if (lt) return { max: Number(lt[1]) };
  const gt = s.match(/^>\s*(\d+)\s*min$/);
  if (gt) return { min: Number(gt[1]) + 1 };
  const m = s.match(/^(?:(\d+)\s*h)?\s*(?:(\d+)\s*min)?$/);
  if (!m || (!m[1] && !m[2])) return {};
  const v = Number(m[1] ?? 0) * 60 + Number(m[2] ?? 0);
  return v > 0 ? { max: v, min: v } : {};
}

/** Najdlhší možný čas receptu v minútach (undefined = nevieme). Vlastné recepty: zadané minúty. */
export function maxMinutes(r: Recipe): number | undefined {
  if (!r.book) return r.minutes > 0 ? r.minutes : undefined;
  return r.book.pageMax;
}
/** Kľúč pre „Najrýchlejšie“: známy čas, potom „viac ako …“, recepty bez času na koniec. */
function speedKey(r: Recipe): number {
  if (!r.book) return r.minutes > 0 ? r.minutes : 1e6;
  return r.book.pageMax ?? (r.book.pageMin ? r.book.pageMin + 0.5 : 1e6);
}
const difficultyOf = (r: Recipe) => (r.book ? r.book.pageDiff : r.difficulty);

/* ------------------------------------------------------------ filtrovanie */
const algCache = new WeakMap<Recipe, ReturnType<typeof recipeAllergens>>();
const allergensOf = (r: Recipe) => {
  let a = algCache.get(r);
  if (!a) algCache.set(r, (a = recipeAllergens(r)));
  return a;
};

export function passes(r: Recipe, f: RFilter): boolean {
  if (f.time) {
    const m = maxMinutes(r);
    if (m === undefined || m > f.time) return false;
  }
  if (f.diff.length) {
    const d = difficultyOf(r);
    if (!d || !f.diff.includes(d)) return false;
  }
  if (f.meat && r.meat !== f.meat) return false;
  if (f.free.length) {
    const a = allergensOf(r);
    if (a.unknown.length || f.free.some((x) => a.allergens.includes(x)))
      return false;
  }
  return true;
}

type Fact = { have: number; all: number; cost: number } | undefined;
/**
 * Zoradenie podľa voľby. Pri „Z toho, čo mám“ rozhoduje podiel surovín doma; `rank` (zhoda s hľadaným textom)
 * má prednosť len pri tomto predvolenom zoradení – keď si zvolíš Najrýchlejšie/Najlacnejšie, platí presne to.
 */
export function sortRecipes(
  list: Recipe[],
  sort: RSort,
  fact: (r: Recipe) => Fact,
  rank?: (r: Recipe) => number,
): Recipe[] {
  const ratio = (r: Recipe) => {
    const x = fact(r);
    return x ? x.have / Math.max(1, x.all) : 0;
  };
  const cost = (r: Recipe) => {
    const x = fact(r);
    return x && x.cost > 0 ? x.cost : 1e6;
  };
  const by =
    sort === "fast"
      ? (a: Recipe, b: Recipe) => speedKey(a) - speedKey(b)
      : sort === "cheap"
        ? (a: Recipe, b: Recipe) => cost(a) - cost(b)
        : (a: Recipe, b: Recipe) =>
            (rank ? rank(b) - rank(a) : 0) || ratio(b) - ratio(a);
  return [...list].sort(by);
}

/** Počet zapnutých volieb (odznak na tlačidle filtra); iné zoradenie ako predvolené sa ráta tiež. */
export const activeCount = (f: RFilter) =>
  (f.sort !== "have" ? 1 : 0) +
  (f.time ? 1 : 0) +
  f.diff.length +
  (f.meat ? 1 : 0) +
  f.free.length;
/** Filter niečo vyraďuje (nielen mení poradie). */
export const narrows = (f: RFilter) =>
  !!f.time || f.diff.length > 0 || !!f.meat || f.free.length > 0;

/* ------------------------------------------------------------ spoločný stav */
const KEY = "bh.recipeFilter";
let cur: RFilter = load();
const subs = new Set<() => void>();

function load(): RFilter {
  try {
    const v = JSON.parse(
      sessionStorage.getItem(KEY) ?? "null",
    ) as Partial<RFilter> | null;
    if (!v) return EMPTY;
    return {
      sort: v.sort === "fast" || v.sort === "cheap" ? v.sort : "have",
      time: TIMES.includes(v.time as 30) ? (v.time as number) : null,
      diff: (v.diff ?? []).filter(
        (d): d is 1 | 2 | 3 => d === 1 || d === 2 || d === 3,
      ),
      meat: MEAT_OPTS.includes(v.meat as Meat) ? (v.meat as Meat) : null,
      free: (v.free ?? []).filter((a): a is Allergen =>
        (ALLERGENS as readonly string[]).includes(a),
      ),
    };
  } catch {
    return EMPTY;
  }
}

export function setRecipeFilter(next: RFilter) {
  cur = next;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* bez úložiska platí filter do zatvorenia stránky */
  }
  subs.forEach((f) => f());
}

export function useRecipeFilter(): [RFilter, (f: RFilter) => void] {
  const f = useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => cur,
  );
  return [f, setRecipeFilter];
}
