import { describe, expect, it } from "vitest";
import { FOODS } from "./foods";
import { keepDays, mealRank, shopsClosed, splitPlan, type SplitMeal } from "./split";

const M = (id: string, day: string, items: [string, string][], meal?: string): SplitMeal => ({ id, day, meal, items: items.map(([name, cat]) => ({ name, cat })) });
const RICE: [string, string] = ["Ryža", "pantry"];
const CHICK: [string, string] = ["Kuracie prsia", "meat_fish"];
const FISH: [string, string] = ["Losos filet", "meat_fish"];
const PORK: [string, string] = ["Bravčové pliecko", "meat_fish"];
// streda 2. 12. 2026
const T = "2026-12-02";

describe("ako dlho vydržia suroviny", () => {
  it("ryby a mleté mäso deň, hydina dva, kusy mäsa tri, trvanlivé bez obmedzenia", () => {
    expect(["Losos filet", "Mleté mäso zmiešané", "Kuracie prsia", "Bravčové pliecko"].map((n) => keepDays(n, "meat_fish"))).toEqual([1, 1, 2, 3]);
    expect([keepDays("Ryža", "pantry"), keepDays("Mrazený hrášok", "frozen"), keepDays("Tuniak v oleji", "meat_fish"), keepDays("Zemiaky", "produce")]).toEqual(Array(4).fill(Infinity));
    expect([keepDays("Bazalka čerstvá", "produce"), keepDays("Cuketa", "produce"), keepDays("Chlieb", "bakery"), keepDays("Údený losos", "meat_fish")]).toEqual([3, 7, 2, 5]);
  });
  it("každá čerstvá ryba z databázy potravín vydrží deň (podľa alergénu, nie podľa zoznamu názvov)", () => {
    const fish = Object.values(FOODS).filter((f) => f.cat === "meat_fish" && f.al?.includes("ryby"));
    expect(fish.length).toBeGreaterThan(8);
    expect(fish.filter((f) => keepDays(f.name, f.cat) > 1 && !/uden|konzerv|olej|sušen|ančov|sardin|vlastnej/i.test(f.name.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))).map((f) => f.name)).toEqual([]);
  });
  it("názov nepomýli: jarná cibuľka vädne, cibuľa nie, bravčová masť vydrží", () => {
    expect([keepDays("Jarná cibuľka", "produce"), keepDays("Cibuľa", "produce"), keepDays("Bravčová masť", "meat_fish"), keepDays("Sliepka", "meat_fish"), keepDays("Krutóny", "bakery")]).toEqual([3, Infinity, Infinity, 2, 7]);
  });
});

