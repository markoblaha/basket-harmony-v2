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
  it("koreniny a balené suroviny nemajú obrázok mäsa ani zeleniny", () => {
    expect(emojiFor("Soľ")).toBe("salt");
    expect(emojiFor("Majorán sušený")).toBe("herb");
    expect(emojiFor("Chilli mleté")).toBe("chili");
    expect(emojiFor("Bravčová masť")).toBe("jar");
    expect(emojiFor("Vanilkový cukor")).toBe("package");
    expect(emojiFor("Čedar plátky")).toBe("cheese");
    expect(emojiFor("Majonéza")).toBe("jar");
    expect(emojiFor("Čerstvé droždie")).toBe("package");
    expect(emojiFor("Prsné vložky")).toBe("package");
    expect(emojiFor("Hladká múka")).toBe("flour");
    expect(emojiFor("Červená cibuľa")).toBe("onion");
  });
  it("druhy v okne nemajú cudzí obrázok", () => {
    const want: Record<string, string> = { Radegast: "beer", Šampón: "lotion", "Čierny čaj": "tea", "Mletá káva": "coffee", "Smotana do kávy": "jar", "Mletý zázvor": "salt", Mandle: "chestnut", "Červená šošovica": "beans", "Kyslé uhorky": "jar", "Mini uhorky": "cucumber", "Arašidové maslo": "jar", Cestoviny: "spaghetti" };
    for (const [n, e] of Object.entries(want)) expect(emojiFor(n), n).toBe(e);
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
