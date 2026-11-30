import { describe, expect, it } from "vitest";
import { needOnly } from "./recipeNote";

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
