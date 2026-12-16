import { describe, expect, it } from "vitest";
import type { Estimate, FoodHint, Resolved } from "./itemCatalog";
import { PACK_MAX, countPacked, estPack, packCandidates, packStart, packWheel, packLabel, packOdd, packOptions } from "./packAsk";

type It = { id: string; name: string; quantity: number | null; unit: string | null; category_id: string; needs?: unknown };
const item = (id: string, name: string, extra: Partial<It> = {}): It => ({ id, name, quantity: 1, unit: null, category_id: "deli_chilled", ...extra });
const grp = (it: It, key = it.name) => ({ key, name: it.name, cat: it.category_id, items: [it] });
const est = (o: { how?: Estimate["how"]; weighed?: boolean; size?: number | null; unit?: string; buys?: number; packG?: number }) =>
  ({
    v: 1,
    lo: 1,
    hi: 1,
    perKg: !!o.weighed,
    how: o.how ?? "typical",
    approx: true,
    deposit: 0,
    size: o.packG ? { g: o.packG } : undefined,
    price: { weighed: !!o.weighed, product: { id: "p", name: "x", kind: null, brand: null, category_id: "x", size_value: o.size ?? null, size_unit: o.unit ?? null, buys: Array(o.buys ?? 1).fill({}) } },
  }) as unknown as Estimate;

describe("packCandidates", () => {
  const none = () => null as Resolved | null;
  it("vynechá vážený tovar, výrobok so známou veľkosťou (aj na kusy) a veci bez histórie", () => {
    const a = item("1", "Šunka");
    const b = item("2", "Syr");
    const c = item("3", "Maslo");
    const d = item("4", "Rožok");
    const e = item("5", "Nové niečo");
    const es: Record<string, Estimate | null> = {
      "1": est({}),
      "2": est({ weighed: true }),
      "3": est({ size: 250, unit: "g" }),
      "4": est({ size: 1, unit: "ks" }),
      "5": null,
    };
    const r = packCandidates([grp(a), grp(b), grp(c), grp(d), grp(e)], (it) => es[it.id] ?? null, none);
    expect(r.map((x) => x.name)).toEqual(["Šunka"]);
  });

  it("poradie: surovina z receptu v g/ml, potom kupované opakovane, potom ostatné; najviac 4", () => {
    const its = [item("1", "Chips"), item("2", "Saláma"), item("3", "Chorizo"), item("4", "Tvaroh"), item("5", "Olivy"), item("6", "Šunka")];
    const es: Record<string, Estimate> = {
      "1": est({ buys: 1 }),
      "2": est({ buys: 5 }),
      "3": est({ how: "need", buys: 1 }),
      "4": est({ buys: 2 }),
      "5": est({ buys: 1 }),
      "6": est({ how: "need", buys: 3 }),
    };
    const r = packCandidates(its.map((x) => grp(x)), (it) => es[it.id]!, none);
    expect(r.map((x) => x.name)).toEqual(["Šunka", "Chorizo", "Saláma", "Tvaroh"]);
    expect(r).toHaveLength(PACK_MAX);
    expect(r[0]!.recipe).toBe(true);
    expect(r[2]!.recipe).toBe(false);
  });

  it("jednotka ml pri potrebe v ml alebo nápoji; návrhy z iných výrobkov druhu", () => {
    const smot = item("1", "Smotana na varenie", { category_id: "dairy_eggs", needs: [{ r: "a", n: "A", k: "smotana", q: 400, u: "ml" }] });
    const pivo = item("2", "Pivo", { category_id: "beverages" });
    const sunka = item("3", "Šunka");
    const res = (name: string) =>
      (name === "Šunka" ? { members: [{ size_value: 100, size_unit: "g" }, { size_value: 100, size_unit: "g" }, { size_value: 120, size_unit: "g" }, { size_value: 1, size_unit: "ks" }] } : { members: [] }) as unknown as Resolved;
    const r = packCandidates([grp(smot), grp(pivo), grp(sunka)], (it) => (it.id === "1" ? est({ how: "need" }) : est({})), res);
    expect(r.find((x) => x.name === "Smotana na varenie")?.unit).toBe("ml");
    expect(r.find((x) => x.name === "Pivo")?.unit).toBe("ml");
    const s = r.find((x) => x.name === "Šunka")!;
    expect(s.unit).toBe("g");
    expect(s.options).toEqual([100, 120, 150]);
  });

  it("vynechá, čo sa bežne predáva na kusy alebo na váhu (zelenina, ovocie, pečivo bez balenia v g/ml)", () => {
    const salat = item("1", "Ľadový šalát", { category_id: "produce" });
    const cherry = item("2", "Cherry paradajky", { category_id: "produce" });
    const rozok = item("3", "Rožok", { category_id: "bakery" });
    const sunka = item("4", "Šunka");
    const hints: Record<string, FoodHint | null> = {
      "1": { pieceG: 500, pack: { ks: 1 }, dens: 1, grams: () => null },
      "2": { pieceG: 15, pack: { g: 250 }, dens: 1, grams: () => null },
      "3": null,
      "4": { pieceG: 0, pack: { g: 100 }, dens: 1, grams: () => null },
    };
    const r = packCandidates([grp(salat), grp(cherry), grp(rozok), grp(sunka)], () => est({}), () => null, (it) => hints[it.id] ?? null);
    expect(r.map((x) => x.name).sort()).toEqual(["Cherry paradajky", "Šunka"]);
  });
});

