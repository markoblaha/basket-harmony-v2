import { describe, expect, it } from "vitest";
import { nextStack, restoreChain, sectionOf, stackOf, tabState } from "./navStack";

const at = (pathname: string, bh?: object) => ({ pathname, state: bh ? { bh } : null, key: "k" });

describe("rad obrazoviek záložky", () => {
  it("zoznam otvorený z Domova patrí Domovu, Späť vedie na Domov", () => {
    expect(nextStack("push", "/lists/abc", undefined, at("/"))).toMatchObject({ tab: "home", depth: 1, parent: "/" });
  });
  it("zoznam otvorený z Nákupov patrí Nákupom", () => {
    expect(nextStack("push", "/lists/abc", undefined, at("/lists"))).toMatchObject({ tab: "lists", depth: 1, parent: "/lists" });
  });
  it("„Všetky“ z Domova otvorí Nákupy ako ďalšiu vrstvu Domova", () => {
    expect(nextStack("push", "/lists", undefined, at("/"))).toMatchObject({ tab: "home", depth: 1 });
  });
  it("Domov vždy začína nový rad", () => {
    expect(nextStack("push", "/", undefined, at("/recipes/r/x", { tab: "recipes", depth: 1 }))).toEqual({ tab: "home", depth: 0 });
  });
  it("odkaz na začiatok vlastnej záložky = začiatok, nie ďalšia vrstva", () => {
    expect(nextStack("push", "/analytics", undefined, at("/analytics/category/1", { tab: "money", depth: 1 }))).toEqual({ tab: "money", depth: 0 });
  });
  it("prechod so značkou záložky začína jej rad (uloženie hlasom → Nákupy)", () => {
    expect(nextStack("push", "/lists", tabState({ highlight: "x" }), at("/recipes/cart", { tab: "recipes", depth: 3 }))).toEqual({ tab: "lists", depth: 0 });
  });
  it("výmena obrazovky (replace) ostáva na tom istom mieste radu", () => {
    const bh = { tab: "home" as const, depth: 2, parent: "/lists" };
    expect(nextStack("replace", "/history/1", undefined, at("/scan", bh))).toEqual(bh);
  });
  it("bez stavu (odkaz zvonku) podľa adresy, na začiatku radu", () => {
    expect(stackOf(null, "/recipes/r/x")).toEqual({ tab: "recipes", depth: 0 });
    expect(sectionOf("/history/1")).toBe("lists");
    expect(sectionOf("/receipts")).toBe("money");
    expect(sectionOf("/more")).toBe("home");
  });
});

describe("návrat na záložku lištou", () => {
  const paths = (l: { pathname: string }[]) => l.map((x) => x.pathname);
  const loc = (...p: string[]) => p.map((pathname) => ({ pathname }));
  it("nastavenia otvorené z Receptov sa pod Receptami nevracajú", () => {
    expect(paths(restoreChain("recipes", loc("/recipes", "/more"), []))).toEqual(["/recipes"]);
    expect(paths(restoreChain("recipes", loc("/recipes", "/recipes/c/cat/x", "/more", "/more/household"), []))).toEqual(["/recipes", "/recipes/c/cat/x"]);
    expect(paths(restoreChain("home", loc("/", "/more/"), []))).toEqual(["/"]);
  });
  it("obrazovka inej časti appky sa nevracia (bloček z Domova, výdavky z Nákupov)", () => {
    expect(paths(restoreChain("home", loc("/", "/receipts/1"), []))).toEqual(["/"]);
    expect(paths(restoreChain("lists", loc("/lists", "/history", "/analytics/category/1"), []))).toEqual(["/lists", "/history"]);
  });
  it("vlastné obrazovky záložky sa vracajú (Výdavky → Kategória)", () => {
    expect(paths(restoreChain("money", loc("/analytics", "/analytics/category/1"), []))).toEqual(["/analytics", "/analytics/category/1"]);
  });
  it("obrazovka bez lišty sa nevracia", () => {
    expect(paths(restoreChain("recipes", loc("/recipes", "/recipes/r/x"), [/^\/recipes\/r\/[^/]+\/?$/]))).toEqual(["/recipes"]);
  });
});
