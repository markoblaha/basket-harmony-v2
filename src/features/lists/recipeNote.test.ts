import { describe, expect, it } from "vitest";
import { needOnly, shopNote } from "./recipeNote";

describe("needOnly – poznámka suroviny z receptu", () => {
  it("vynechá veľkosť balenia, keď je uvedené potrebné množstvo", () => {
    expect(needOnly("250 g · potrebné 65 g")).toBe("potrebné 65 g");
    expect(needOnly("2 × 250 g · potrebné 400 g")).toBe("potrebné 400 g");
    expect(needOnly("250 ml · potrebné 125 ml")).toBe("potrebné 125 ml");
  });
  it("balenie presne podľa receptu = potrebné množstvo", () => {
    expect(needOnly("250 g")).toBe("potrebné 250 g");
  });
  it("vynechá pokazené „potrebné 0 undefined“ zo starších položiek", () => {
    expect(needOnly("potrebné 0 undefined")).toBe("");
    expect(needOnly("1 l · potrebné 0 undefined")).toBe("");
  });
  it("iný text nechá tak", () => {
    expect(needOnly("potrebné 2 lyžice")).toBe("potrebné 2 lyžice");
    expect(needOnly("bez laktózy")).toBe("bez laktózy");
    expect(needOnly("")).toBe("");
  });
});

describe("shopNote", () => {
  it("v obchode len potreba receptu, bez názvu receptu a balenia", () => {
    expect(shopNote("670 g · potrebné 2 ks · na Znojemský guláš s parenou knedľou")).toEqual({ need: "2 ks", extra: "" });
    expect(shopNote("10 g · potrebné 1 lyžička · na Znojemský guláš")).toEqual({ need: "1 lyžička", extra: "" });
  });
  it("vlastná poznámka ostane", () => {
    expect(shopNote("bez laktózy")).toEqual({ need: "", extra: "bez laktózy" });
    expect(shopNote(null)).toEqual({ need: "", extra: "" });
  });
});
