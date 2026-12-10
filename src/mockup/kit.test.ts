import { describe, expect, it } from "vitest";
import { emojiFor, listStoreKey } from "./kit";

describe("emojiFor – ikona podľa názvu", () => {
  it("ovocie má vlastnú ikonu aj pri zlej kategórii", () => {
    expect(emojiFor("Mango", "baby")).toBe("mango");
    expect(emojiFor("Kiwi")).toBe("kiwi");
    expect(emojiFor("Hrozno biele")).toBe("grapes");
    expect(emojiFor("Mandarinky")).toBe("tangerine");
  });
  it("známe veci ostávajú", () => {
    expect(emojiFor("Banány")).toBe("banana");
    expect(emojiFor("Pomarančový džús")).toBe("juice");
  });
  it("neznámy názov dostane ikonu kategórie", () => {
    expect(emojiFor("Xyz", "baby")).toBe("babybottle");
  });
});

describe("listStoreKey – obchod zoznamu", () => {
  it("uložený obchod má prednosť pred názvom", () => {
    expect(listStoreKey({ name: "Víkend", store_key: "tesco" })).toBe("tesco");
    expect(listStoreKey({ name: "Lidl", store_key: "billa" })).toBe("billa");
  });
  it("starší zoznam bez uloženého obchodu ho rozpozná z názvu", () => {
    expect(listStoreKey({ name: "Lidl · sobota", store_key: null })).toBe("lidl");
    expect(listStoreKey({ name: "Domáca pizza" })).toBeNull();
    expect(listStoreKey(null)).toBeNull();
  });
});
