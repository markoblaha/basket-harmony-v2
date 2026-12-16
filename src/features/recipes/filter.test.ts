import { describe, expect, it } from "vitest";
import {
  EMPTY,
  activeCount,
  pageBounds,
  passes,
  sortRecipes,
  type RFilter,
} from "./filter";
import type { Recipe } from "./types";

const R = (
  id: string,
  o: Partial<Recipe> = {},
  book?: Partial<NonNullable<Recipe["book"]>>,
): Recipe =>
  ({
    id,
    name: id,
    category: "polievky",
    meat: "bez",
    minutes: 30,
    difficulty: 1,
    portions: 4,
    hue: 0,
    icon: "",
    tags: [],
    source: "",
    ingredients: [{ food: "sol", qty: 1, unit: "g" }],
    steps: [],
    ...o,
    ...(book
      ? {
          book: {
            photos: 0,
            cuisine: "",
            tools: [],
            store: "",
            sources: [],
            ...book,
          },
        }
      : {}),
  }) as Recipe;
const F = (o: Partial<RFilter>): RFilter => ({ ...EMPTY, ...o });

describe("Filter receptov – čas zo stránky", () => {
  it("číta presné časy, pásma a „viac ako“", () => {
    expect(pageBounds("30 min")).toEqual({ max: 30, min: 30 });
    expect(pageBounds("1 h 30 min")).toEqual({ max: 90, min: 90 });
    expect(pageBounds("2 h")).toEqual({ max: 120, min: 120 });
    expect(pageBounds("< 45 min")).toEqual({ max: 45 });
    expect(pageBounds("> 60 min")).toEqual({ min: 61 });
    expect(pageBounds("0 min")).toEqual({});
    expect(pageBounds(undefined)).toEqual({});
  });

  it("recept z knihy bez času zo stránky filtrom času neprejde (nič vymyslené)", () => {
    expect(passes(R("a", { minutes: 20 }, {}), F({ time: 30 }))).toBe(false);
    expect(passes(R("b", {}, { pageMax: 45 }), F({ time: 60 }))).toBe(true);
    expect(passes(R("c", {}, { pageMax: 45 }), F({ time: 30 }))).toBe(false);
    expect(passes(R("d", {}, { pageMin: 61 }), F({ time: 120 }))).toBe(false);
    // vlastný recept: zadané minúty
    expect(passes(R("e", { minutes: 25, mine: true }), F({ time: 30 }))).toBe(
      true,
    );
  });

  it("náročnosť z knihy len zo stránky", () => {
    expect(passes(R("a", { difficulty: 1 }, {}), F({ diff: [1] }))).toBe(false);
    expect(passes(R("b", {}, { pageDiff: 1 }), F({ diff: [1, 2] }))).toBe(true);
  });
});

describe("Filter receptov – alergény a mäso", () => {
  it("bez alergénu vyradí recept s ním aj recept so surovinou bez údaja", () => {
    const muka = R("a", {
      ingredients: [{ food: "muka", qty: 100, unit: "g" }],
    });
    const nezname = R("b", {
      ingredients: [
        { food: "xyz_neznama", label: "Neznáma vec", qty: 1, unit: "ks" },
      ],
    });
    const sol = R("c");
    expect(passes(muka, F({ free: ["lepok"] }))).toBe(false);
    expect(passes(muka, F({ free: ["mlieko"] }))).toBe(true);
    expect(passes(nezname, F({ free: ["mlieko"] }))).toBe(false);
    expect(passes(sol, F({ free: ["lepok", "mlieko"] }))).toBe(true);
  });

  it("mäso", () => {
    expect(passes(R("a", { meat: "kuracie" }), F({ meat: "kuracie" }))).toBe(
      true,
    );
    expect(passes(R("b", { meat: "bez" }), F({ meat: "kuracie" }))).toBe(false);
  });
});

describe("Filter receptov – zoradenie a odznak", () => {
  const list = [
    R("pomaly", {}, { pageMax: 90 }),
    R("bez_casu", {}, {}),
    R("rychly", {}, { pageMax: 20 }),
    R("dlhy", {}, { pageMin: 121 }),
  ];
  const none = () => undefined;

  it("najrýchlejšie: známy čas, potom „viac ako“, bez času na koniec", () => {
    expect(sortRecipes(list, "fast", none).map((r) => r.id)).toEqual([
      "rychly",
      "pomaly",
      "dlhy",
      "bez_casu",
    ]);
  });

  it("najlacnejšie: recepty bez ceny na koniec", () => {
    const cost: Record<string, number> = { pomaly: 5, rychly: 2, dlhy: 0 };
    const fact = (r: Recipe) =>
      r.id in cost ? { have: 0, all: 1, cost: cost[r.id]! } : undefined;
    expect(
      sortRecipes(list, "cheap", fact)
        .map((r) => r.id)
        .slice(0, 2),
    ).toEqual(["rychly", "pomaly"]);
  });

  it("z toho, čo mám: zhoda s hľadaným textom má prednosť, potom podiel doma", () => {
    const fact = (r: Recipe) => ({
      have: r.id === "pomaly" ? 3 : 1,
      all: 3,
      cost: 1,
    });
    expect(sortRecipes(list, "have", fact)[0]!.id).toBe("pomaly");
    expect(
      sortRecipes(list, "have", fact, (r) => (r.id === "dlhy" ? 1 : 0))[0]!.id,
    ).toBe("dlhy");
  });

  it("odznak ráta každú zapnutú voľbu", () => {
    expect(activeCount(EMPTY)).toBe(0);
    expect(
      activeCount(F({ sort: "fast", time: 30, diff: [1, 2], free: ["lepok"] })),
    ).toBe(5);
  });
});
