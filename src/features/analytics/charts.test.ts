import { describe, expect, it, vi } from "vitest";
import { barsWindow } from "./charts";

vi.mock("@/lib/supabase", () => ({ supabase: {} }));

const make = (n: number, sel = -1) => Array.from({ length: n }, (_, i) => ({ i, on: i === sel }));

describe("barsWindow – ktoré mesiace ukáže nízky graf", () => {
  it("ukáže 7 období a vybrané je vždy medzi nimi", () => {
    for (const n of [3, 7, 12, 24]) {
      for (let sel = 0; sel < n; sel++) {
        const { list } = barsWindow(make(n, sel));
        expect(list).toHaveLength(Math.min(7, n));
        expect(list.some((x) => x.i === sel), `${sel}/${n}`).toBe(true);
      }
    }
  });
  it("posledné obdobia ostávajú vpravo, v Roku je všetkých 12 mesiacov", () => {
    expect(barsWindow(make(24, 23)).list.map((x) => x.i)).toEqual([17, 18, 19, 20, 21, 22, 23]);
    expect(barsWindow(make(12))).toMatchObject({ dense: true });
    expect(barsWindow(make(12)).list).toHaveLength(12);
  });
});
