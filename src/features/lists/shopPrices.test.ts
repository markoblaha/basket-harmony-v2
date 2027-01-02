/** Ceny z e-shopu ako náhrada za chýbajúci bloček (docs/ODHAD-CIEN.md, kapitola 11). */
import { describe, expect, it, vi } from "vitest";
import type { CatProduct } from "./itemCatalog";
import type { ShopKind, ShopProduct } from "./shopPrices";

vi.mock("@/lib/supabase", () => ({ supabase: { rpc: vi.fn(), from: () => ({}) } }));
vi.mock("@/lib/errorReport", () => ({ reportError: vi.fn() }));
const { buildCatalog, resolveName } = await import("./itemCatalog");
const { estimatorFor } = await import("./estimate");
const { buildSnapshot } = await import("./estimateSnapshot");
const { buildShopBook, pickProduct } = await import("./shopPrices");

const day = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
let id = 1;
const p = (name: string, price: number, size: number | null, unit: ShopProduct["unit"] = "g", deposit = 0): ShopProduct => ({ id: id++, name, brand: name.split(" ")[0]!, price, size, unit: size ? unit : null, deposit, day });
const kind = (names: string, food: string | null, products: ShopProduct[], category: string | null = null): ShopKind => ({ names: names.split(", "), food, category, products });

const kinds: ShopKind[] = [
  kind("Maslo", "maslo", [p("Rajo Maslo", 2.49, 250), p("Aro Maslo", 1.59, 250), p("Tami Maslo", 2.99, 250), p("Metro Maslo", 9.99, 1000)]),
  kind("Kyslá smotana", "kysla_smotana", [p("Milsy Smotana kyslá", 4.49, 1000), p("Rajo Smotana kyslá", 1.25, 200), p("Fine Smotana kyslá", 0.98, 200)]),
  kind("Zemiaky", "zemiaky", [p("Zemiaky balené", 2, 2000), p("Zemiak 1 ks", 0.5, 100)]),
  kind("Jahody", "jahody", [p("Jahody vanička", 3.99, 500)]),
  kind("Pivo", "pivo", [p("Urpiner Pivo", 1, 500, "ml", 0.15)]),
  kind("Popcorn", null, [p("Chio Popcorn", 1.2, 80)], "snacks_sweets"),
];
const bought = (name: string, price: number, size: number): CatProduct => ({ id: name, name, kind: name, brand: null, category_id: "pantry", size_value: size, size_unit: "g", buys: [{ d: day, s: "Lidl", k: "lidl", t: price, p: price, q: 1, u: "ks" }] });
const estOf = (own: CatProduct[], shop: ShopKind[] = kinds) => estimatorFor({ ...buildCatalog(own), shop });
const item = (name: string, quantity: number | null = null, unit: string | null = null) => ({ name, quantity, unit });

