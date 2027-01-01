import { describe, expect, it } from "vitest";
import { kinds, mealDay, mealState, rate, rateTrips, tripNote, weekDays, weekMix, weekModel, weekStart, type PlanLite, type RawTrip } from "./week";

const plan = (id: string, o: Partial<PlanLite> = {}): PlanLite => ({ id, recipe_key: id, recipe_name: id, portions: 4, list_id: null, status: "PENDING", created_at: `2027-01-01T10:00:0${id.length}Z`, cooked_at: null, planned_on: null, meal: null, ...o });
const trip = (d: string, ...names: string[]): RawTrip => ({ d, items: names.map((n) => [n, null]) });

describe("týždeň", () => {
  it("začína v pondelok a má sedem dní aj cez koniec roka", () => {
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
    expect(weekDays("2026-12-28")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
  });

  it("stav jedla vyplýva z varenia, nákupu a zásob", () => {
    const lists = [{ id: "a", planned_for: "2027-01-02", completed_at: null }, { id: "b", planned_for: null, completed_at: "2027-01-01T15:00:00Z" }];
    expect(mealState(plan("x", { status: "COOKED" }), lists, 3)).toBe("cooked");
    expect(mealState(plan("x", { list_id: "a" }), lists, 0)).toBe("listed");
    expect(mealState(plan("x", { list_id: "b" }), lists, 3)).toBe("ready");
    expect(mealState(plan("x"), lists, 3)).toBe("todo");
    expect(mealState(plan("x"), lists, 0)).toBe("ready");
    // navarené dopredu: nekupuje sa ani nevarí, nech je v zásobách čokoľvek
    expect(mealState(plan("x", { leftover_of: "y" }), lists, 3)).toBe("left");
    // zoznam medzitým zmizol → rozhodujú zásoby
    expect(mealState(plan("x", { list_id: "zmazany" }), lists, 2)).toBe("todo");
  });

  it("deň jedla: uvarené podľa varenia, naplánované podľa plánu, inak podľa nákupu", () => {
    const lists = [{ id: "a", planned_for: "2027-01-02", completed_at: null }];
    expect(mealDay(plan("x", { status: "COOKED", planned_on: "2027-01-05", cooked_at: "2027-01-01T12:00:00Z" }), lists)).toBe("2027-01-01");
    expect(mealDay(plan("x", { planned_on: "2027-01-05", list_id: "a" }), lists)).toBe("2027-01-05");
    expect(mealDay(plan("x", { list_id: "a" }), lists)).toBe("2027-01-02");
    expect(mealDay(plan("x"), lists)).toBeNull();
  });

  it("zložený týždeň: uvarené prvé, potom podľa jedla dňa; zrušené nie sú; nákup podľa skutočného dňa", () => {
    const days = weekModel(
      [
        plan("vecera", { planned_on: "2027-01-01", meal: "dinner" }),
        plan("obed", { planned_on: "2027-01-01", meal: "lunch" }),
        plan("hotove", { status: "COOKED", cooked_at: "2027-01-01T12:00:00Z", meal: "snack" }),
        plan("zrusene", { status: "DISMISSED", planned_on: "2027-01-01" }),
      ],
      [{ id: "a", planned_for: "2026-12-30", completed_at: "2026-12-31T12:00:00Z" }],
      "2026-12-28",
    );
    expect(days[4]!.meals.map((m) => m.id)).toEqual(["hotove", "obed", "vecera"]);
    expect(days[2]!.trips).toHaveLength(0);
    expect(days[3]!.trips).toHaveLength(1);
  });
});

describe("z čoho sú nákupy", () => {
  const veg = ["Mrkva", "Jablká", "Paprika", "Brokolica", "Banány", "Cuketa"];
  it("málo potravín = nič sa neukáže", () => {
    expect(weekMix(rateTrips([trip("2026-12-29", "Mrkva", "Rožky")]), "2026-12-28")).toBeNull();
  });
  it("pestrý týždeň sedí vo všetkom, počíta sa len daný týždeň", () => {
    const m = weekMix(rateTrips([trip("2026-12-29", ...veg, "Losos", "Šošovica", "Ovsené vločky", "Mlieko"), trip("2026-12-20", "Horalky", "Saláma")]), "2026-12-28")!;
    expect(m.rows.map((r) => r.ok)).toEqual([true, true, true, true]);
    expect([m.good, m.need]).toEqual([4, null]);
    expect(m.rows[0]!.usual).toBeNull();
  });
  it("povie, čo chýba, a porovná so zvyčajným týždňom domácnosti", () => {
    const old = ["2026-12-15", "2026-12-08"].map((d) => trip(d, ...veg.slice(0, 4), "Losos", "Rožky", "Mlieko", "Vajcia", "Saláma"));
    const m = weekMix(rateTrips([trip("2026-12-29", ...veg, "Mlieko", "Rožky", "Vajcia"), ...old]), "2026-12-28")!;
    expect(m.need).toBe("fish");
    expect(m.rows.find((r) => r.id === "veg")).toMatchObject({ n: 6, usual: 4, ok: true });
    expect(m.rows.find((r) => r.id === "fish")).toMatchObject({ n: 0, usual: 1, ok: false });
  });
  it("rovnaký druh pod iným názvom je jeden", () => {
    expect(kinds(rate([["Červená paprika", null], ["Paprika", null], ["Jablko", null], ["Jablká", null]]), "veg")).toBe(2);
  });
  it("veta po nákupe len keď je pravdivá", () => {
    const before = rateTrips(["2026-12-10", "2026-12-15", "2026-12-20"].map((d) => trip(d, "Mrkva", "Jablká", "Rožky")));
    const it5 = veg.slice(0, 5).map((n) => [n, null] as [string, null]);
    expect(tripNote(before, it5, "2027-01-01")).toEqual({ id: "best", n: 5 });
    expect(tripNote(before.slice(0, 2), it5, "2027-01-01")).toEqual({ id: "veg", n: 5 });
    expect(tripNote(before, [["Losos", null], ["Mrkva", null]], "2027-01-01")).toEqual({ id: "fish", n: 1 });
    expect(tripNote(before, [["Rožky", null], ["Prací prášok", null]], "2027-01-01")).toBeNull();
  });
});
