/** Všeobecné názvy a druhy v okne s bublinami: každá možnosť musí byť v mape cien, aby mala cenu aj kategóriu. */
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase", () => ({ supabase: { rpc: vi.fn(), from: () => ({}) } }));
const { GENERAL, generalOf, optionsFor } = await import("./generalKinds");
const { buildCatalog } = await import("./itemCatalog");

const map = new Set(
  readFileSync("tools/ceny/druhy.txt", "utf8")
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("#"))
    .flatMap((l) => l.split(" | ")[0]!.split(",").map((x) => x.trim())),
);

describe("všeobecné názvy", () => {
  it("každá možnosť je druh z mapy cien a v ponuke je len raz", () => {
    const missing = GENERAL.flatMap((g) => g.kinds).filter((k) => !map.has(k));
    expect(missing).toEqual([]);
    for (const g of GENERAL) expect(new Set(g.kinds).size, g.names[0]).toBe(g.kinds.length);
    const names = GENERAL.flatMap((g) => g.names);
    expect(names.filter((n, i) => names.indexOf(n) !== i)).toEqual([]);
  });
  it("pýta sa len na celý všeobecný názov", () => {
    expect(generalOf("Korenie")?.kinds).toContain("Biele korenie");
    for (const n of ["smotana", "Mlieko", "pivo"]) expect(optionsFor(n, undefined).length, n).toBeGreaterThan(3);
    for (const n of ["Celé čierne korenie", "Korenie na kura", "Kyslá smotana", "Maslo", "Syr Gouda"]) expect(optionsFor(n, undefined), n).toEqual([]);
  });

  const now = Date.parse("2027-01-02");
  const buy = (d: string) => ({ d, s: "Lidl", k: "lidl", t: 1, p: 1, q: 1, u: "ks" });
  const prod = (name: string, kind: string, brand: string | null, category_id: string, ...days: string[]) => ({ id: name + brand, name, kind, brand, category_id, size_value: null, size_unit: null, buys: days.map(buy) });
  const names = (o: { name: string; bought: boolean }[], bought = true) => o.filter((x) => x.bought === bought).map((x) => x.name);

  it("čo domácnosť kupuje, ide prvé", () => {
    const c = buildCatalog([prod("Rasca mletá", "Rasca", null, "pantry", "2026-12-20", "2026-12-28")]);
    expect(optionsFor("korenie", c, [], now)[0]).toMatchObject({ name: "Mletá rasca", bought: true });
    expect(optionsFor("korenie", undefined)[0]).toMatchObject({ name: "Mleté čierne korenie", bought: false });
  });
  it("jeden nákup nie je zvyk: kurkuma nejde pred čierne korenie, kúpená v dvoch dňoch už áno", () => {
    const once = buildCatalog([prod("Kurkuma mletá", "Kurkuma", "Kotányi", "pantry", "2026-12-28")]);
    expect(optionsFor("korenie", once, [], now)[0]).toMatchObject({ name: "Mleté čierne korenie", bought: false });
    const twice = buildCatalog([prod("Kurkuma mletá", "Kurkuma", "Kotányi", "pantry", "2026-12-20", "2026-12-28")]);
    expect(names(optionsFor("korenie", twice, [], now))).toEqual(["Kurkuma"]);
  });
  it("celé a mleté sú dve rôzne veci, poradie slov nerozhoduje", () => {
    const c = buildCatalog([prod("Čierne korenie mleté", "Čierne korenie", null, "pantry", "2026-12-20", "2026-12-28"), prod("Čierne korenie celé", "Čierne korenie", null, "pantry", "2026-12-28")]);
    expect(names(optionsFor("korenie", c, [], now))).toEqual(["Mleté čierne korenie"]);
    expect(optionsFor("čierne korenie", undefined).map((x) => x.name)).toEqual(["Mleté čierne korenie", "Celé čierne korenie", "Mlynček na korenie"]);
    expect(optionsFor("rasca", undefined).map((x) => x.name)).toEqual(["Celá rasca", "Mletá rasca", "Drvená rasca"]);
  });
  it("každý výrobok e-shopu patrí len k svojmu tvaru", () => {
    const kinds = readFileSync("tools/ceny/druhy.txt", "utf8").split("\n").filter((l) => l.trim() && !l.startsWith("#")).map((l) => l.split(/ \|(?= |$)/).map((x) => x.trim()));
    const plain = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    const of = (product: string, ...ids: string[]) =>
      ids.filter((id) => {
        const [, , , inc, exc] = kinds.find((k) => k[0]!.split(",")[0] === id)!;
        return (!inc || new RegExp(inc).test(plain(product))) && !(exc && new RegExp(exc).test(plain(product)));
      });
    const rasca = ["Rasca", "Mletá rasca", "Drvená rasca"];
    expect(of("Thymos Rasca celá", "Rasca", "Drvená rasca")).toEqual(["Rasca"]);
    expect(of("Kotányi Rasca mletá", ...rasca)).toEqual(["Mletá rasca"]);
    expect(of("Fine Life Rasca drvená", "Rasca", "Drvená rasca")).toEqual(["Drvená rasca"]);
    expect(of("Kotányi Čierne celé korenie", "Čierne korenie", "Celé čierne korenie")).toEqual(["Celé čierne korenie"]);
    expect(of("Kotányi Nové korenie mleté", "Nové korenie", "Mleté nové korenie")).toEqual(["Mleté nové korenie"]);
    expect(of("Metro Chef Mak modrý", "Mak", "Celý mak")).toEqual(["Celý mak"]);
    expect(of("Metro Chef Kešu natural, nesolené", "Kešu", "Solené kešu")).toEqual(["Kešu"]);
    expect(of("Aro Kešu pražené solené", "Kešu", "Solené kešu")).toEqual(["Solené kešu"]);
  });
  it("pivo: kúpené značky podľa toho, ako často a ako nedávno sa kupujú", () => {
    const c = buildCatalog([
      prod("Svetlé pivo 12°", "Pivo", "Pilsner Urquell", "alcohol", "2026-02-01", "2026-02-08", "2026-02-15"),
      prod("Svetlé pivo 10°", "Pivo", "Radegast", "alcohol", "2026-12-20", "2026-12-28"),
      prod("Pivo", "Pivo", "Steiger", "alcohol", "2026-12-28"),
      prod("Nealkoholické pivo", "Nealkoholické pivo", "Birell", "alcohol", "2026-11-28"),
    ]);
    const o = optionsFor("Pivo", c, [], now);
    expect(names(o)).toEqual(["Radegast", "Steiger", "Birell", "Pilsner Urquell"]);
    expect(names(o, false)).toContain("Zlatý Bažant");
    expect(new Set(o.map((x) => x.name)).size).toBe(o.length);
  });
  it("učí sa aj zo zoznamov; telové mlieko nie je mlieko", () => {
    const listed = [{ name: "Kyslá smotana", days: 4, category_id: "dairy_eggs" }, { name: "Telové mlieko", days: 9, category_id: "cosmetics" }];
    expect(optionsFor("smotana", undefined, listed, now)[0]).toMatchObject({ name: "Kyslá smotana", bought: true });
    const spice = optionsFor("korenie", undefined, [{ name: "Čierne korenie celé", days: 3, category_id: "pantry" }], now).map((x) => x.name);
    expect([spice[0], spice.includes("Čierne korenie celé")]).toEqual(["Celé čierne korenie", false]);
    expect(optionsFor("mlieko", undefined, listed, now).map((x) => x.name)).not.toContain("Telové mlieko");
  });
  it("názov mimo zoznamu sa začne pýtať, až keď domácnosť kupuje aspoň dve značky či druhy", () => {
    const one = [prod("Maslo", "Maslo", "Rajo", "dairy_eggs", "2026-12-20"), prod("Mlieko", "Mlieko", "Rajo", "dairy_eggs", "2026-12-20")];
    expect(optionsFor("maslo", buildCatalog(one), [], now)).toEqual([]);
    const two = [...one, prod("Maslo 82 %", "Maslo", "Tami", "dairy_eggs", "2026-12-20", "2026-12-28")];
    expect(names(optionsFor("maslo", buildCatalog(two), [], now))).toEqual(["Tami", "Rajo maslo"]);
  });
});
