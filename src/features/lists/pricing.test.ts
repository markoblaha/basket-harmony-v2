/**
 * Zlaté príklady odhadu ceny (13. 12. 2026, docs/ODHAD-CIEN.md). Každý riadok je pravidlo, ktoré majiteľ schválil –
 * keď niekto zmení výpočet a test zlyhá, mení sa správanie appky pre zákazníka, nie len kód.
 */
import { describe, expect, it } from "vitest";
import { buildCatalog, estimate, resolveName, type Buy, type CatProduct, type FoodHint } from "./itemCatalog";
import { foodHint, foodKeyOf } from "./foodHint";
import { estLabel, listTotals } from "./totals";

const now = Date.now();
const day = (ago: number) => new Date(now - ago * 86_400_000).toISOString().slice(0, 10);
const keyOf = (s: string) => s.toLowerCase().split(" ")[0] ?? null;
let id = 0;
const prod = (name: string, kind: string, size: [number, "g" | "ml" | "ks"] | null, buys: Partial<Buy>[], category_id = "dairy_eggs"): CatProduct => ({
  id: `x${++id}`,
  name,
  kind,
  brand: null,
  category_id,
  size_value: size?.[0] ?? null,
  size_unit: size?.[1] ?? null,
  buys: buys.map((b, i) => ({ d: day(30 - i * 7), s: "Lidl", k: "lidl", t: 1, q: 1, u: "ks", ...b })),
});
const packed = (p: number, n = 3, extra: Partial<Buy> = {}) => Array.from({ length: n }, () => ({ t: p, p, ...extra }));
const weighedBuys = (kg: number[], perKg: number) => kg.map((q) => ({ q, u: "kg", t: q * perKg, p: perKg }));

const cat = buildCatalog([
  prod("Maslo 82 %", "Maslo", [250, "g"], packed(2.49)),
  prod("Smotana na varenie 12 %", "Smotana na varenie", [250, "ml"], packed(1.29)),
  prod("Cibuľa žltá", "Cibuľa", null, weighedBuys([0.9, 1.1, 0.9], 1.19), "produce"),
  prod("Vajcia M", "Vajcia", null, packed(2.39)),
  prod("Voda nesýtená 1,5 l", "Voda", [1500, "ml"], packed(0.39, 3, { z: 0.15 }), "beverages"),
  prod("Banány", "Banány", null, weighedBuys([1.2, 1.2, 1.3], 1.29), "produce"),
  prod("Tymian čerstvý", "Tymian", null, packed(1.49), "produce"),
  prod("Kuracie prsia", "Kuracie mäso", null, weighedBuys([0.6, 0.6, 0.5], 7.99), "meat_fish"),
  prod("Strúhanka", "Strúhanka", null, packed(0.89), "pantry"),
]);
const est = (name: string, q: number | null, u: string | null, food: FoodHint | null = null) => estimate(resolveName(cat, name), q, u, "lidl", keyOf, now, food)!;
const hint = (h: Partial<FoodHint>): FoodHint => ({ pieceG: null, pack: null, dens: 1, grams: () => null, ...h });
const MASLO = hint({ pack: { g: 250 }, dens: 0.91, grams: (q, u) => (u === "lyzica" ? q * 15 : null) });
const CIBULA = hint({ pieceG: 120 });
const VAJCIA = hint({ pieceG: 50, pack: { ks: 10 } });

describe("balený tovar: platí sa za celé balenia", () => {
  it("50 g masla = 1 celé balenie, nie pätina", () => {
    const e = est("maslo", 50, "g");
    expect(e.packs).toBe(1);
    expect(e.v).toBeCloseTo(2.49, 2);
    expect(e.how).toBe("need");
    expect(e.approx).toBe(false);
  });
  it("600 g masla = 3 balenia po 250 g", () => expect(est("maslo", 600, "g").v).toBeCloseTo(7.47, 2));
  it("0,5 kg masla = 2 balenia", () => expect(est("maslo", 0.5, "kg").packs).toBe(2));
  it("„maslo 2“ = 2 balenia", () => {
    const e = est("maslo", 2, null);
    expect(e.packs).toBe(2);
    expect(e.how).toBe("count");
  });
  it("maslo bez množstva = 1 balenie (bežný nákup)", () => {
    const e = est("maslo", null, null);
    expect(e.packs).toBe(1);
    expect(e.how).toBe("typical");
  });
  it("„1“ bez jednotky (ťuknutie na bublinu) = bežný nákup, nie 1 kus", () => expect(est("maslo", 1, null).how).toBe("typical"));
  it("3 lyžice masla (recept) = 45 g = 1 balenie", () => {
    const e = est("maslo", 3, "lyzica", MASLO);
    expect(e.packs).toBe(1);
    expect(e.how).toBe("need");
  });
  it("580 ml smotany = 3 kelímky po 250 ml (predtým 1)", () => {
    const e = est("smotana na varenie", 580, "ml");
    expect(e.packs).toBe(3);
    expect(e.v).toBeCloseTo(3.87, 2);
  });
  it("250 ml smotany = presne 1 kelímok", () => expect(est("smotana na varenie", 250, "ml").packs).toBe(1));
  it("1 l smotany = 4 kelímky", () => expect(est("smotana na varenie", 1, "l").packs).toBe(4));
  it("smotana v gramoch sa prepočíta cez hustotu", () => expect(est("smotana na varenie", 300, "g", hint({ dens: 1 })).packs).toBe(2));
});