describe("packOptions, packLabel, packOdd", () => {
  it("bez návrhov bežné balenia, s bežným balením potraviny najbližšie veľkosti", () => {
    expect(packOptions("g", [], null)).toEqual([100, 150, 200]);
    expect(packOptions("ml", [], null)).toEqual([250, 500, 1000]);
    expect(packOptions("g", [], 400)).toEqual([300, 400, 500]);
    expect(packOptions("g", [180], 200)).toEqual([180, 200, 250]);
  });
  it("popis a kontrola nezvyčajnej veľkosti", () => {
    expect(packLabel(150, "g")).toBe("150 g");
    expect(packLabel(1000, "g")).toBe("1 kg");
    expect(packLabel(1500, "ml")).toBe("1,5 l");
    expect(packLabel(6, "ks")).toBe("6 ks");
    expect(packOdd(1000, "g")).toBe(true);
    expect(packOdd(5, "g")).toBe(true);
    expect(packOdd(150, "g")).toBe(false);
    expect(packOdd(6, "ks")).toBe(false);
  });
});

describe("estPack – balenie v bubline", () => {
  it("balenie z bločkov, vážené v kg, bežné balenie nie", () => {
    expect(estPack({ perKg: false, approx: false, size: { ml: 1000 } })).toBe("1 l");
    expect(estPack({ perKg: false, approx: false, size: { ks: 10 } })).toBe("10 ks");
    expect(estPack({ perKg: false, approx: true, size: { g: 500 } })).toBeNull();
    expect(estPack({ perKg: true, approx: false, kg: 1 })).toBe("1 kg");
    expect(estPack({ perKg: false, approx: false })).toBeNull();
  });
});

describe("koliesko balení (bod 5)", () => {
  it("rozpätie okolo návrhov, návrhy sú v ňom, predvolený stredný návrh", () => {
    const w = packWheel("g", [400, 500, 750]);
    expect(w[0]).toBeGreaterThanOrEqual(100);
    expect(w.at(-1)).toBeLessThanOrEqual(3000);
    expect(w).toEqual(expect.arrayContaining([400, 500, 750]));
    expect(packStart([400, 500, 750])).toBe(500);
  });
  it("plienky sa pýtajú na kusy, 30 aj 60 sú na koliesku", () => {
    expect(countPacked("Plienky Pampers 4", "baby")).toBe(true);
    expect(countPacked("Dojčenské mlieko", "baby")).toBe(false);
    expect(countPacked("Toaletný papier", "household_cleaning")).toBe(true);
    expect(countPacked("Maslo", "dairy_eggs")).toBe(false);
    expect(packWheel("ks", [30, 44, 60])).toEqual(expect.arrayContaining([30, 44, 60]));
  });
});
