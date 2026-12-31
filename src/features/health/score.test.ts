import { describe, expect, it } from "vitest";
import { badges, challenge, history, kinds, levelOf, rateTrips, score, scoreAt, tripResult, weekStart, type Food, type RawTrip } from "./score";

const foods = (veg: number, whole: number, fish: number, processed: number, sweet: number, other: number): Food[] =>
  Object.entries({ veg, whole, fish, processed, sweet, other }).flatMap(([g, n]) => Array.from({ length: n }, (_, i) => ({ name: `${g}${i}`, g: g as Food["g"] })));
const trip = (d: string, ...names: string[]): RawTrip => ({ d, items: names.map((n) => [n, null]) });

describe("skóre zdravých nákupov", () => {
  it("s málo potravinami sa neukáže", () => {
    expect(score(foods(5, 1, 1, 0, 0, 5))).toBeNull();
  });
  it("nákup podľa odporúčaní má 100, samé sladkosti a údeniny 0", () => {
    expect(score(foods(8, 3, 1, 0, 1, 7))!.total).toBe(100);
    expect(score(foods(0, 0, 0, 8, 12, 0))!.total).toBe(0);
  });
  it("nezávisí od veľkosti domácnosti (dvojnásobný nákup = rovnaké skóre)", () => {
    expect(score(foods(10, 2, 0, 4, 8, 16))!.total).toBe(score(foods(20, 4, 0, 8, 16, 32))!.total);
  });
  it("viac zeleniny skóre zvýši, viac sladkostí zníži", () => {
    const base = score(foods(6, 1, 0, 2, 4, 17))!.total;
    expect(score(foods(9, 1, 0, 2, 4, 14))!.total).toBeGreaterThan(base);
    expect(score(foods(6, 1, 0, 2, 7, 14))!.total).toBeLessThan(base);
  });
  it("časti sa sčítajú na výsledok a poznajú úroveň", () => {
    const s = score(foods(6, 1, 0, 2, 4, 17))!;
    expect(Math.round(s.parts.reduce((a, p) => a + p.pts, 0))).toBe(s.total);
    expect([0, 39, 40, 60, 79, 80, 100].map(levelOf)).toEqual([0, 0, 1, 2, 2, 3, 3]);
  });
  it("počíta len posledné 4 týždne a len bez korenia či drogérie", () => {
    const many = Array.from({ length: 16 }, () => "Jablká");
    const trips = rateTrips([trip("2026-11-01", ...Array.from({ length: 20 }, () => "Horalky")), trip("2026-12-20", ...many, "Soľ", "Káva")]);
    expect(scoreAt(trips, "2026-12-31")!.n).toBe(16);
    expect(history(trips, "2026-12-31").map((x) => x.total === null)).toEqual([false, false, false, true, true, true, false, false]);
  });
});

describe("výzva týždňa", () => {
  const before = rateTrips([trip("2026-12-20", ...Array.from({ length: 12 }, () => "Rožky"), ...Array.from({ length: 6 }, () => "Horalky"), "Jablká", "Mrkva")]);
  it("týždeň sa začína v pondelok", () => {
    expect(weekStart("2026-12-31")).toBe("2026-12-28");
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
  });
  it("počas týždňa sa nemení, ani keď sa medzitým nakúpi", () => {
    const now = [...before, ...rateTrips([trip("2026-12-29", "Losos", "Šošovica", "Brokolica", "Paprika", "Cuketa")])];
    expect(challenge(now, "2026-12-29")!.id).toBe(challenge(before, "2026-12-28")!.id);
    expect(challenge(now, "2027-01-03")!.id).toBe(challenge(before, "2026-12-28")!.id);
  });
  it("strieda sa medzi oblasťami, kde je čo zlepšiť", () => {
    const all = [0, 1, 2, 3].map((w) => challenge(rateTrips([trip(`2026-12-${String(6 + 7 * w).padStart(2, "0")}`, ...Array.from({ length: 16 }, () => "Rožky"))]), `2026-12-${String(7 + 7 * w).padStart(2, "0")}`)!.id);
    expect(new Set(all).size).toBeGreaterThan(1);
  });
  it("bez dát žiadna výzva", () => {
    expect(challenge([], "2026-12-31")).toBeNull();
  });
  it("druhy: farba ani množné číslo nerobia nový druh", () => {
    expect(kinds(["Červená paprika", "Paprika", "Jablko", "Jablká", "Mrkva"].map((name) => ({ name, g: "veg" })), "veg")).toBe(3);
  });
});

describe("odznaky a karta po nákupe", () => {
  it("odznaky sa počítajú z histórie a majú priebeh", () => {
    const b = badges(rateTrips([trip("2026-12-01", "Losos", "Šošovica", "Jablká"), trip("2026-12-08", "Tuniak", "Rožky", "Mrkva")]), [{ d: "2026-12-02", key: "a" }, { d: "2026-12-03", key: "a" }]);
    const by = Object.fromEntries(b.map((x) => [x.id, x]));
    expect(by.first!.got).toBe(true);
    expect(by.fish).toMatchObject({ n: 2, goal: 4, got: false });
    expect(by.cook10!.n).toBe(2);
    expect(by.explore!.n).toBe(1);
  });
  it("po nákupe ukáže len to, čo pribudlo práve týmto nákupom", () => {
    const items = ["Jablká", "Mrkva", "Šošovica", "Rožky", "Soľ"].map((n) => [n, null] as [string, null]);
    const r = tripResult([], [], items, "2026-12-31")!;
    expect(r.foods.length).toBe(4);
    expect(r.good).toBe(3);
    expect(r.newBadges.map((x) => x.id)).toEqual(["first"]);
    expect(tripResult(rateTrips([trip("2026-12-30", "Jablká", "Mrkva", "Rožky")]), [], items, "2026-12-31")!.newBadges).toEqual([]);
  });
  it("malý nákup sa nehodnotí", () => {
    expect(tripResult([], [], [["Mlieko", null], ["Rožky", null]], "2026-12-31")).toBeNull();
  });
});