describe("ceny z e-shopu", () => {
  it("vezme lacnejšiu značku v bežnom balení, nie veľkobalenie", () => {
    expect(pickProduct(kinds[0]!.products, { loose: false, cat: "dairy_eggs", pack: 250 })).toMatchObject({ up: 1.59, product: { name: "Aro Maslo" } });
    expect(pickProduct(kinds[1]!.products, null)).toMatchObject({ up: 0.98 });
  });
  it("doplní len položku bez bločku; cena z bločku má prednosť", () => {
    const e = estOf([bought("Maslo", 1.79, 250)]);
    expect(e.est(item("Maslo"), "lidl")).toMatchObject({ v: 1.79, price: { store: "Lidl" } });
    expect(e.est(item("Kyslá smotana"), "lidl")).toMatchObject({ v: 0.98, approx: true, price: { shop: true, store: "Košík.sk" } });
  });
  it("potreba z receptu sa ráta na celé balenia, tovar na váhu za kg, záloha sa pripočíta", () => {
    const e = estOf([]);
    expect(e.est(item("Kyslá smotana", 300, "g"), null)).toMatchObject({ packs: 2, v: 1.96 });
    expect(e.est(item("Zemiaky", 1.5, "kg"), null)).toMatchObject({ perKg: true, v: 1.5 });
    expect(e.est(item("Pivo", 2), null)!.v).toBeCloseTo(2.3);
  });
  it("iný výrobok cenu nedostane, značka a percentá áno", () => {
    const e = estOf([]);
    expect(e.est(item("Jahody sušené mrazom"), null)).toBeNull();
    expect(e.est(item("Telové mlieko"), null)).toBeNull();
    expect(e.est(item("Rajo maslo"), null)).toMatchObject({ v: 2.49 });
    expect(e.est(item("Kyslá smotana 14%"), null)).toMatchObject({ v: 0.98 });
  });
  it("potravina sa nepomýli s podobnou značkou („šalotka“ nie je Saloos), značka v inom páde áno", () => {
    const c = buildCatalog([{ ...bought("Detský olej na ďasná", 4.95, 10), brand: "Saloos" }, { ...bought("Mliečna čokoláda", 1.5, 100), brand: "Milka" }]);
    expect(resolveName(c, "Šalotka")).toBeNull();
    expect(resolveName(c, "Milku")).toMatchObject({ level: "brand", brand: "Milka" });
  });
  it("cenová hladina z bločkov: až od 8 spoločných druhov", () => {
    const names = ["Syr", "Med", "Ryža", "Olej", "Hrach", "Mak", "Čaj", "Kakao"];
    const shop = [...kinds, ...names.map((n) => kind(n, null, [p(n, 2, 100)], "pantry"))];
    const cat = (n: number) => buildCatalog(names.slice(0, n).map((x) => bought(x, 1.5, 100)));
    const book = (n: number) => buildShopBook(shop, () => null, (x) => resolveName(cat(n), x));
    expect(book(7).level).toBe(1);
    expect(book(8).level).toBeCloseTo(0.75);
    expect(book(8).estimate("Popcorn", null, null, null, null)!.v).toBeCloseTo(0.9);
    expect(book(7).estimate("Popcorn", null, null, null, null)!.price.shopAdjusted).toBe(false);
  });
  it("zberná potravina receptu dostane cenu presného druhu, husacie prsia váhou z celej husi", () => {
    const shop = [
      kind("Lesné ovocie", "ovocie", [p("Lesná zmes", 2, 300)]),
      kind("Ananás", null, [p("Ananás extra", 4, 1000)], "produce"),
      kind("Hus", "hus", [p("Hus celá", 20, 4000)]),
    ];
    const e = estOf([], shop);
    const rec = (name: string, f: string, q: number, u: string) => ({ ...item(name, 1), category_id: "produce", needs: [{ r: "a", n: "Recept", k: f, f, q, u }] });
    expect(e.est(rec("Čerstvého ananásu", "ovocie", 0.5, "ks"), null)).toMatchObject({ v: 4, price: { product: { name: "Ananás extra" } } });
    expect(e.est(rec("Ovocie", "ovocie", 300, "g"), null)).toMatchObject({ price: { product: { name: "Lesná zmes" } } });
    // 4 × 400 g z husi za 5 €/kg
    expect(e.est(rec("Husacie prsia", "husacie_prsia", 4, "ks"), null)!.v).toBeCloseTo(8);
  });
  it("uložený odhad neposiela id výrobku z e-shopu", () => {
    const it = { ...item("Popcorn"), id: "1" } as unknown as Parameters<typeof buildSnapshot>[0][number];
    expect(buildSnapshot([it], estOf([]), null)).toMatchObject({ total: 1.2, lines: [{ v: 1.2, p: [] }] });
  });
  it("štartovacia cena: po prvom bločku ju nahradí skutočná cena a s ďalším nákupom sa aktualizuje", () => {
    const shop = (buys: CatProduct["buys"]) => estOf(buys.length ? [{ ...bought("Maslo", 1, 250), buys }] : []).est(item("Maslo"), null)!;
    const buy = (ago: number, t: number, s: string) => ({ d: new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10), s, k: s.toLowerCase(), t, p: t, q: 1, u: "ks" });
    expect(shop([])).toMatchObject({ v: 1.59, price: { shop: true } });
    expect(shop([buy(20, 1.99, "Kaufland")])).toMatchObject({ v: 1.99, price: { store: "Kaufland" } });
    const now = shop([buy(20, 1.99, "Kaufland"), buy(2, 2.19, "Kaufland")]);
    expect(now.v).toBe(2.19);
    expect(now.price.shop).toBeUndefined();
  });
  describe("recept", () => {
    const need = (name: string, f: string, q: number, u: string) => ({ ...item(name, 1, "ks"), needs: [{ r: "r1", n: "Recept", k: f, f, q, u }] });
    const e = estOf([], [
      ...kinds,
      kind("Vajcia", "vajce", [p("Vajcia M", 2.5, 10, "ks")]),
      kind("Olivy", "olivy", [p("Olivy", 1.39, 150)]),
      kind("Kuracie krídla", "kuracie_kridla", [p("Kuracie krídla", 2, 1000)]),
      kind("Bujón, Vývar", "bujon", [p("Bujón", 1.05, 60)]),
      kind("Kokosové mlieko", "kokosove_mlieko", [p("Kokosové mlieko", 1.99, 400, "ml")]),
    ]);
    it("kusy sa prepočítajú na hmotnosť, nie na balenia ani kilá", () => {
      expect(e.est(need("Olivy", "olivy", 32, "ks"), null)).toMatchObject({ packs: 1, v: 1.39 });
      expect(e.est(need("Kuracie krídla", "kuracie_kridla", 10, "ks"), null)).toMatchObject({ perKg: true, v: 1.8 });
      expect(e.est(need("Kokosové mlieko", "kokosove_mlieko", 300, "ks"), null)).toMatchObject({ packs: 1 });
    });
    it("žĺtok je časť balenia vajec, vývar sa urobí z kocky", () => {
      expect(e.est(need("Vaječný žĺtok", "zltok", 2, "ks"), null)!.v).toBeCloseTo(0.5);
      expect(e.est(need("Vývar", "vyvar", 3000, "ml"), null)).toMatchObject({ v: 1.05 });
    });
    it("čerstvý tymian nie je sušený: hľadá sa podľa názvu, nie podľa potraviny", () => {
      const t = estOf([], [kind("Tymian", "tymian", [p("Tymian sušený", 0.5, 10)]), kind("Tymian čerstvý", null, [p("Tymian", 1.99, 30)], "produce")]);
      expect(t.est({ ...need("Tymian čerstvý", "tymian", 2, "vetvicka"), needs: [{ r: "r", n: "R", k: "x:tymian cerstvy", f: "tymian", q: 2, u: "vetvicka" }] }, null)!.v).toBe(1.99);
    });
  });
});
