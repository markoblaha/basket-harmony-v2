import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SUB_PARENT, TAXONOMY } from "./catalog";
import { skRecipes as sk } from "@/i18n/sk/recipes";
import { enRecipes as en } from "@/i18n/en/recipes";

describe("kategórie receptov", () => {
  it("podkategória patrí práve jednej kategórii", () => {
    const all = TAXONOMY.flatMap((c) => c.subs);
    expect(new Set(all).size).toBe(all.length);
    for (const c of TAXONOMY) for (const s of c.subs) expect(SUB_PARENT[s]).toBe(c.id);
  });
  it("každá kategória a podkategória má názov po slovensky aj anglicky", () => {
    for (const c of TAXONOMY) {
      for (const k of [`rk.cat.${c.id}`, ...c.subs.map((s) => `rk.sub.${s}`)]) {
        expect((sk as Record<string, string>)[k], k).toBeTruthy();
        expect((en as Record<string, string>)[k], k).toBeTruthy();
      }
    }
  });
  it("zoznam v databáze (recipe_subcategory_ok) je rovnaký ako v appke", () => {
    // posledná migrácia, ktorá funkciu prepisuje (27. 11.: pribudla podkategória sendvice)
    const sql = readFileSync(new URL("../../../supabase/migrations/20261127000049_subcategory_sendvice.sql", import.meta.url), "utf8");
    const db = Object.fromEntries([...sql.matchAll(/when '(\w+)' then sub in \(([^)]*)\)/g)].map((m) => [m[1], [...m[2]!.matchAll(/'(\w+)'/g)].map((x) => x[1])]));
    expect(db).toEqual(Object.fromEntries(TAXONOMY.map((c) => [c.id, c.subs])));
  });
});
