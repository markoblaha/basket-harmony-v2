import { describe, expect, it } from "vitest";
import { needOnly, recipeNeed } from "./recipeNote";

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

describe("recipeNeed", () => {
  it("len potreba, bez balenia a názvu receptu", () => {
    expect(recipeNeed("250 g · potrebné 65 g · na Tiramisu cheesecake")).toBe("potrebné 65 g");
    expect(recipeNeed("670 g · potrebné 2 ks · na Znojemský guláš s parenou knedľou")).toBe("potrebné 2 ks");
    expect(recipeNeed("10 g · potrebné 1 lyžička · na Znojemský guláš")).toBe("potrebné 1 lyžička");
  });
  it("viac receptov: súčet", () => {
    expect(recipeNeed("250 g · potrebné 65 g · na Tiramisu · potrebné 100 g · na Koláč")).toBe("potrebné 165 g");
    expect(recipeNeed("potrebné 2 ks · na A · potrebné 100 g · na B")).toBe("potrebné 2 ks + 100 g");
  });
  it("balenie presne podľa receptu = potreba; vlastná poznámka ostane", () => {
    expect(recipeNeed("250 g · na Tiramisu cheesecake")).toBe("potrebné 250 g");
    expect(recipeNeed("na Znojemský guláš")).toBe("");
    expect(recipeNeed("bez laktózy")).toBe("bez laktózy");
    expect(recipeNeed(null)).toBe("");
  });
});
