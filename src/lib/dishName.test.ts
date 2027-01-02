import { describe, expect, it } from "vitest";
import { shortDish, splitDish } from "./dishName";

describe("splitDish – dlhé názvy receptov (jedlo + príloha)", () => {
  it.each([
    ["Vyprážané kuracie krídelká so zemiakovou kašou a ajvarom", "Vyprážané kuracie krídelká", "so zemiakovou kašou a ajvarom"],
    ["Sviečková na smotane s brusnicami a domácou knedľou", "Sviečková na smotane", "s brusnicami a domácou knedľou"],
    ["Bravčová panenka v slanine s hubovým ragú a pečenými zemiakmi", "Bravčová panenka v slanine", "s hubovým ragú a pečenými zemiakmi"],
    ["Celozrnné špagety so syrom cottage, s pórom a šampiňónmi", "Celozrnné špagety", "so syrom cottage, s pórom a šampiňónmi"],
    ["Banoffee (banánovo-karamelový koláč)", "Banoffee", "banánovo-karamelový koláč"],
    ["Churros - španielske šišky s čokoládovým krémom", "Churros", "španielske šišky s čokoládovým krémom"],
  ])("%s", (name, main, side) => expect(splitDish(name)).toEqual({ main, side }));

  it.each([
    "Segedínsky guláš", // krátky
    "Cestoviny s omáčkou s tuniakom a paradajkami", // jedno slovo by nepovedalo, čo to je
    "Šalát s krevetami, ryžovými rezancami a kačacím mäsom",
    "Tekvicovo – šošovicová polievka",
    "Zajac na šípkovej omáčke podľa reštaurácie U Lípy",
  ])("ostane celé: %s", (name) => expect(splitDish(name)).toEqual({ main: name, side: null }));

  it("nákup z dvoch receptov: oba len jedlo", () =>
    expect(splitDish("Vyprážaný rezeň so zemiakmi, Segedínsky guláš")).toEqual({ main: "Vyprážaný rezeň, Segedínsky guláš", side: null }));

  it("krátky názov na kartu", () => expect(shortDish("Vyprážané kuracie krídelká so zemiakovou kašou a ajvarom")).toBe("Vyprážané kuracie krídelká"));
});