describe("rozdelenie plánu do nákupov", () => {
  it("trvanlivé recepty sa kúpia naraz", () => {
    const s = splitPlan([M("a", "2026-12-03", [RICE]), M("b", "2026-12-06", [RICE])], [], T);
    expect(s.trips).toHaveLength(1);
    expect(s.trips[0]).toMatchObject({ day: "2026-12-03", listId: null, meals: ["a", "b"], why: null });
  });
  it("čerstvé veci na neskôr dostanú vlastný nákup, počet je najmenší možný", () => {
    const s = splitPlan([M("po", "2026-12-07", [FISH]), M("st", "2026-12-02", [CHICK]), M("pi", "2026-12-04", [CHICK, RICE]), M("ne", "2026-12-06", [PORK])], [], T);
    expect(s.trips.map((x) => [x.day, x.meals])).toEqual([
      ["2026-12-02", ["st", "pi"]],
      ["2026-12-06", ["ne", "po"]],
    ]);
    expect(s.trips[1]!.why).toEqual({ name: "Losos filet", days: 1 });
  });
  it("využije nákup, ktorý už je naplánovaný", () => {
    const s = splitPlan([M("a", "2026-12-06", [CHICK])], [{ id: "L", day: "2026-12-05" }, { id: "X", day: null }], T);
    expect(s.trips).toEqual([{ day: "2026-12-05", listId: "L", meals: ["a"], why: { name: "Kuracie prsia", days: 2 } }]);
  });
  it("raňajky sa kupujú deň vopred, dnešné ešte dnes", () => {
    expect(splitPlan([M("r", "2026-12-04", [RICE], "breakfast")], [], T).trips[0]!.day).toBe("2026-12-03");
    expect(splitPlan([M("r", T, [RICE], "breakfast")], [], T).trips[0]!.day).toBe(T);
  });
  it("nakupuje sa len v zvolené dni", () => {
    // len sobota (6): ryža na nedeľu v sobotu
    expect(splitPlan([M("a", "2026-12-06", [RICE])], [], T, [6]).trips[0]!.day).toBe("2026-12-05");
  });
  it("keď zvolené dni nestačia, kúpi sa skôr a appka upozorní", () => {
    const s = splitPlan([M("ryba", "2026-12-08", [FISH])], [], T, [6]);
    expect(s.trips[0]!.day).toBe("2026-12-05");
    expect(s.tight).toEqual([{ id: "ryba", name: "Losos filet", days: 1, best: "2026-12-07" }]);
  });
  it("keď do varenia žiadny zvolený deň nie je, navrhne deň varenia", () => {
    const s = splitPlan([M("a", "2026-12-03", [CHICK])], [], T, [6]);
    expect(s.trips[0]!.day).toBe("2026-12-03");
    expect(s.tight).toEqual([]);
  });
  it("recept bez chýbajúcich surovín nákup nepotrebuje", () => {
    expect(splitPlan([M("a", "2026-12-03", [])], [], T).trips).toEqual([]);
  });
  it("nenavrhne nákup na deň, keď sú obchody zatvorené", () => {
    expect(["2027-01-01", "2026-12-25", "2026-12-26", "2026-04-03", "2026-04-05", "2027-03-26", "2027-03-28"].map(shopsClosed)).toEqual(Array(7).fill(true));
    expect(["2027-01-06", "2026-04-06", "2026-05-01", "2026-12-24", "2027-01-02"].map(shopsClosed)).toEqual(Array(5).fill(false));
    expect(splitPlan([M("a", "2027-01-01", [CHICK])], [], "2026-12-30").trips[0]!.day).toBe("2026-12-31");
  });
  it("na želanie rozdelí aj to, čo by sa dalo kúpiť naraz, na podobne veľké nákupy", () => {
    const three = [M("a", "2026-12-03", [RICE]), M("b", "2026-12-04", [RICE]), M("c", "2026-12-06", [RICE, RICE])];
    expect(splitPlan(three, [], T)).toMatchObject({ min: 1, canMore: true, trips: [{ meals: ["a", "b", "c"] }] });
    const two = splitPlan(three, [], T, [], 2);
    expect(two.trips.map((x) => [x.day, x.meals])).toEqual([["2026-12-03", ["a", "b"]], ["2026-12-06", ["c"]]]);
    const max = splitPlan(three, [], T, [], 9);
    expect(max.trips.map((x) => x.meals)).toEqual([["a"], ["b"], ["c"]]);
    expect(max.canMore).toBe(false);
  });
  it("menej nákupov, ako dovolí čerstvosť, sa nedá", () => {
    const s = splitPlan([M("a", T, [FISH]), M("b", "2026-12-08", [FISH])], [], T, [], 1);
    expect([s.min, s.trips.length]).toEqual([2, 2]);
  });
  it("každé jedlo sa kúpi práve raz, najneskôr v deň varenia a nie skôr, ako vydrží (náhodné plány)", () => {
    let seed = 7;
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    const kinds = [RICE, CHICK, FISH, PORK, ["Cuketa", "produce"], ["Chlieb", "bakery"]] as [string, string][];
    for (let i = 0; i < 400; i++) {
      const ms = Array.from({ length: 1 + rnd(9) }, (_, k) => M(`m${k}`, `2026-12-0${2 + rnd(7)}`, Array.from({ length: 1 + rnd(4) }, () => kinds[rnd(kinds.length)]!), ["breakfast", "lunch", "dinner"][rnd(3)]));
      const s = splitPlan(ms, rnd(2) ? [{ id: "L", day: `2026-12-0${2 + rnd(7)}` }] : [], T, [], rnd(5));
      expect(s.trips.flatMap((x) => x.meals).sort()).toEqual(ms.map((m) => m.id).sort());
      expect(new Set(s.trips.map((x) => x.day)).size).toBe(s.trips.length);
      expect(s.tight).toEqual([]);
      for (const x of s.trips) for (const id of x.meals) {
        const m = ms.find((y) => y.id === id)!;
        const keep = Math.min(...m.items.map((y) => keepDays(y.name, y.cat)));
        const age = (Date.parse(m.day) - Date.parse(x.day)) / 864e5;
        expect(age).toBeGreaterThanOrEqual(0);
        expect(age).toBeLessThanOrEqual(Math.max(keep, m.meal === "breakfast" ? 1 : 0));
      }
    }
  });
  it("poradie jedál v dni", () => {
    expect([..."dlbs"].map((c) => ({ d: "dinner", l: "lunch", b: "breakfast", s: "snack" })[c]!).concat("").sort((a, b) => mealRank(a) - mealRank(b))).toEqual(["breakfast", "lunch", "", "dinner", "snack"]);
  });
});
