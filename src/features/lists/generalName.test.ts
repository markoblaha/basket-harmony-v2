import { describe, expect, it } from "vitest";
import { generalMatch } from "./generalName";

const rec = [{ name: "Bravčová šunka" }, { name: "Mlieko polotučné" }, { name: "Hladká múka" }, { name: "Vajcia" }];
describe("generalMatch – všeobecný názov k surovine z receptu", () => {
  it("šunka → Bravčová šunka, mlieko → Mlieko polotučné", () => {
    expect(generalMatch("šunka", rec)?.name).toBe("Bravčová šunka");
    expect(generalMatch("mlieko", rec)?.name).toBe("Mlieko polotučné");
    expect(generalMatch("múka", rec)?.name).toBe("Hladká múka");
  });
  it("rovnaký výrobok ani iné slovo sa nepýta", () => {
    expect(generalMatch("vajcia", rec)).toBeNull();
    expect(generalMatch("Mlieko polotučné", rec)).toBeNull();
    expect(generalMatch("chlieb", rec)).toBeNull();
    expect(generalMatch("šunka", [...rec, { name: "Morčacia šunka" }])).toBeNull();
  });
});
