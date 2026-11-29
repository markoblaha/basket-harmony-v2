import { describe, expect, it } from "vitest";
import { recipeTrip } from "./recipeTrip";

describe("recipeTrip", () => {
  it("jeden recept s názvom zoznamu: bez bubliny", () => {
    expect(recipeTrip("Guláš", ["Guláš"])).toEqual({ title: "Guláš", recipes: [], generic: false });
  });
  it("viac receptov v zozname z receptu: všeobecný názov a všetky recepty", () => {
    const r = recipeTrip("Guláš", ["Guláš", "Tiramisu", "Guláš"]);
    expect(r.generic).toBe(true);
    expect(r.title).not.toBe("Guláš");
    expect(r.recipes).toEqual(["Guláš", "Tiramisu"]);
  });
  it("vlastný názov zoznamu ostáva, recepty pod ním", () => {
    expect(recipeTrip("Víkend", ["Guláš", "Tiramisu"])).toEqual({ title: "Víkend", recipes: ["Guláš", "Tiramisu"], generic: false });
  });
  it("bez receptov", () => {
    expect(recipeTrip("Lidl", [])).toEqual({ title: "Lidl", recipes: [], generic: false });
  });
});
