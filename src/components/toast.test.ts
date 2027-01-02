import { describe, expect, it } from "vitest";
import { enqueue, readMs, type QItem } from "./toast";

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

describe("enqueue – rad hlášok", () => {
  const info = (text: string): QItem => ({ text, tone: "info" });
  const err = (text: string): QItem => ({ text, tone: "error" });
  it("prázdno: hláška sa ukáže hneď", () => {
    expect(enqueue(null, [], info("A"))).toEqual({ show: info("A"), queue: [] });
  });
  it("ďalšia informácia počká, neprepíše aktuálnu", () => {
    expect(enqueue(info("A"), [], info("B"))).toEqual({ show: null, queue: [info("B")] });
  });
  it("chyba má prednosť pred informáciou", () => {
    expect(enqueue(info("A"), [], err("X"))).toEqual({ show: err("X"), queue: [] });
  });
  it("informácia s Vrátiť sa po chybe ešte ukáže", () => {
    const undo: QItem = { text: "Zmazané", tone: "info", undo: () => undefined };
    const r = enqueue(undo, [], err("X"));
    expect(r.show).toEqual(err("X"));
    expect(r.queue).toEqual([undo]);
  });
  it("informácia chybu neprepíše – počká", () => {
    expect(enqueue(err("X"), [], info("A"))).toEqual({ show: null, queue: [info("A")] });
  });
  it("rovnaká hláška sa nezopakuje", () => {
    expect(enqueue(info("A"), [], info("A"))).toEqual({ show: null, queue: [] });
    expect(enqueue(info("A"), [info("B")], info("B"))).toEqual({ show: null, queue: [info("B")] });
  });
  it("čakajú najviac 3 (najnovšie)", () => {
    const r = enqueue(info("A"), [info("B"), info("C"), info("D")], info("E"));
    expect(r.queue.map((q) => q.text)).toEqual(["C", "D", "E"]);
  });
});