describe("vážený tovar: cena za kg", () => {
  it("2 cibule z receptu = 2 × 120 g (predtým 2 bežné nákupy ≈ 1,8 kg)", () => {
    const e = est("cibuľa", 2, "ks", CIBULA);
    expect(e.perKg).toBe(true);
    expect(e.kg).toBeCloseTo(0.24, 3);
    expect(e.v).toBeCloseTo(0.29, 2);
    expect(e.how).toBe("pieces");
  });
  it("„cibuľa 2“ napísané ručne = tiež 2 kusy", () => expect(est("cibuľa", 2, null, CIBULA).kg).toBeCloseTo(0.24, 3));
  it("cibuľa bez množstva = tvoj bežný nákup (medián posledných 3)", () => {
    const e = est("cibuľa", null, null, CIBULA);
    expect(e.kg).toBeCloseTo(0.9, 3);
    expect(e.how).toBe("typical");
  });
  it("500 g cibule = 0,5 kg × cena za kg", () => {
    const e = est("cibuľa", 500, "g");
    expect(e.kg).toBeCloseTo(0.5, 3);
    expect(e.v).toBeCloseTo(0.595, 3);
    expect(e.how).toBe("weight");
  });
  it("vážený tovar bez hmotnosti kusu: počet = počet bežných nákupov", () => {
    const e = est("kuracie prsia", 2, null);
    expect(e.kg).toBeCloseTo(1.2, 3);
    expect(e.how).toBe("count");
  });
  it("banány bez množstva = bežný nákup 1,2 kg", () => expect(est("banány", null, null).v).toBeCloseTo(1.548, 3));
});

describe("kusy v balení a zálohy", () => {
  it("10 vajec = 1 balenie po 10 (predtým 10 balení = 23,90 €)", () => {
    const e = est("vajcia", 10, null, VAJCIA);
    expect(e.packs).toBe(1);
    expect(e.v).toBeCloseTo(2.39, 2);
    expect(e.how).toBe("pieces");
  });
  it("12 vajec = 2 balenia", () => expect(est("vajcia", 12, "ks", VAJCIA).packs).toBe(2));
  it("3 vajcia z receptu = 1 balenie", () => expect(est("vajcia", 3, "ks", VAJCIA).packs).toBe(1));
  it("voda 6 ks = 6 × (0,39 € + záloha 0,15 €)", () => {
    const e = est("voda", 6, null);
    expect(e.deposit).toBeCloseTo(0.9, 2);
    expect(e.v).toBeCloseTo(3.24, 2);
  });
  it("záloha aj pri jednom balení", () => expect(est("voda", null, null).v).toBeCloseTo(0.54, 2));
});

describe("poctivé označenie hrubého odhadu", () => {
  it("vetvička tymianu sa nedá prepočítať → 1 balenie, označené", () => {
    const e = est("tymian", 4, "vetvicka", hint({}));
    expect(e.packs).toBe(1);
    expect(e.approx).toBe(true);
  });
  it("výrobok bez veľkosti balenia: bežné balenie z databázy potravín, označené", () => {
    const e = est("strúhanka", 600, "g", hint({ pack: { g: 500 } }));
    expect(e.packs).toBe(2);
    expect(e.approx).toBe(true);
  });
  it("výrobok bez veľkosti a bez potraviny: 1 balenie, označené", () => {
    const e = est("strúhanka", 300, "g");
    expect(e.packs).toBe(1);
    expect(e.approx).toBe(true);
  });
  it("bez nákupov nie je cena (nie nula)", () => expect(estimate(resolveName(cat, "šafran"), 1, null, "lidl", keyOf, now)).toBeNull());
});

