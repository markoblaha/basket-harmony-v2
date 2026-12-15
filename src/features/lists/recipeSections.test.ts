import { describe, expect, it } from "vitest";
import { buyParts, listSections, shopGroups } from "./recipeSections";
import type { RecipePlan } from "@/features/recipes/api";

const plan = (key: string, name: string, at: string, extra: Partial<RecipePlan> = {}): RecipePlan => ({
  id: `p-${key}`, recipe_key: key, recipe_name: name, portions: 4, list_id: "l", status: "PENDING", created_at: at, cooked_at: null, cook_seconds: null, planned_on: null, ...extra,
});
const need = (r: string, n: string, k: string, q: number, u: string, f: string | null = k) => ({ r, n, k, f, q, u });
const item = (id: string, name: string, cat: string, needs: unknown = null, x: Record<string, unknown> = {}) => ({
  id, name, category_id: cat, note: null as string | null, quantity: 1, unit: "ks", recipe_keys: null as string[] | null, needs, created_at: id, ...x,
});

describe("zoznam po receptoch", () => {
  const plans = [plan("pal", "Palacinky", "2026-12-14T10:00:00Z"), plan("pizza", "Pizza", "2026-12-14T09:00:00Z", { home: [{ k: "sol", n: "Soľ" }] })];
  const maslo = item("m", "Maslo", "dairy", [need("pizza", "Pizza", "maslo", 1, "lyzica"), need("pal", "Palacinky", "maslo", 150, "g")]);
  const muka = item("u", "Hladká múka", "pantry", [need("pal", "Palacinky", "muka", 250, "g")]);
  const own = item("o", "Toaletný papier", "household");

  it("vlastné položky zvlášť, recepty v poradí pridania, pod každým jeho potreba", () => {
    const { own: o, sections } = listSections([maslo, muka, own], plans);
    expect(o.map((x) => x.id)).toEqual(["o"]);
    expect(sections.map((x) => x.name)).toEqual(["Pizza", "Palacinky"]);
    const [pizza, pal] = sections;
    expect(pizza!.rows.map((x) => [x.it.id, x.note])).toEqual([["m", "potrebné 1 lyžica · aj na: Palacinky"]]);
    expect(pal!.rows.map((x) => [x.it.id, x.note])).toEqual([["m", "potrebné 150 g · aj na: Pizza"], ["u", "potrebné 250 g"]]);
    expect(pizza!.rows[0]!.share).toBe(0.5);
    expect(pizza!.home.map((h) => h.n)).toEqual(["Soľ"]);
  });
  it("recept bez nekúpených surovín má nadpis; recept len v potrebách (bez plánu) tiež", () => {
    const { sections } = listSections([item("x", "Vajcia", "dairy", [need("lost", "Zmrzlina", "vajcia", 2, "ks")])], plans);
    expect(sections.map((x) => [x.name, x.rows.length, !!x.plan])).toEqual([["Pizza", 0, true], ["Palacinky", 0, true], ["Zmrzlina", 1, false]]);
  });
  it("staršia položka bez potrieb ide pod recept podľa kľúčov, potreba z poznámky", () => {
    const old = item("s", "Smotana", "dairy", null, { recipe_keys: ["pal"], note: "potrebné 200 ml · na Palacinky" });
    const { own: o, sections } = listSections([old], plans);
    expect(o).toEqual([]);
    expect(sections[1]!.rows.map((x) => x.note)).toEqual(["potrebné 200 ml"]);
  });
});

