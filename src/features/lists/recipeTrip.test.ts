import { describe, expect, it } from "vitest";
import { recipeTrip } from "./recipeTrip";

describe("recipeTrip", () => {
  it("jeden recept s názvom zoznamu: nadpis je recept a pod ním sa neopakuje", () => {
    expect(recipeTrip("Guláš", ["Guláš"])).toEqual({ title: "Guláš", recipes: [], generic: true, extra: false });
    expect(recipeTrip("Guláš", ["Guláš"], true)).toMatchObject({ title: "Guláš", recipes: [], extra: true });
  });
  it("počet receptov v nadpise (1 · 2–4 · 5+), recepty bez opakovania", () => {
    const r = recipeTrip("Guláš", ["Guláš", "Tiramisu", "Guláš"]);
    expect(r).toEqual({ title: "Nákup na 2 recepty", recipes: ["Guláš", "Tiramisu"], generic: true, extra: false });
    expect(recipeTrip("A", ["A", "B", "C", "D"]).title).toBe("Nákup na 4 recepty");
    expect(recipeTrip("A", ["A", "B", "C", "D", "E"]).title).toBe("Nákup na 5 receptov");
  });
  it("vlastné položky navyše: príznak extra (nadpis „… + položky navyše“)", () => {
    expect(recipeTrip("Guláš", ["Guláš", "Tiramisu"], true)).toMatchObject({ title: "Nákup na 2 recepty", extra: true });
  });
  it("vlastný názov zoznamu ostáva, recepty pod ním, bez „+ položky navyše“", () => {
    expect(recipeTrip("Víkend", ["Guláš", "Tiramisu"], true)).toEqual({ title: "Víkend", recipes: ["Guláš", "Tiramisu"], generic: false, extra: false });
  });
  it("bez receptov", () => {
    expect(recipeTrip("Lidl", [], true)).toEqual({ title: "Lidl", recipes: [], generic: false, extra: false });
  });
});
