import { describe, expect, it } from "vitest";
import { ICONS } from "@/mockup/icons";
import { EXTRA_ICONS } from "@/mockup/icons-extra";
import { LEVELS, aimByAngle, cardWidth, distTo, fanRadius, levelGeo, nearest, subLevel, voiceGeo } from "./menu";

const WIDTHS = [320, 360, 375, 390, 430];

describe("vejár tlačidla Pridať", () => {
  it("bubliny sú na každom displeji celé na obrazovke a neprekrývajú sa", () => {
    for (const w of WIDTHS)
      for (const lv of ["main", "receipt", "recipe"] as const) {
        const { spots } = levelGeo(lv, w);
        for (const s of spots) expect(Math.abs(s.x) + 34, `${lv} ${s.id} ${w}`).toBeLessThanOrEqual(w / 2);
        spots.forEach((a, i) => spots.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.y - b.y), `${lv} ${w}`).toBeGreaterThan(72)));
      }
  });

  it("každá ikona v appke naozaj je", () => {
    for (const lv of Object.values(LEVELS)) for (const b of lv.items) expect(ICONS[b.icon] ?? EXTRA_ICONS[b.icon], b.icon).toBeTruthy();
  });

  it("krátke potiahnutie smerom k bubline ju vyberie, k tlačidlu a nadol nič", () => {
    const { spots } = levelGeo("main", 390);
    for (const s of spots) {
      const d = Math.hypot(s.x, s.y);
      expect(aimByAngle(spots, (s.x / d) * 60, (s.y / d) * 60)).toBe(s.id);
    }
    expect(aimByAngle(spots, 0, -20)).toBeNull();
    expect(aimByAngle(spots, 10, 60)).toBeNull();
  });

  it("ťuk tesne vedľa bubliny ju ešte trafí, ďalej nie", () => {
    const { spots } = levelGeo("receipt", 390);
    expect(nearest(spots, 0, -228, 34)).toBe("scan");
    expect(nearest(spots, 0, -228 - 33 - 30, 34)).toBe("scan");
    expect(nearest(spots, 0, -228 - 33 - 40, 34)).toBeNull();
    expect(distTo(spots[1]!, 10, -222)).toBe(0);
  });

  it("diktovanie: najbližší zoznam je najnižšie, najviac tri a nad nimi Nový (a Ďalšie)", () => {
    const two = voiceGeo(["a", "b"], 390).spots;
    expect(two.map((s) => s.id)).toEqual(["to:a", "to:b", "to:new"]);
    expect(two[0]!.y).toBeGreaterThan(two[1]!.y);
    const many = voiceGeo(["a", "b", "c", "d", "e"], 320).spots;
    expect(many.map((s) => s.id)).toEqual(["to:a", "to:b", "to:c", "to:new", "to:more"]);
    const [n, m] = many.slice(3);
    expect(m!.x - m!.w - (n!.x + n!.w)).toBeCloseTo(8);
    expect(cardWidth(320)).toBe(292);
  });

  it("bez otvoreného zoznamu sa diktovanie nepýta kam", () => {
    expect(subLevel("voice", 0)).toBeNull();
    expect(subLevel("voice", 2)).toBe("voice");
    expect(subLevel("receipt", 0)).toBe("receipt");
    expect(subLevel("scan", 3)).toBeNull();
  });

  it("na bežnom iPhone sa vejár nezmenšuje", () => {
    expect(fanRadius(390)).toBe(138);
    expect(fanRadius(320)).toBe(110);
  });

  it("krajné bubliny každej úrovne stoja na koncoch oblúka, ktorý ich spája", () => {
    for (const lv of Object.values(LEVELS)) {
      const a = lv.items.map((b) => b.a);
      expect([a[0], a.at(-1)]).toEqual([-90, 90]);
      expect([...a].sort((x, y) => x - y)).toEqual(a);
    }
  });
});
