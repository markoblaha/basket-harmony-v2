/**
 * Učenie trasy obchodu (návrh 15. 12., bod 2 – pokyn majiteľa: „appka sa po 3–5 nákupoch naučí, v akom poradí
 * odškrtávam oddelenia“). Vstup sú minulé nákupy: kedy sa ktorá položka odškrtla. Pre každý nákup sa oddelenia
 * zoradia podľa prvého odškrtnutia a dostanú pomernú polohu 0…1 (prvé = 0, posledné = 1). Poloha oddelenia je
 * priemer z nákupov, v ktorých bolo aspoň dvakrát; ostatné ostávajú na mieste podľa bežného supermarketu (ROUTE).
 * Rovnaký prístup používajú appky Grocery – Smart Shopping List, Cart Companion či Grocery Flow (profil na obchod).
 *
 * Zámerne jednoduché a vysvetliteľné: žiadne „AI“, len priemer poradí; appka priznáva, z koľkých nákupov sa učila.
 */
import { storeRouteOrder } from "@/lib/categories";

export type TripTick = { cat: string; at: string };
export type LearnedRoute = { pos: Map<string, number>; trips: number };

/** Koľko nákupov treba, kým sa naučená trasa použije (dovtedy bežné poradie supermarketu). */
export const MIN_TRIPS = 3;

export function learnRoute(trips: TripTick[][], min = MIN_TRIPS): LearnedRoute | null {
  const sums = new Map<string, { s: number; n: number }>();
  let used = 0;
  for (const trip of trips) {
    const cats: string[] = [];
    for (const x of [...trip].sort((a, b) => a.at.localeCompare(b.at))) if (!cats.includes(x.cat)) cats.push(x.cat);
    if (cats.length < 2) continue; // jedno oddelenie o poradí nič nehovorí
    used++;
    cats.forEach((c, i) => {
      const v = sums.get(c) ?? { s: 0, n: 0 };
      v.s += i / (cats.length - 1);
      v.n++;
      sums.set(c, v);
    });
  }
  if (used < min) return null;
  const pos = new Map<string, number>();
  for (const [c, v] of sums) if (v.n >= 2) pos.set(c, v.s / v.n);
  return pos.size >= 2 ? { pos, trips: used } : null;
}

/**
 * Poradie oddelení pre nákup: naučené oddelenia podľa priemernej polohy, nenaučené medzi ne podľa bežného
 * supermarketu (poloha odhadnutá z poradia ROUTE, aby napr. mrazené ostali na konci).
 */
export function routeSort(cats: string[], learned: LearnedRoute | null): string[] {
  const base = (c: string) => storeRouteOrder(c);
  if (!learned) return [...cats].sort((a, b) => base(a) - base(b));
  const known = [...learned.pos.keys()];
  const max = Math.max(1, ...cats.map(base), ...known.map(base));
  const key = (c: string) => learned.pos.get(c) ?? base(c) / max;
  return [...cats].sort((a, b) => key(a) - key(b) || base(a) - base(b));
}
