import { describe, expect, it } from "vitest";
import { learnRoute, routeSort } from "./route";

const trip = (cats: string[]) => cats.map((cat, i) => ({ cat, at: `2026-12-0${i + 1}T10:00:00Z` }));

describe("učenie trasy obchodu", () => {
  it("bez dosť nákupov sa neučí – bežné poradie supermarketu", () => {
    const l = learnRoute([trip(["dairy_eggs", "produce"]), trip(["dairy_eggs", "produce"])]);
    expect(l).toBeNull();
    expect(routeSort(["dairy_eggs", "frozen", "produce"], l)).toEqual(["produce", "dairy_eggs", "frozen"]);
  });
  it("po 3 nákupoch dá oddelenia v poradí, v akom ich človek odškrtáva", () => {
    const t = trip(["dairy_eggs", "bakery", "produce"]);
    const l = learnRoute([t, t, t]);
    expect(l?.trips).toBe(3);
    expect(routeSort(["produce", "bakery", "dairy_eggs"], l)).toEqual(["dairy_eggs", "bakery", "produce"]);
  });
  it("nenaučené oddelenie ostane podľa bežného poradia (mrazené na konci)", () => {
    const t = trip(["dairy_eggs", "produce"]);
    const l = learnRoute([t, t, t]);
    expect(routeSort(["frozen", "produce", "dairy_eggs"], l).at(-1)).toBe("frozen");
  });
  it("nákup s jedným oddelením sa nepočíta", () => {
    const t = trip(["dairy_eggs", "produce"]);
    expect(learnRoute([t, t, trip(["produce"])])).toBeNull();
  });
});
