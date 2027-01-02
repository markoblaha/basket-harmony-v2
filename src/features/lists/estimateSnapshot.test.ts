/**
 * Uloženie odhadu pri začatí nákupu (meranie presnosti) a súhrn presnosti vo Výdavkoch.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { QueryClient } from "@tanstack/react-query";

const rpc = vi.fn();
const report = vi.fn();
vi.mock("@/lib/supabase", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a), from: () => ({}) } }));
vi.mock("@/lib/errorReport", () => ({ reportError: (...a: unknown[]) => report(...a) }));

const { buildCatalog } = await import("./itemCatalog");
const { estimatorFor } = await import("./estimate");
const { listTotals } = await import("./totals");
const { listKeys } = await import("./api");
const { buildSnapshot, saveEstimate, snapshotItems } = await import("./estimateSnapshot");
const { accuracySummary } = await import("@/features/analytics/accuracy");

import type { Item } from "./api";
import type { AccuracyTrip } from "@/features/analytics/api";
import type { CatProduct } from "./itemCatalog";

const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
const prod = (id: string, name: string, kind: string, price: number): CatProduct => ({
  id,
  name,
  kind,
  brand: null,
  category_id: "dairy_eggs",
  size_value: null,
  size_unit: null,
  buys: [20, 13, 6].map((ago) => ({ d: day(ago), s: "Lidl", k: "lidl", t: price, q: 1, u: "ks", p: price })),
});
const catalog = buildCatalog([
  prod("11111111-1111-4111-8111-111111111111", "Maslo Pilos 250 g", "Maslo", 2.49),
  prod("22222222-2222-4222-8222-222222222222", "Maslo Tatra 250 g", "Maslo", 2.79),
  prod("33333333-3333-4333-8333-333333333333", "Jogurt biely", "Jogurt", 0.59),
]);
let n = 0;
const item = (name: string, extra: Partial<Item> = {}): Item =>
  ({
    id: `i${++n}`,
    list_id: "L",
    name,
    quantity: 1,
    unit: null,
    note: null,
    status: "OPEN",
    purchased_at: null,
    ...extra,
  }) as Item;

describe("uloženie odhadu pri začatí nákupu", () => {
  beforeEach(() => {
    rpc.mockReset();
    report.mockReset();
  });

  it("uloží ten istý súčet, aký appka ukazuje v zozname, a výrobky, z ktorých počítala", () => {
    const items = [item("Maslo"), item("Jogurt", { quantity: 2 }), item("Niečo neznáme")];
    const e = estimatorFor(catalog);
    const s = buildSnapshot(items, e, "lidl");
    const tot = listTotals(items, e.est, "lidl");
    expect(s.total).toBeCloseTo(tot.v, 2);
    expect(s.priced).toBe(2);
    expect(s.items).toBe(3);
    expect(s.lines).toHaveLength(3);
    // pri druhu sú uložené všetky jeho výrobky, vybraný prvý
    expect(s.lines[0]!.p).toHaveLength(2);
    expect(s.lines[0]!.p).toContain("11111111-1111-4111-8111-111111111111");
    expect(s.lines[2]).toMatchObject({ n: "Niečo neznáme", v: null, p: [] });
  });

  it("pri pokračovaní v nákupe počíta aj s tým, čo sa v tomto nákupe už kúpilo, staršie kúpené nie", () => {
    const start = "2026-12-13T10:00:00Z";
    const items = [
      item("Maslo"),
      item("Jogurt", { status: "PURCHASED", purchased_at: "2026-12-13T10:05:00Z" }),
      item("Chlieb", { status: "PURCHASED", purchased_at: "2026-12-10T10:00:00Z" }),
    ];
    expect(snapshotItems(items, start).map((i) => i.name)).toEqual(["Maslo", "Jogurt"]);
    expect(snapshotItems(items, null).map((i) => i.name)).toEqual(["Maslo"]);
  });

  it("zavolá save_list_estimate s odhadom z pamäte appky (katalóg, položky, zoznam)", async () => {
    const qc = new QueryClient();
    qc.setQueryData(listKeys.lists("H"), [{ id: "L", name: "Lidl", household_id: "H", store_key: "lidl" }]);
    qc.setQueryData(listKeys.catalog("H"), catalog);
    qc.setQueryData(listKeys.items("L"), [item("Maslo"), item("Jogurt")]);
    rpc.mockResolvedValue({ error: null });
    await saveEstimate(qc, "L", null);
    expect(report).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledTimes(1);
    const [fn, args] = rpc.mock.calls[0] as [string, Record<string, unknown>];
    expect(fn).toBe("save_list_estimate");
    expect(args).toMatchObject({ p_list_id: "L", p_priced: 2, p_items: 2 });
    expect(args.p_total as number).toBeGreaterThan(0);
  });

  it("bez cien nič neukladá a chyba servera nákup nezastaví, len sa zapíše", async () => {
    const qc = new QueryClient();
    qc.setQueryData(listKeys.lists("H"), [{ id: "L", name: "Lidl", household_id: "H", store_key: null }]);
    qc.setQueryData(listKeys.catalog("H"), catalog);
    qc.setQueryData(listKeys.items("L"), [item("Niečo neznáme")]);
    await saveEstimate(qc, "L", null);
    expect(rpc).not.toHaveBeenCalled();

    qc.setQueryData(listKeys.items("L"), [item("Maslo")]);
    rpc.mockResolvedValue({ error: { message: "NOT_FOUND" } });
    await expect(saveEstimate(qc, "L", null)).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledTimes(1);
  });
});

describe("súhrn presnosti vo Výdavkoch", () => {
  const trip = (err: number | null, act = 10): AccuracyTrip => ({
    list_id: String(Math.random()),
    name: "Lidl",
    date: "2026-12-01",
    store: "Lidl",
    total: 10,
    lo: 9,
    hi: 11,
    priced: 5,
    items: 6,
    matched: 4,
    est: 10,
    act,
    missing: 0,
    receipt: 15,
    off_list: 5,
    err,
  });

  it("typická odchýlka je stredná hodnota, nespárované nákupy sa nerátajú", () => {
    const s = accuracySummary([trip(0.05), trip(-0.2), trip(0.1), trip(null, 0)]);
    expect(s).toEqual({ n: 3, median: 0.1, within: 2 });
  });

  it("bez spárovaného nákupu sa karta neukáže", () => {
    expect(accuracySummary([])).toBeNull();
    expect(accuracySummary([trip(null, 0)])).toBeNull();
  });
});
