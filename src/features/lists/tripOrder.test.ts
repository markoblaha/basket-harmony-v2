import { describe, expect, it } from "vitest";
import { compareTrips, tripBucket } from "./tripOrder";

const now = new Date(2026, 11, 10, 12);
const l = (id: string, planned_for: string | null, created_at = "2026-12-01T10:00:00Z", planned_time: string | null = null) => ({ id, planned_for, planned_time, created_at });

describe("tripOrder", () => {
  it("skupiny podľa dňa", () => {
    expect(tripBucket("2026-12-10", now)).toBe("today");
    expect(tripBucket("2026-12-16", now)).toBe("week");
    expect(tripBucket("2026-12-17", now)).toBe("later");
    expect(tripBucket("2026-12-09", now)).toBe("past");
    expect(tripBucket(null, now)).toBe("later");
  });
  it("dnes · týždeň · zmeškané (najnovšie hore) · neskôr; rovnaký deň → najnovší zoznam prvý", () => {
    const lists = [
      l("bezDna", null),
      l("staryZmeskany", "2026-12-05"),
      l("lidlStarsi", "2026-12-09", "2026-12-08T19:52:00Z"),
      l("lidlNovsi", "2026-12-09", "2026-12-08T20:04:00Z"),
      l("zajtra", "2026-12-11"),
      l("dnes", "2026-12-10"),
    ];
    expect([...lists].sort((a, b) => compareTrips(a, b, now)).map((x) => x.id)).toEqual(["dnes", "zajtra", "lidlNovsi", "lidlStarsi", "staryZmeskany", "bezDna"]);
  });
});
