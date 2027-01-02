import { describe, expect, it } from "vitest";
import { addedIn, fmtQty, itemKey, sameProduct, unitFamily } from "./qty";

describe("sameProduct – tvary toho istého slova", () => {
  it("spojí jednotné a množné číslo aj pády", () => {
    expect(sameProduct("Banán", "Banány")).toBe(true);
    expect(sameProduct("rožok", "Rožky")).toBe(true);
    expect(sameProduct("Mlieko", "mlieka")).toBe(true);
    expect(sameProduct("cukor", "Cukru")).toBe(true);
    expect(sameProduct("Pivo", "piva")).toBe(true);
    expect(sameProduct("jablko", "Jablká")).toBe(true);
    expect(sameProduct("syr", "Syry")).toBe(true);
  });
  it("rozdielne veci nespojí", () => {
    expect(sameProduct("Mlieko", "Mlieko polotučné")).toBe(false);
    expect(sameProduct("Pivo", "Pivo 12°")).toBe(false);
    expect(sameProduct("Maslo", "Mlieko")).toBe(false);
    expect(sameProduct("Syr", "Smotana")).toBe(false);
  });
  it("kľúč nezávisí od diakritiky a veľkých písmen", () => {
    expect(itemKey("Šampiňóny")).toBe(itemKey("sampinony"));
  });
});

describe("itemKey = public.item_key v databáze", () => {
  // rovnaké výsledky vrátila funkcia v testovacej DB (15. 12.) – appka a databáza spájajú tie isté položky
  it("dáva rovnaké kľúče ako SQL", () => {
    const sql: Record<string, string> = {
      Banány: "banan", banán: "banan", Rožky: "rozk", rožok: "rozk", Mlieko: "mliek", mlieka: "mliek", Cukru: "cukr", cukor: "cukr",
      "Mlieko polotučné": "mliek polotucn", Pomaranč: "pomaranc", pomaranče: "pomaranc", Zemiaky: "zemiak", Vajcia: "vajc", vajce: "vajc", kura: "kur",
    };
    for (const [w, k] of Object.entries(sql)) expect(itemKey(w)).toBe(k);
  });
});

describe("addedIn – čo sa sčíta (rovnako ako add_item)", () => {
  it("kusy s kusmi, gramy s kilami, ml s litrami – v jednotke riadku", () => {
    expect(addedIn(null, 2, "ks")).toBe(2);
    expect(addedIn("ks", null, null)).toBe(1);
    expect(addedIn("g", 1, "kg")).toBe(1000);
    expect(addedIn("kg", 500, "g")).toBe(0.5);
    expect(addedIn("l", 2, "dl")).toBe(0.2);
    expect(addedIn("g", 5, "dkg")).toBe(50);
  });
  it("kusy a gramy, kusy a balenia sa nesčítajú", () => {
    expect(addedIn("g", 1, null)).toBeNull();
    expect(addedIn(null, 500, "g")).toBeNull();
    expect(addedIn("bal", 1, "ks")).toBeNull();
    expect(unitFamily("KG")).toBe("g");
  });
  it("1000 g a viac sa ukáže v kilách", () => {
    expect(fmtQty(1500, "g").replace(/\u00a0/g, " ")).toBe("1,5 kg");
    expect(fmtQty(1000, "ml").replace(/\u00a0/g, " ")).toBe("1 l");
    expect(fmtQty(750, "g").replace(/\u00a0/g, " ")).toBe("750 g");
  });
});
