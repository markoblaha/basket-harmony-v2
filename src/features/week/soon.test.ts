import { describe, expect, it } from "vitest";
import type { Recipe } from "@/features/recipes/types";
import { monthModel, monthOf, shiftMonth } from "./month";
import { soonFoods, soonRecipe, usedKey } from "./soon";
import { suggestMeals } from "./suggest";
import type { PlanLite, RawTrip } from "./week";

const rec = (id: string, ...foods: string[]) => ({ id, name: id, category: "maso", meat: "bez", minutes: 30, portions: 4, mine: true, tags: [], steps: [], ingredients: foods.map((food) => ({ food, qty: 1, unit: "ks" })) }) as unknown as Recipe;
const plan = (id: string, o: Partial<PlanLite> = {}): PlanLite => ({ id, recipe_key: id, recipe_name: id, portions: 4, list_id: null, status: "PENDING", created_at: "2027-01-10T10:00:00Z", cooked_at: null, planned_on: null, meal: null, ...o });
const recipes = [rec("huby", "sampinony"), rec("obe", "sampinony", "spenat"), rec("ine", "cibula")];
const find = (k: string) => recipes.find((r) => r.id === k);
const trips: RawTrip[] = [{ d: "2027-01-14", items: [["Šampiňóny", "produce"], ["Špenát mladý", "produce"], ["Cibuľa", "produce"], ["Mlieko polotučné", "dairy_eggs"]] }];
const ask = (o: Partial<Parameters<typeof soonFoods>[0]> = {}) => soonFoods({ trips, plans: [], find, recipes, used: new Set(), today: "2027-01-15", ...o }).map((f) => f.food);

describe("minúť čím skôr", () => {
  it("ukáže len to, čo sa čoskoro pokazí; cibuľa vydrží a mlieko sa minie samo", () => {
    expect(ask()).toEqual(["sampinony", "spenat"]);
    expect(ask({ today: "2027-01-18" })).toEqual([]);
  });
  it("nie to, čo má v pláne jedlo, sa už uvarilo alebo už nie je", () => {
    expect(ask({ plans: [plan("huby")] })).toEqual(["spenat"]);
    expect(ask({ plans: [plan("huby", { status: "COOKED", cooked_at: "2027-01-14T17:00:00Z" })] })).toEqual(["spenat"]);
    // uvarené pred nákupom alebo zrušené nič nemení
    expect(ask({ plans: [plan("huby", { status: "COOKED", cooked_at: "2027-01-10T17:00:00Z" }), plan("obe", { status: "DISMISSED" })] })).toHaveLength(2);
    expect(ask({ used: new Set([usedKey("spenat", "2027-01-14")]) })).toEqual(["sampinony"]);
  });
  it("ponúkne jedlo, ktoré minie najviac, a nie to, čo už je v pláne", () => {
    const foods = soonFoods({ trips, plans: [], find, recipes, used: new Set(), today: "2027-01-15" });
    expect(soonRecipe(foods, recipes, new Set(["huby"]), new Set())).toMatchObject({ r: { id: "obe" }, n: 2 });
    expect(soonRecipe(foods, recipes, new Set(), new Set(["obe"]))?.r.id).toBe("huby");
  });
});

describe("návrh jedál a „raz stačilo“", () => {
  it("jedlo, ktoré stačilo raz, sa už nenavrhne", () => {
    const days = ["2027-01-18", "2027-01-19", "2027-01-20"];
    const base = { recipes, days, inWeek: [], history: [], liked: new Set(["obe"]), today: "2027-01-15", seed: 1 };
    expect(suggestMeals(base).map((x) => x.r.id)).toContain("obe");
    expect(suggestMeals({ ...base, never: new Set(["obe"]) }).map((x) => x.r.id)).not.toContain("obe");
  });
});

describe("mesiac", () => {
  it("prechádza cez koniec roka a týždeň patrí mesiacu, v ktorom má väčšinu dní", () => {
    expect(shiftMonth("2027-01", -1)).toBe("2026-12");
    expect(monthOf("2026-12-28")).toBe("2026-12");
    expect(monthOf("2027-02-01")).toBe("2027-02");
  });
  it("počíta uvarené, prvýkrát varené a najčastejšie jedlo", () => {
    const c = (id: string, key: string, d: string) => plan(id, { recipe_key: key, status: "COOKED", cooked_at: `${d}T17:00:00Z` });
    const m = monthModel([c("1", "a", "2026-12-20"), c("2", "a", "2027-01-05"), c("3", "a", "2027-01-20"), c("4", "b", "2027-01-08"), plan("5", { planned_on: "2027-01-09" })], [], "2027-01");
    expect(m.weeks).toHaveLength(5);
    expect(m.cooked).toBe(3);
    expect(m.fresh).toBe(1);
    expect(m.top).toMatchObject({ n: 2, p: { recipe_key: "a" } });
  });
});
