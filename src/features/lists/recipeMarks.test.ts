import { describe, expect, it } from "vitest";
import { recipesOfNote, tripRecipes } from "./recipeMarks";

describe("značky receptov v nákupe", () => {
  it("číta recepty z poznámky suroviny", () => {
    expect(recipesOfNote("potrebné 200 ml · na Pistáciový cheesecake s malinami")).toEqual(["Pistáciový cheesecake s malinami"]);
    expect(recipesOfNote("na Guláš, Palacinky")).toEqual(["Guláš", "Palacinky"]);
    // čiarka v názve receptu (malé písmeno za ňou) recept nerozdelí
    expect(recipesOfNote("potrebné 1 ks · na Kuracie prsia, ryža a zelenina")).toEqual(["Kuracie prsia, ryža a zelenina"]);
    expect(recipesOfNote("vlastná poznámka")).toEqual([]);
    expect(recipesOfNote(null)).toEqual([]);
  });

  it("dá každému receptu stálu značku a farbu (podľa abecedy), pri rovnakom písmene dve písmená (aj druhé z jednoslovného názvu)", () => {
    const r = tripRecipes(["na Vyprážané krídelká", "potrebné 3 ks · na Pistáciový cheesecake", "na Vianočka, Pistáciový cheesecake"], ["Vyprážané krídelká"]);
    expect(r.map((x) => [x.name, x.mark, x.hue])).toEqual([
      ["Pistáciový cheesecake", "P", 0],
      ["Vianočka", "Vi", 1],
      ["Vyprážané krídelká", "Vk", 2],
    ]);
  });
});
