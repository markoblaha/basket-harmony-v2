import { describe, expect, it } from "vitest";
import { readMs } from "./toast";

describe("readMs – čas na prečítanie hlášky", () => {
  it("krátka hláška ostane aspoň minimum", () => {
    expect(readMs("Uložené", 3500, 8000)).toBe(3500);
  });
  it("dlhšia veta ostane dlhšie, ale nie donekonečna", () => {
    const short = readMs("Zoznam upravený", 3500, 8000);
    const long = readMs("Bloček priradený k nákupu Veľký nákup na víkend – skutočné ceny sú pri položkách", 3500, 8000);
    expect(long).toBeGreaterThan(short);
    expect(long).toBeLessThanOrEqual(8000);
    expect(readMs("x".repeat(500), 3500, 8000)).toBe(8000);
  });
});
