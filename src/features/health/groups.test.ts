import { describe, expect, it } from "vitest";
import { foodGroup } from "./groups";

const g = (...names: string[]) => names.map((n) => foodGroup(n));

describe("skupiny potravín", () => {
  it("zelenina a ovocie, aj mrazené a konzervované", () => {
    expect(g("Jablká", "Červená paprika", "Mrazená zelenina", "Pasírované paradajky", "Kyslá kapusta", "Hrášok", "Mandarínky")).toEqual(Array(7).fill("veg"));
  });
  it("zemiaky sa medzi zeleninu nepočítajú (ako vo WHO), cesnak a citrón sú ako korenie", () => {
    expect(g("Zemiaky", "Bataty", "Cesnak", "Citróny", "Limetka", "Zázvor")).toEqual(["other", "other", null, null, null, null]);
  });
  it("strukoviny, celozrnné a orechy", () => {
    expect(g("Šošovica", "Cícer", "Ovsené vločky", "Celozrnný chlieb", "Pistácie solené", "Vlašské orechy")).toEqual(Array(6).fill("whole"));
  });
  it("názov rozhoduje pred kategóriou, v ktorej je položka uložená", () => {
    expect(foodGroup("Jablkový džús", "produce")).toBe("sweet");
    expect(foodGroup("Soľ", "snacks_sweets")).toBeNull();
    expect(foodGroup("Údený losos", "deli_chilled")).toBe("fish");
    expect(foodGroup("Mandarinky", "beverages")).toBe("veg");
  });
  it("údeniny, sladké a sladené nápoje", () => {
    expect(g("Šunka", "Slanina", "Chorizo", "Párky")).toEqual(Array(4).fill("processed"));
    expect(g("Horalky", "Chipsy", "Kofola", "Biela čokoláda", "Trstinový cukor", "Karamelové sušienky")).toEqual(Array(6).fill("sweet"));
  });
  it("ovocie v názve mliečneho výrobku či múky z neho ovocie nespraví", () => {
    expect(g("Ovocný jogurt", "Skyr vanilka", "Kukuričná múka", "Olivový olej")).toEqual(Array(4).fill("other"));
  });
  it("korenie, káva, voda, alkohol, drogéria a neznáme sa nehodnotia", () => {
    expect(g("Korenie", "Káva", "Pivo", "Minerálna voda", "Červené víno")).toEqual(Array(5).fill(null));
    expect(foodGroup("Papier na pečenie", "home")).toBeNull();
    expect(foodGroup("Xyzqw", "other")).toBeNull();
  });
});
