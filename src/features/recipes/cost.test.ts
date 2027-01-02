import { describe, expect, it } from "vitest";
import { fullCost } from "./logic";

const row = (cost: number) => ({ cost });

describe("fullCost – cena len pri známych cenách aspoň 90 % surovín", () => {
  it("všetky suroviny s cenou → súčet", () => {
    expect(fullCost([row(2), row(3), row(1.5)])).toBeCloseTo(6.5);
  });
  it("3 z 10 surovín s cenou → žiadna cena", () => {
    expect(fullCost([row(2), row(3), row(1), ...Array.from({ length: 7 }, () => row(0))])).toBe(0);
  });
  it("9 z 10 → cena (90 %), 8 z 10 → nič", () => {
    expect(fullCost([...Array.from({ length: 9 }, () => row(1)), row(0)])).toBe(9);
    expect(fullCost([...Array.from({ length: 8 }, () => row(1)), row(0), row(0)])).toBe(0);
  });
  it("surovina bez množstva so známou cenou sa ráta ako jeden nákup, bez ceny chýba", () => {
    expect(fullCost([row(5), row(4)])).toBe(9);
    expect(fullCost([row(5), row(4), row(0)])).toBe(0);
  });
  it("prázdny zoznam → nič", () => expect(fullCost([])).toBe(0));
});
