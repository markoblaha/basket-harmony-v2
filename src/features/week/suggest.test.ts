import { describe, expect, it } from "vitest";
import type { Recipe } from "@/features/recipes/types";
import { isMainDish, recipeFor, recipeGroups, suggestMeals, type SuggestInput } from "./suggest";

// Kniha je v databáze, test si ju poskladá: 6 receptov z každej kategórie so skutočnými potravinami.
const PARTS: [Recipe["category"], Recipe["meat"], string[]][] = [
  ["polievky", "bez", ["mrkva", "zeler", "cibula"]],
  ["maso", "bravcove", ["paprika", "cibula"]],
  ["hydina", "kuracie", ["brokolica", "paradajky"]],
  ["ryby", "ryby", ["citron", "cuketa"]],
  ["cestoviny", "bez", ["paradajky", "sampinony", "cuketa"]],
  ["bezmasa", "bez", ["cicer", "paprika", "paradajky"]],
  ["salaty", "bez", ["uhorka", "paradajky", "paprika"]],
  ["sladke", "bez", ["jablko"]],
];
const book = PARTS.flatMap(([category, meat, foods]) =>
  Array.from({ length: 6 }, (_, i) => ({ id: `${category}${i}`, name: `${category} ${i}`, category, meat, sub: "", minutes: 30, portions: 4, ingredients: foods.map((food) => ({ food, qty: 1, unit: "ks" })), steps: [], book: { photos: 1, pageMax: 20 + i * 8 } }) as unknown as Recipe),
);
const days = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08", "2027-01-09", "2027-01-10"];
const run = (o: Partial<SuggestInput> = {}) => suggestMeals({ recipes: book, days, inWeek: [], history: [], liked: new Set(), today: "2027-01-03", seed: 1, ...o });

describe("návrh jedál", () => {
  it("vyplní každý deň iným hlavným jedlom s fotkou", () => {
    const x = run();
    expect(x.map((p) => p.day)).toEqual(days);
    expect(new Set(x.map((p) => p.r.id)).size).toBe(7);
    expect(x.every((p) => isMainDish(p.r))).toBe(true);
  });
  it("je v ňom ryba, strukoviny alebo celozrnné, a susedné dni nie sú rovnaké", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const x = run({ seed });
      expect(x.some((p) => p.r.category === "ryby" || p.r.meat === "ryby")).toBe(true);
      expect(x.some((p) => recipeGroups(p.r).whole > 0)).toBe(true);
      for (let i = 1; i < x.length; i++) expect(x[i]!.r.category).not.toBe(x[i - 1]!.r.category);
    }
  });
  it("neopakuje, čo sa varilo za 3 týždne, a obľúbené uprednostní", () => {
    const first = run();
    const again = run({ history: first.map((p) => ({ key: p.r.id, day: "2026-12-28" })) });
    expect(again.some((p) => first.some((q) => q.r.id === p.r.id))).toBe(false);
    const liked = new Set(book.filter(isMainDish).filter((_, i) => i % 2 === 0).map((r) => r.id));
    const fav = run({ liked });
    expect(fav.filter((p) => liked.has(p.r.id)).length).toBeGreaterThanOrEqual(4);
    expect(fav.some((p) => p.why === "fav")).toBe(true);
  });
  it("iné číslo = iný návrh, rovnaké = rovnaký", () => {
    expect(run().map((p) => p.r.id)).toEqual(run().map((p) => p.r.id));
    expect(run({ seed: 2 }).map((p) => p.r.id)).not.toEqual(run().map((p) => p.r.id));
  });
  it("dôvod „spoločná surovina“ má vždy názov suroviny", () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) for (const p of run({ seed })) if (p.why === "shared") expect(p.food).toBeTruthy();
  });
  it("na to, čo chýba, ponúkne vhodný recept mimo plánu", () => {
    const r = recipeFor("fish", book, new Set(), new Set(), "2027-01-04")!;
    expect(r.category === "ryby" || r.meat === "ryby").toBe(true);
    expect(recipeFor("fish", book, new Set(), new Set([r.id]), "2027-01-04")!.id).not.toBe(r.id);
  });
});