describe("ktorá cena sa použije", () => {
  it("akcia nie je bežná cena", () => {
    const c = buildCatalog([prod("Jogurt biely", "Jogurt", null, [{ t: 0.49, p: 0.49 }, { t: 0.35, p: 0.35, a: true }])]);
    expect(estimate(resolveName(c, "jogurt"), null, null, "lidl", keyOf, now)!.v).toBeCloseTo(0.49, 2);
  });
  it("strážca: zle zapísaná cena (vajcia ako 10 ks po 0,24 €) sa nepoužije", () => {
    const c = buildCatalog([prod("Vajcia L", "Vajcia", null, [{ t: 2.39, p: 2.39 }, { t: 2.45, p: 2.45 }, { t: 2.49, p: 2.49 }, { t: 2.4, q: 10, p: 0.24 }])]);
    expect(estimate(resolveName(c, "vajcia"), null, null, "lidl", keyOf, now)!.price.up).toBeCloseTo(2.49, 2);
  });
  it("cena staršia ako 120 dní sa použije s označením „stará“", () => {
    const c = buildCatalog([{ ...prod("Droždie", "Droždie", null, []), buys: [{ d: day(200), s: "Lidl", k: "lidl", t: 0.29, q: 1, u: "ks", p: 0.29 }] }]);
    const e = estimate(resolveName(c, "droždie"), null, null, "lidl", keyOf, now)!;
    expect(e.price.stale).toBe(true);
    expect(e.v).toBeCloseTo(0.29, 2);
  });
  it("banány raz na kusy, raz na váhu sa nemiešajú – rozhodne väčšina", () => {
    const c = buildCatalog([prod("Banány", "Banány", null, [...weighedBuys([1, 1.2], 1.29), { t: 0.3, q: 1, u: "ks", p: 0.3 }], "produce")]);
    const e = estimate(resolveName(c, "banány"), null, null, "lidl", keyOf, now)!;
    expect(e.perKg).toBe(true);
    expect(e.price.up).toBeCloseTo(1.29, 2);
  });
});

describe("súčet zoznamu nikdy nezamlčí, čo nevie", () => {
  it("všetko s cenou: „~X €“", () => expect(estLabel({ v: 30.6, priced: 5, n: 5 })).toMatch(/^~31/));
  it("čiastočný súčet: „~31 € · 14 bez ceny“", () => expect(estLabel({ v: 30.6, priced: 9, n: 23 })).toMatch(/~31.*14/));
  it("bez cien: prázdne, nie 0 €", () => expect(estLabel({ v: 0, priced: 0, n: 4 })).toBe(""));
  it("listTotals počíta pokrytie a hrubé odhady", () => {
    const items = [
      { name: "maslo", quantity: 50, unit: "g" },
      { name: "strúhanka", quantity: 300, unit: "g" },
      { name: "šafran", quantity: null, unit: null },
    ];
    const tot = listTotals(items, (i, s) => estimate(resolveName(cat, i.name), i.quantity, i.unit, s, keyOf, now), "lidl");
    expect(tot.n).toBe(3);
    expect(tot.priced).toBe(2);
    expect(tot.approx).toBe(1);
    expect(tot.v).toBeCloseTo(2.49 + 0.89, 2);
  });
});

describe("potraviny z databázy receptov (jeden zdroj pravdy)", () => {
  it("položka sa spáruje s potravinou aj v inom tvare", () => {
    expect(foodKeyOf("Banány")).toBe("banan");
    expect(foodKeyOf("Cibuľa")).toBe("cibula");
    expect(foodKeyOf("Vajcia")).toBe("vajce");
  });
  it("hmotnosť kusu a balenie sú z foods.ts", () => {
    expect(foodHint("Cibuľa")?.pieceG).toBe(120);
    expect(foodHint("Vajcia")?.pack?.ks).toBe(10);
    expect(foodHint("Maslo")?.grams(2, "lyzica")).toBeGreaterThan(0);
  });
  it("neznáma vec nemá potravinu (nič sa nedomýšľa)", () => expect(foodHint("Toaletný papier")).toBeNull());
});

describe("výber výrobku druhu", () => {
  it("bez jasného obľúbeného (všetky po 1 nákupe) prostredná cena, nie naposledy kúpený drahý", () => {
    const c = buildCatalog([
      prod("Bravčové párky", "Párky", null, [{ d: day(40), t: 1.99, p: 1.99 }], "deli_chilled"),
      prod("Kuracie párky", "Párky", null, [{ d: day(30), t: 2.49, p: 2.49 }], "deli_chilled"),
      prod("Teľacie párky Baby beef", "Párky", null, [{ d: day(2), t: 12, p: 12 }], "deli_chilled"),
    ]);
    const e = estimate(resolveName(c, "Párky"), 1, null, "lidl", keyOf, now, null)!;
    expect(e.v).toBe(2.49);
    expect(e.price.product.name).toBe("Kuracie párky");
  });
  it("výrobok kupovaný najčastejšie má prednosť", () => {
    const c = buildCatalog([
      prod("Bravčové párky", "Párky", null, packed(1.99, 3), "deli_chilled"),
      prod("Teľacie párky Baby beef", "Párky", null, [{ d: day(2), t: 12, p: 12 }], "deli_chilled"),
    ]);
    expect(estimate(resolveName(c, "Párky"), 1, null, "lidl", keyOf, now, null)!.v).toBe(1.99);
  });
});
