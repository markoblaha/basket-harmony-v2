import { describe, expect, it, vi } from "vitest";
import type { Estimate } from "./itemCatalog";
import { shelfPrice } from "./ListParts";
import { isFreshMissing } from "./missing";
import { ofWord } from "./totals";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

describe("ofWord – „2 z 5“, ale „2 zo 6“", () => {
  it("podľa výslovnosti čísla", () => {
    for (const n of [4, 6, 7, 14, 16, 17, 40, 63, 100, 199, 600]) expect(ofWord(n), String(n)).toBe("zo");
    for (const n of [1, 2, 3, 5, 8, 9, 10, 12, 15, 20, 23, 54, 80, 200]) expect(ofWord(n), String(n)).toBe("z");
  });
});

describe("isFreshMissing – otázka na bloček len do 3 dní", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");
  const l = (days: number, receipt_state = "LATER") => ({ completed_at: new Date(now - days * 86_400_000).toISOString(), receipt_state }) as Parameters<typeof isFreshMissing>[0];
  it("čerstvý áno, starší nie", () => {
    expect(isFreshMissing(l(1), now)).toBe(true);
    expect(isFreshMissing(l(5), now)).toBe(false);
    expect(isFreshMissing({ ...l(1), completed_at: null }, now)).toBe(false);
  });
});

describe("shelfPrice – cena ako na regáli, nič vymyslené", () => {
  const e = (size_value: number | null, size_unit: string | null, up: number, unit_price: number | null = null) =>
    ({ perKg: false, price: { up, unit_price, product: { size_value, size_unit } } }) as unknown as Estimate;
  it("bez známeho balenia nevráti nič", () => {
    expect(shelfPrice(e(null, null, 2.39))).toBeNull();
  });
  it("kusové balenie: cena balenia a jeho veľkosť", () => {
    expect(shelfPrice(e(10, "ks", 2.39))).toEqual({ price: "2,39\u00a0€", pack: "balenie 10 ks" });
  });
});
