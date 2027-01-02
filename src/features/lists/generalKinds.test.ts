/** Všeobecné názvy a druhy v okne s bublinami: každá možnosť musí byť v mape cien, aby mala cenu aj kategóriu. */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: { rpc: vi.fn(), from: () => ({}) } }));
const { GENERAL, generalOf, rankKinds } = await import("./generalKinds");
const { buildCatalog } = await import("./itemCatalog");

const map = new Set(
  readFileSync("tools/ceny/druhy.txt", "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .flatMap((l) => l.split(" | ")[0]!.split(",").map((x) => x.trim())),
);

describe("všeobecné názvy", () => {
  it("každá možnosť je druh z mapy cien a v ponuke je len raz", () => {
    const missing = GENERAL.flatMap((g) => g.kinds).filter((k) => !map.has(k));
    expect(missing).toEqual([]);
    for (const g of GENERAL) expect(new Set(g.kinds).size, g.names[0]).toBe(g.kinds.length);
    const names = GENERAL.flatMap((g) => g.names);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
  it("pýta sa len na celý všeobecný názov", () => {
    expect(generalOf("Korenie")?.kinds[0]).toBe("Čierne korenie");
    expect(generalOf("korenie")).toBeTruthy();
    for (const n of ["Čierne korenie", "Korenie na kura", "Mlieko", "Maslo", "Syr Gouda"]) expect(generalOf(n), n).toBeNull();
  });
  it("čo domácnosť kupuje, ide prvé", () => {
    const day = new Date().toISOString().slice(0, 10);
    const buy = { d: day, s: "Lidl", k: "lidl", t: 1, p: 1, q: 1, u: "ks" };
    const c = buildCatalog([{ id: "1", name: "Rasca mletá", kind: "Rasca", brand: null, category_id: "pantry", size_value: 20, size_unit: "g", buys: [buy, buy] }]);
    expect(rankKinds(generalOf("korenie")!, c)[0]).toMatchObject({ name: "Rasca", bought: true, categoryId: "pantry" });
    expect(rankKinds(generalOf("korenie")!, undefined)[0]).toMatchObject({ name: "Čierne korenie", bought: false });
  });
});