describe("aktívny nákup – jeden riadok na výrobok", () => {
  const nb = (x: string) => x.replace(/\u00a0/g, " ");
  it("vlastné aj receptové Maslo = jeden riadok: recepty presne, vlastná ako napísaná", () => {
    const a = item("a", "Maslo", "dairy", [need("pizza", "Pizza", "maslo", 1, "lyzica"), need("pal", "Palacinky", "maslo", 150, "g")]);
    const b = item("b", "maslo", "dairy", null, { quantity: 2 });
    const c = item("c", "Mlieko", "dairy", [need("pal", "Palacinky", "mlieko", 500, "ml")]);
    const g = shopGroups([a, b, c]);
    expect(g.map((x) => [x.name, x.items.length, nb(x.amount)])).toEqual([["Maslo", 2, "1 lyžica + 150 g + 2 ks"], ["Mlieko", 1, "500 ml"]]);
    expect(g[0]!.recipe!.per).toEqual([{ key: "pizza", name: "Pizza", text: "1 lyžica" }, { key: "pal", name: "Palacinky", text: "150 g" }]);
    expect(g[0]!.own.map(nb)).toEqual(["2 ks"]);
    expect(g[1]!.own).toEqual([]);
  });
  it("rovnaká jednotka z viacerých receptov sa sčíta (550 g + 200 g = 750 g)", () => {
    const g = shopGroups([item("s", "Kyslá smotana", "dairy", [need("k", "Krémový cheesecake", "kysla_smotana", 300, "g"), need("k", "Krémový cheesecake", "kysla_smotana", 250, "g"), need("b", "Bryndzové halušky", "kysla_smotana", 200, "g")])]);
    expect(g[0]!.amount).toBe("750 g");
    expect(g[0]!.recipe!.per.map((x) => [x.name, x.text])).toEqual([["Krémový cheesecake", "550 g"], ["Bryndzové halušky", "200 g"]]);
  });
  it("rôzne jednotky sa nesčítajú; samotná vlastná položka je len jej množstvo", () => {
    const g = shopGroups([item("a", "Syr", "dairy", null, { quantity: 0.2, unit: "kg" }), item("b", "Syr", "dairy")]);
    expect(nb(g[0]!.amount)).toBe("200 g + 1 ks");
    const c = shopGroups([item("a", "Chlieb", "bakery")])[0]!;
    expect([c.recipe, nb(c.amount)]).toEqual([null, "1 ks"]);
  });
  it("staršia položka z receptu (bez needs) ukáže potrebu a recepty z poznámky", () => {
    const old = item("s", "Smotana", "dairy", null, { recipe_keys: ["pal"], note: "potrebné 200 ml · na Palacinky" });
    const g = shopGroups([old])[0]!;
    expect(g.own).toEqual([]);
    expect(g.older.map((x) => [nb(x.text), x.need, x.recipes])).toEqual([["1 ks", "200 ml", ["Palacinky"]]]);
  });
  // Snímky majiteľa 15. 12.: „Pomaranč 1 ks + 1 ks + 1 ks“, „1 ks pre teba“ dvakrát, „Limetka 1 ks + podľa potreby + 1 ks“.
  it("recept + dve vlastné rovnaké položky = jeden súčet a „pre teba“ raz", () => {
    const r = item("r", "Pomaranč", "produce", [need("mex", "Mexické fajitas", "pomaranc", 1, "ks")]);
    const g = shopGroups([r, item("a", "Pomaranč", "produce", null, { unit: null }), item("b", "Pomaranč", "produce", null, { unit: null })])[0]!;
    expect([nb(g.amount), g.own.map(nb), g.recipe!.per.map((x) => nb(x.text))]).toEqual(["3 ks", ["2 ks"], ["1 ks"]]);
  });
  it("„podľa potreby“ nie je v súčte na kúpu, ostane v rozpise receptu", () => {
    const r = item("r", "Limetka", "produce", [need("mex", "Mexické fajitas", "limetka", 1, "ks"), need("mex", "Mexické fajitas", "limetka", 0, "podla_potreby")]);
    const g = shopGroups([r, item("a", "Limetka", "produce", null, { unit: null })])[0]!;
    expect([nb(g.amount), nb(g.recipe!.total), g.own.map(nb)]).toEqual(["2 ks", "1 ks + podľa potreby", ["1 ks"]]);
  });
  it("gramy z receptu a kusy pre teba vedľa seba; kilá sa sčítajú s gramami", () => {
    const r = item("r", "Zemiaky", "produce", [need("b", "Bryndzové halušky", "zemiaky", 500, "g")]);
    expect(nb(shopGroups([r, item("a", "Zemiaky", "produce")])[0]!.amount)).toBe("500 g + 1 ks");
    expect(nb(shopGroups([r, item("a", "Zemiaky", "produce", null, { quantity: 1, unit: "kg" })])[0]!.amount)).toBe("1,5 kg");
  });
  it("pokyn 15. 12.: 500 g na recept + 500 g pre mňa = 1 kg; 1 kus pre mňa ostane vedľa (na dvoch riadkoch)", () => {
    const r = item("r", "Zemiaky", "produce", [need("b", "Bryndzové halušky", "zemiaky", 500, "g")]);
    const g = shopGroups([r, item("a", "Zemiaky", "produce", null, { quantity: 500, unit: "g" })])[0]!;
    expect(nb(g.amount)).toBe("1 kg");
    expect(g.own.map(nb)).toEqual(["500 g"]);
    const k = shopGroups([r, item("a", "zemiaky", "produce")])[0]!;
    expect(k.amountParts.map(nb)).toEqual(["500 g", "1 ks"]);
    expect(k.own.map(nb)).toEqual(["1 ks"]);
  });
  it("tvar slova nerozdelí výrobok (Pomaranče z receptu + Pomaranč pre mňa = jeden riadok)", () => {
    const r = item("r", "Pomaranče", "produce", [need("m", "Mexické kura", "pomaranc", 2, "ks")]);
    const gs = shopGroups([r, item("a", "Pomaranč", "produce")]);
    expect(gs).toHaveLength(1);
    expect(nb(gs[0]!.amount)).toBe("3 ks");
  });
  it("pokyn 15. 12. (smotana): 500 g na recept + 200 g pre mňa = 700 g; alebo + 1 ks vedľa – nikdy oboje naraz", () => {
    const r = item("r", "Smotana na varenie", "dairy", [need("k", "Kura na smotane", "smotana", 500, "g")]);
    const rec = shopGroups([r])[0]!.recipe;
    expect(buyParts(rec, [{ quantity: 200, unit: "g" }]).map(nb)).toEqual(["700 g"]);
    expect(buyParts(rec, [{ quantity: 1, unit: null }]).map(nb)).toEqual(["500 g", "1 ks"]);
    expect(buyParts(rec, [{ quantity: 0.2, unit: "kg" }]).map(nb)).toEqual(["700 g"]);
  });
  it("bez čísla v recepte a bez vlastnej položky ukáže text receptu", () => {
    const r = item("r", "Petržlenová vňať", "produce", [need("mex", "Mexické fajitas", "petrzlen", 0, "")]);
    expect(nb(shopGroups([r])[0]!.amount)).toBe("bez množstva");
  });
  it("rovnaký názov v inom oddelení je iný výrobok", () => {
    expect(shopGroups([item("a", "Hrášok", "frozen"), item("b", "Hrášok", "pantry")])).toHaveLength(2);
  });
});
