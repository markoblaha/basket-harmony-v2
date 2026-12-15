import { describe, expect, it } from "vitest";
import { priceQty, recipeAmount } from "./amounts";

const need = (r: string, n: string, q: number, u: string, f: string | null = "kysla_smotana") => ({ r, n, k: f ?? "x:vec", f, q, u });
const item = (needs: unknown, x: Record<string, unknown> = {}) => ({ name: "Kyslá smotana", category_id: "dairy", quantity: 4, unit: "ks", needs, ...x });

describe("presné množstvo z receptov", () => {
  it("rovnaká jednotka sa sčíta, po receptoch zvlášť", () => {
    const a = recipeAmount(item([need("k", "Cheesecake", 550, "g"), need("b", "Halušky", 200, "g")]))!;
    expect(a.total).toBe("750 g");
    expect(a.per.map((x) => x.text)).toEqual(["550 g", "200 g"]);
    expect([a.qty, a.unit, a.food]).toEqual([750, "g", "kysla_smotana"]);
  });
  it("rôzne jednotky vedľa seba, bez čísla text receptu", () => {
    expect(recipeAmount(item([need("c", "Cheesecake", 100, "g", "smotana"), need("c", "Cheesecake", 2, "lyzica", "smotana")]))!.total).toBe("100 g + 2 lyžice");
    expect(recipeAmount(item([need("c", "Cheesecake", 0, "podla_chuti", "vanilka")]))!.total).toBe("podľa chuti");
    expect(recipeAmount(item([need("c", "Cheesecake", 0, "", null)]))!.total).toBe("bez množstva");
  });
  it("vlastná položka nemá množstvo z receptov", () => {
    expect(recipeAmount(item(null))).toBeNull();
  });
  it("odhad ceny: surovina z receptov podľa potreby, ručne zmenená a vlastná podľa quantity", () => {
    const nd = [need("k", "Cheesecake", 550, "g"), need("b", "Halušky", 200, "g")];
    expect(priceQty(item(nd))).toEqual({ quantity: 750, unit: "g", food: "kysla_smotana" });
    expect(priceQty(item(nd, { qty_manual: true }))).toEqual({ quantity: 4, unit: "ks", food: null });
    expect(priceQty(item(null, { quantity: 2 }))).toEqual({ quantity: 2, unit: "ks", food: null });
    // bez množstva → 1 bežné balenie (odhad bez množstva)
    expect(priceQty(item([need("c", "Cheesecake", 0, "podla_chuti", "vanilka")]))).toEqual({ quantity: null, unit: null, food: "vanilka" });
  });
});
