import { describe, expect, it } from "vitest";
import { buyPlan, formatAmount, prepItems, pageTimeText, interpretQuery, matchesFilters, mergeIngredients, metric, recipeNutrition, renderStep, rowKey, scaleIngredients, scaleOrig, shopUnit, listEntries, recipeRemoval, shopKey, toListEntry, isForRecipe, itemNeeds, needsEntry, needsRow, recipeNeedText, restoreEntry } from "./logic";
import { recipeArt } from "@/mockup/kit";
import type { Ingredient, Recipe } from "./types";

/* Skúšobné recepty len pre tento test (logika nesmie závisieť od obsahu knihy, ktorá sa mení po šaržiach). */
const base = { minutes: 60, difficulty: 2 as const, portions: 4, hue: 0, icon: "", tags: [] as string[], source: "", steps: [] };
const ing = (food: string, qty: number, unit: string, note?: string): Ingredient => ({ food, qty, unit, ...(note ? { note } : {}) });
const SAMPLES: Recipe[] = [
  {
    ...base, id: "segedin", name: "Segedínsky guláš", category: "maso", meat: "bravcove",
    ingredients: [ing("pliecko", 800, "g"), ing("cibula", 2, "ks"), ing("cesnak", 2, "strucik"), ing("vyvar", 500, "ml"), ing("kapusta", 500, "g"), ing("smotana_sladka", 200, "ml"), ing("sol", 1, "lyzicka")],
  },
  {
    ...base, id: "paprikas", name: "Kurací paprikáš", category: "hydina", meat: "kuracie",
    ingredients: [ing("kuracie_stehna", 1000, "g"), ing("cibula", 1, "ks"), ing("paprika_mleta", 2, "lyzica"), ing("smotana", 200, "ml"), ing("muka", 3, "lyzica"), ing("maslo", 30, "g"), ing("sol", 1, "lyzicka", "do vody")],
  },
  { ...base, id: "gulas", name: "Hovädzí guláš", category: "maso", meat: "hovadzie", ingredients: [ing("hovadzie", 800, "g")] },
];
const find = (id: string) => SAMPLES.find((r) => r.id === id);
const segedin = find("segedin")!;

describe("recepty", () => {
  it("prepočíta porcie a zaokrúhli ako človek", () => {
    const two = scaleIngredients(segedin, 2);
    expect(two.find((x) => x.food === "pliecko")?.qty).toBe(400);
    expect(two.find((x) => x.food === "cibula")?.qty).toBe(1);
    expect(two.find((x) => x.food === "cesnak")?.qty).toBe(1);
  });

  it("doplní množstvá do krokov", () => {
    const text = renderStep("Cibuľu ({cibula}) opeč a podlej {vyvar} vývaru.", scaleIngredients(segedin, 4));
    expect(text).toBe("Cibuľu (2 ks) opeč a podlej 500 ml vývaru.");
  });

  it("skloňuje lyžice a strúčiky", () => {
    expect(formatAmount(1, "lyzica")).toBe("1 lyžica");
    expect(formatAmount(5, "lyzica")).toBe("5 lyžíc");
    expect(formatAmount(1.5, "lyzica")).toBe("1,5 lyžice");
    expect(formatAmount(0.25, "lyzicka")).toBe("¼ lyžičky");
    expect(formatAmount(2, "strucik")).toBe("2 strúčiky");
  });

  it("riadok bez množstva nechá prázdny (nie „0 undefined“)", () => {
    expect(formatAmount(0, undefined as unknown as string)).toBe("");
    expect(formatAmount(0, "g")).toBe("");
    expect(formatAmount(0, "podla_chuti")).toBe("podľa chuti");
    expect(formatAmount(2, undefined as unknown as string)).toBe("2");
  });

  it("spojí rovnaké suroviny z viacerých receptov", () => {
    const rows = mergeIngredients(
      [
        { recipeId: "segedin", portions: 4 },
        { recipeId: "paprikas", portions: 4 },
      ],
      find,
    );
    const cibula = rows.find((r) => r.food === "cibula")!;
    expect(cibula.qty).toBe(3);
    expect(cibula.sources).toHaveLength(2);
    expect(rows.find((r) => r.food === "sol")?.staple).toBe(true);
  });

  it("zápražka sa robí doma – do nákupu nejde ona ani múka namiesto nej (pokyn majiteľa 17. 12.)", () => {
    const base = find("segedin")!;
    const gulas = { ...base, id: "gulas_z", ingredients: [{ food: "zaprazka", qty: 0, unit: "podla_potreby", label: "tmavá zápražka" }, { food: "mast", qty: 3, unit: "lyzica", label: "masť" }] } as typeof base;
    const rows = mergeIngredients([{ recipeId: gulas.id, portions: gulas.portions }], (id) => (id === gulas.id ? gulas : find(id)));
    expect(rows.map((r) => r.food)).toEqual(["mast"]);
  });

  it("suroviny zápražky zo zdroja idú do nákupu ako jej skupina (masť sa spojí, múka je zásoba – „mám doma“)", () => {
    const base = find("segedin")!;
    const items = [{ food: "mast", qty: 250, unit: "g", label: "masť" }, { food: "muka", qty: 250, unit: "g", label: "hladká múka" }];
    const zap = { food: "zaprazka", qty: 0, unit: "podla_potreby", label: "tmavá zápražka", how: { title: "Zápražka", steps: ["x"], items } };
    const gulas = { ...base, id: "gulas_z", ingredients: [zap, { food: "mast", qty: 3, unit: "lyzica", label: "masť" }] } as typeof base;
    expect(prepItems(gulas.ingredients).map((x) => x.group)).toEqual(["Zápražka", "Zápražka"]);
    const rows = mergeIngredients([{ recipeId: gulas.id, portions: gulas.portions * 2 }], (id) => (id === gulas.id ? gulas : find(id)));
    expect(rows.some((r) => r.food === "zaprazka")).toBe(false);
    expect(rows.find((r) => r.food === "mast")!.sources).toHaveLength(2);
    expect(rows.find((r) => r.food === "muka")).toMatchObject({ qty: 250, unit: "g", staple: true });
  });

  it("surovina bez množstva nemá v poznámke „potrebné 0 undefined“ (audit 29. 11.)", () => {
    const row = { name: "Ocot", food: undefined, qty: 0, unit: undefined, cat: "pantry", sources: [] } as unknown as Parameters<typeof buyPlan>[0];
    expect(buyPlan(row).detail).toBe("");
  });

  it("navrhne balenie a váhu na nákup", () => {
    const rows = mergeIngredients([{ recipeId: "segedin", portions: 4 }], find);
    const meat = buyPlan(rows.find((r) => r.food === "pliecko")!);
    expect(meat).toMatchObject({ qty: 0.8, unit: "kg" });
    const cream = buyPlan(rows.find((r) => r.food === "smotana_sladka")!);
    expect(cream).toMatchObject({ qty: 1, unit: "ks" });
    const garlic = buyPlan(rows.find((r) => r.food === "cesnak")!);
    expect(garlic).toMatchObject({ qty: 1, unit: "ks" });
  });

  it("kusy cesnaku z knihy sú strúčiky – kúpi sa hlavička, nie 4 hlavičky (audit 29. 11.)", () => {
    const one = (orig: string): Recipe => ({ ...base, id: "x", name: "X", category: "maso", meat: "bez", ingredients: [{ ...ing("cesnak", 4, "ks"), orig }] });
    const cloves = buyPlan(mergeIngredients([{ recipeId: "x", portions: 4 }], () => one("4 strúčiky cesnaku"))[0]!);
    expect(cloves).toMatchObject({ qty: 1, unit: "ks" });
    expect(cloves.detail).toContain("4 strúčiky");
    const heads = buyPlan(mergeIngredients([{ recipeId: "x", portions: 4 }], () => one("4 hlávky cesnaku"))[0]!);
    expect(heads).toMatchObject({ qty: 4, unit: "ks" });
  });

  it("potrebné množstvo je pri každej surovine, aj keď sa rovná nákupu (pokyn majiteľa 29. 11.)", () => {
    const rows = mergeIngredients([{ recipeId: "segedin", portions: 4 }], find);
    const onion = buyPlan(rows.find((r) => r.food === "cibula")!);
    expect(onion.qty).toBe(2);
    expect(onion.detail).toContain("2 ks");
  });

  it("rozumie vete pri hľadaní", () => {
    const q = interpretQuery("niečo rýchle s kuracím");
    expect(q.filters).toMatchObject({ time: 30, meat: "kuracie" });
    expect(q.terms).toEqual([]);
    const beef = interpretQuery("niečo s hovädzím");
    expect(beef.filters).toMatchObject({ meat: "hovadzie" });
    expect(SAMPLES.filter((r) => matchesFilters(r, beef.filters)).map((r) => r.id)).toEqual(["gulas"]);
  });

  it("výživa na porciu je rozumná a soľ do vody sa nepočíta", () => {
    const nu = recipeNutrition(find("paprikas")!);
    expect(nu.perPortion.kcal).toBeGreaterThan(400);
    expect(nu.perPortion.kcal).toBeLessThan(1200);
    expect(nu.skipped).toContain("Soľ");
  });
});

describe("recipeArt – obrázok receptu", () => {
  it("skutočný recept nedostane ukážkovú fotku z mockupu podľa podobného názvu", () => {
    expect(recipeArt("hovadzi_gulas", "Hovězí guláš v tlakáči").pic).toBeNull();
    expect(recipeArt("gulas", "Hovädzí guláš").pic).toBeNull();
  });
});

describe("metric – len g, kg, ml a l", () => {
  it("dekagramy, decilitre a hrnčeky prepočíta, ostatné nechá", () => {
    expect(scaleOrig("20 dkg slanina", 1)).toBe("200 g slanina");
    expect(scaleOrig("20 dkg slanina", 6)).toBe("1,2 kg slanina");
    expect(scaleOrig("60 ml rajčatového protlaku (0,25 hrnku)", 1)).toBe("60 ml rajčatového protlaku");
    expect(scaleOrig("350 ml mléka (1,5 hrnku)", 2)).toBe("700 ml mléka");
    expect(scaleOrig("1 polievková lyžica cukru", 2)).toBe("2 polievkové lyžice cukru");
    expect(scaleOrig("2 čajové lyžičky škorice", 0.75)).toBe("1½ čajovej lyžičky škorice");
    expect(scaleOrig("0,5 lyžičky soli", 1)).toBe("½ lyžičky soli");
    expect(scaleOrig("3 lyžičky kypriaceho prášku do pečiva", 1)).toBe("3 lyžičky kypriaceho prášku do pečiva");
    expect(scaleOrig("1/2 polievkovej lyžice prášku do pečiva", 1)).toBe("½ polievkovej lyžice prášku do pečiva");
    expect(scaleOrig("1 lyžica cukru", 0.5)).toBe("1½ lyžičky cukru");
    expect(scaleOrig("2 lyžičky škorice", 3)).toBe("2 lyžice škorice");
    expect(scaleOrig("1 čajová lyžička sódy", 4)).toBe("4 čajové lyžičky sódy");
    expect(scaleOrig("1/4 lyžičky muškátového orieška", 0.5)).toBe("štipka muškátového orieška");
    expect(scaleOrig("1/3 lyžičky vanilky", 1)).toBe("⅓ lyžičky vanilky");
    expect(scaleOrig("1 štipka soli", 0.5)).toBe("1 štipka soli");
    expect(scaleOrig("3 vajcia", 0.5)).toBe("2 vajcia");
    expect(scaleOrig("4 žĺtky", 2)).toBe("8 žĺtkov");
    expect(scaleOrig("1 štipka soli", 3)).toBe("3 štipky soli");
    expect(scaleOrig("2 veľké vajcia", 0.5)).toBe("1 veľké vajce");
    expect(scaleOrig("3 polievkové lyžice oleja", 2)).toBe("6 polievkových lyžíc oleja");
    expect(scaleOrig("1–2 čajové lyžičky papriky", 2)).toBe("2–4 čajové lyžičky papriky");
    expect(scaleOrig("2 polievkové lyžice medu", 1)).toBe("2 polievkové lyžice medu");
    expect(scaleOrig("1 lyžica cukru", 3)).toBe("3 lyžice cukru");
    expect(scaleOrig("0.5 lžička kmín", 1)).toBe("0,5 lžička kmín");
    expect(scaleOrig("1/2 lžičky mletého zázvoru", 1)).toBe("1/2 lžičky mletého zázvoru");
    expect(metric("s necelými 3,5 dl studené vody")).toBe("s necelými 350 ml studené vody");
    expect(metric("1 hrnek mouky, 10-15 dkg cukru")).toBe("250 ml mouky, 100-150 g cukru");
    expect(metric("2 dlouhé prameny, 4x4 cm, 2 litre vody")).toBe("2 dlouhé prameny, 4x4 cm, 2 litre vody");
    expect(renderStep("Přilijte 2 dl mléka.", [])).toBe("Přilijte 200 ml mléka.");
  });
});

describe("rowKey – surovina mimo databázy potravín", () => {
  it("recept nájde riadok nákupu aj pre surovinu, ktorá nie je v databáze potravín", () => {
    const ing: Ingredient = { food: "x_mangove_pyre", label: "mangového pyré", qty: 60, unit: "g" };
    const r = { id: "t", name: "T", portions: 1, ingredients: [ing], steps: [] } as unknown as Recipe;
    const rows = mergeIngredients([{ recipeId: "t", portions: 1 }], () => r);
    expect(rows.map((x) => x.key)).toContain(rowKey(ing));
    expect(rowKey({ food: "cibula" })).toBe("cibula");
  });
});

describe("scaleOrig – pôvodný riadok suroviny zo zdroja", () => {
  it("pri pôvodných porciách ostane riadok presne", () => {
    expect(scaleOrig("0,5 kg celer", 1)).toBe("0,5 kg celer");
    expect(scaleOrig("mletý  pepř", 2)).toBe("mletý  pepř");
  });
  it("prepočíta číslo na začiatku, rozpätie aj zlomok a zvyšok nechá", () => {
    expect(scaleOrig("0.5 kg mrkev", 2)).toBe("1 kg mrkev");
    expect(scaleOrig("1-2 lžičky mleté červené papriky", 2)).toBe("2-4 lžičky mleté červené papriky");
    expect(scaleOrig("1/2 lžičky mletého zázvoru", 2)).toBe("1 lžičky mletého zázvoru");
    expect(scaleOrig("175 g vlašských orechov Alesto", 0.5)).toBe("87,5 g vlašských orechov Alesto");
  });
});

describe("pageTimeText", () => {
  it("zjednotí zápis času zo stránky", () => {
    expect(pageTimeText("160 min")).toBe("2 h 40 min");
    expect(pageTimeText("2 h 0 min")).toBe("2 h");
    expect(pageTimeText("1 h 30 min")).toBe("1 h 30 min");
    expect(pageTimeText("45 min")).toBe("45 min");
    expect(pageTimeText("< 90 min")).toBe("< 90 min");
    expect(pageTimeText(undefined)).toBeUndefined();
  });
});

describe("scaleOrig – lyžice s desatinným číslom pri pôvodných porciách", () => {
  it("jednotka ostane, polovica sa zapíše znakom", () => {
    expect(scaleOrig("0,5 polievkovej lyžice práškového cukru", 1)).toBe("½ polievkovej lyžice práškového cukru");
    expect(scaleOrig("4,5 čajovej lyžičky sušeného droždia", 1)).toBe("4½ čajovej lyžičky sušeného droždia");
  });
});

describe("časy úkonov v kroku (každý zvlášť)", () => {
  it("dva úkony s vlastným časom", async () => {
    const { stepTimers } = await import("./logic");
    expect(stepTimers("Vymiesite cesto a nechajte asi hodinu kysnúť. Potom vytvarujte šišky a opäť nechajte asi 20 minút dokysnúť.")).toEqual([
      { min: 60, label: "kysnúť" },
      { min: 20, label: "dokysnúť" },
    ]);
  });
  it("zlomky, rozpätie, slovom, podmienka", async () => {
    const { stepTimers } = await import("./logic");
    expect(stepTimers("Pri 160 °C pečte 1 a 1/2 hodiny domäkka.")).toEqual([{ min: 90, label: "pečte" }]);
    expect(stepTimers("Varte 15–20 minút.")).toEqual([{ min: 15, label: "varte" }]);
    expect(stepTimers("Pečte jednu hodinu a desať minút.")).toEqual([{ min: 70, label: "pečte" }]);
    expect(stepTimers("Opekajte ešte tri až štyri minúty.")).toEqual([{ min: 3, label: "opekajte" }]);
    expect(stepTimers("Ak šľaháte ručne, trvá to asi 40 minút.")).toEqual([]);
    expect(stepTimers("Miesime 20 minút, v kuchynskom robote 10 minút.").map((x) => x.label)).toEqual(["miesime", ""]);
    expect(stepTimers("Premiešajte.", 12)).toEqual([{ min: 12, label: "" }]);
  });
  it("zverina vo vyhľadávaní", async () => {
    const { interpretQuery } = await import("./logic");
    expect(interpretQuery("guláš zo zveriny").filters.meat).toBe("zverina");
  });
});

describe("shopUnit – kusy, ktoré nie sú kusom na kúpu", () => {
  // Kniha ukladá „8 – 10 guľôčok zmrzliny“ ako 8 ks – nákup z toho robil 8 balení zmrzliny.
  const line = (food: string, qty: number, orig: string) => ({ food, qty, unit: "ks", orig });
  const buy = (food: string, qty: number, orig: string) => {
    const i = line(food, qty, orig);
    return buyPlan({ key: food, food, name: food, cat: "x", qty, unit: shopUnit(i), sources: [], staple: false });
  };
  it("podľa slova za číslom zvolí jednotku", () => {
    expect(shopUnit(line("tymian", 4, "4 vetvičky čerstvého tymianu"))).toBe("vetvicka");
    expect(shopUnit(line("bazalka", 20, "asi 20 lístkov čerstvej bazalky"))).toBe("list");
    expect(shopUnit(line("zmrzlina", 8, "8 – 10 guľôčok vanilkovej zmrzliny"))).toBe("gulocka");
    expect(shopUnit(line("zeler_stopkovy", 3, "3 stonky stonkového zeleru"))).toBe("stonka");
    expect(shopUnit(line("zazvor", 5, "5 cm kúsok zázvoru"))).toBe("cm");
    expect(shopUnit(line("paradajky", 20, "20 kusov cherry paradajok"))).toBe("cherry");
    expect(shopUnit(line("cesnak", 3, "3 strúčiky cesnaku"))).toBe("strucik");
    expect(shopUnit(line("cesnak", 1, "1 hlávka cesnaku"))).toBe("ks");
    // list je samotná potravina; kus je kus; „na plátky“ / „1 cm hrubé“ až za názvom sa nepočíta
    expect(shopUnit(line("bobkovy_list", 2, "2 bobkové listy"))).toBe("ks");
    expect(shopUnit(line("kari_listy", 6, "6 listov kari korenia"))).toBe("ks");
    expect(shopUnit(line("cibula", 2, "2 cibule nakrájané na plátky"))).toBe("ks");
    expect(shopUnit(line("por", 4, "4 ks stredne veľkého póru, plátky cca 1 cm hrubé"))).toBe("ks");
    expect(shopUnit({ food: "muka", unit: "g", orig: "200 g múky" })).toBe("g");
  });
  it("nákup: 1 zväzok/balenie, cherry na váhu, v poznámke koľko chce recept", () => {
    expect(buy("tymian", 4, "4 vetvičky tymianu")).toMatchObject({ qty: 1, unit: "ks", detail: "potrebné 4 vetvičky" });
    expect(buy("zmrzlina", 8, "8 – 10 guľôčok vanilkovej zmrzliny")).toMatchObject({ qty: 1, unit: "ks", detail: "potrebné 8 guľôčok" });
    expect(buy("salvia", 20, "20 lístkov čerstvej šalvie")).toMatchObject({ qty: 1, unit: "ks", detail: "potrebné 20 listov" });
    expect(buy("kapusta_biela", 8, "8 listov z bielej kapusty")).toMatchObject({ qty: 1, unit: "ks" });
    expect(buy("por", 10, "10 cm póru")).toMatchObject({ qty: 1, unit: "ks", detail: "potrebné 10 cm" });
    expect(buy("paradajky", 16, "16 cherry paradajok")).toMatchObject({ qty: 0.25, unit: "kg", detail: "potrebné 16 ks" });
    expect(buy("paradajky", 2, "2 paradajky")).toMatchObject({ qty: 2, unit: "ks" });
  });
});

describe("listEntries – recept do zoznamu, v ktorom už sú iné recepty", () => {
  const segRows = mergeIngredients([{ recipeId: "segedin", portions: 4 }], find);
  const papRows = mergeIngredients([{ recipeId: "paprikas", portions: 4 }], find);
  const both = mergeIngredients([{ recipeId: "segedin", portions: 4 }, { recipeId: "paprikas", portions: 4 }], find);
  const entry = (rows: typeof segRows, food: string) => toListEntry(rows.find((r) => r.food === food)!);
  // zoznam po pridaní Segedína: jeho cibuľa
  const seg = entry(segRows, "cibula");
  const items = [{ id: "i1", name: seg.name, status: "OPEN", note: seg.note, quantity: seg.quantity, unit: seg.unit }];
  const listPlans = [{ recipeId: "segedin", name: "Segedínsky guláš", portions: 4 }];

  it("rovnaká surovina sa zlúči: riadok sa prepíše na množstvo pre oba recepty", () => {
    const out = listEntries(papRows, [{ recipeId: "paprikas", portions: 4 }], listPlans, items, find);
    const cib = out.find((e) => e.name === seg.name)!;
    const sum = entry(both, "cibula");
    expect(cib.merge_id).toBe("i1");
    expect(cib).toMatchObject({ merge_quantity: sum.quantity, merge_unit: sum.unit, merge_note: sum.note });
    expect(sum.note).toContain("Segedínsky guláš, Kurací paprikáš");
    // ostatné suroviny paprikáša sú nové riadky
    expect(out.filter((e) => !e.merge_id).length).toBe(out.length - 1);
  });
  it("kúpený riadok, iný názov alebo položka bez receptu sa nezlučuje", () => {
    const adds = [{ recipeId: "paprikas", portions: 4 }];
    expect(listEntries(papRows, adds, listPlans, [{ ...items[0]!, status: "PURCHASED" }], find).some((e) => e.merge_id)).toBe(false);
    expect(listEntries(papRows, adds, listPlans, [{ ...items[0]!, note: "od babky" }], find).some((e) => e.merge_id)).toBe(false);
  });
  it("ten istý recept znova: riadok už je taký istý (same), iné porcie ho prepočítajú", () => {
    const again = listEntries(segRows, [{ recipeId: "segedin", portions: 4 }], listPlans, items, find).find((e) => e.name === seg.name)!;
    expect(again.same).toBe(true);
    const six = mergeIngredients([{ recipeId: "segedin", portions: 8 }], find);
    const more = listEntries(six, [{ recipeId: "segedin", portions: 8 }], listPlans, items, find).find((e) => e.name === seg.name)!;
    expect(more.same).toBeUndefined();
    expect(more.merge_quantity).toBe(entry(six, "cibula").quantity);
  });
  it("odobratie receptu: spoločný riadok sa prepočíta pre zvyšné recepty, Vrátiť dá späť pôvodný", () => {
    const sum = entry(both, "cibula");
    const merged = [{ id: "i1", name: sum.name, status: "OPEN", note: sum.note, quantity: sum.quantity, unit: sum.unit }];
    const plans2 = [...listPlans, { recipeId: "paprikas", name: "Kurací paprikáš", portions: 4 }];
    const { updates, undo } = recipeRemoval(merged, { key: "paprikas", name: "Kurací paprikáš" }, plans2, find);
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ name: "", merge_id: "i1", merge_quantity: seg.quantity, merge_note: seg.note });
    expect(undo[0]).toMatchObject({ merge_id: "i1", merge_quantity: sum.quantity, merge_note: sum.note });
    // staršia položka (bez kľúčov): prepočet ju prepojí so zvyšným receptom, Vrátiť vráti pôvodný stav
    expect(updates[0]).toMatchObject({ merge_keys: ["segedin"], merge_expect: null });
    expect(undo[0]).toMatchObject({ merge_keys: null, merge_expect: ["segedin"] });
  });
  it("odobratie receptu podľa uložených kľúčov – poznámka nerozhoduje", () => {
    const sum = entry(both, "cibula");
    const merged = [{ id: "i1", name: sum.name, status: "OPEN", note: "moja poznámka", quantity: sum.quantity, unit: sum.unit, recipe_keys: ["paprikas", "segedin"] }];
    const plans2 = [...listPlans, { recipeId: "paprikas", name: "Kurací paprikáš", portions: 4 }];
    const { updates, undo } = recipeRemoval(merged, { key: "paprikas", name: "Kurací paprikáš" }, plans2, find);
    expect(updates[0]).toMatchObject({ merge_id: "i1", merge_quantity: seg.quantity, merge_keys: ["segedin"], merge_expect: ["paprikas", "segedin"] });
    expect(undo[0]).toMatchObject({ merge_keys: ["paprikas", "segedin"], merge_expect: ["segedin"] });
  });
  it("nová položka nesie kľúče receptov, zlúčenie pošle nové aj videné kľúče", () => {
    expect(seg.recipes).toEqual(["segedin"]);
    expect(entry(both, "cibula").recipes).toEqual(["paprikas", "segedin"]);
    const keyed = [{ ...items[0]!, note: "bez poznámky receptu", recipe_keys: ["segedin"] }];
    const cib = listEntries(papRows, [{ recipeId: "paprikas", portions: 4 }], listPlans, keyed, find).find((e) => e.name === seg.name)!;
    expect(cib).toMatchObject({ merge_id: "i1", merge_keys: ["paprikas", "segedin"], merge_expect: ["segedin"] });
  });
});

describe("potreby receptov v položke (needs) – zoznam po receptoch, nákup spolu", () => {
  const segRows = mergeIngredients([{ recipeId: "segedin", portions: 4 }], find);
  const papRows = mergeIngredients([{ recipeId: "paprikas", portions: 4 }], find);
  const both = mergeIngredients([{ recipeId: "segedin", portions: 4 }, { recipeId: "paprikas", portions: 4 }], find);
  const of = (rows: typeof segRows, food: string) => rows.find((r) => r.food === food)!;
  // zoznam po pridaní Segedína (nová položka s potrebami)
  const seg = toListEntry(of(segRows, "cibula"));
  const item = { id: "i1", name: seg.name, status: "OPEN", note: seg.note, quantity: seg.quantity, unit: seg.unit, recipe_keys: seg.recipes, needs: seg.needs, category_id: seg.category_id };
  const listPlans = [{ recipeId: "segedin", name: "Segedínsky guláš", portions: 4 }];
  const plans2 = [...listPlans, { recipeId: "paprikas", name: "Kurací paprikáš", portions: 4 }];

  it("nová položka si pamätá každý riadok receptu: recept, výrobok, potravinu, množstvo", () => {
    expect(seg.needs).toEqual([{ r: "segedin", n: "Segedínsky guláš", k: "cibula", f: "cibula", q: 2, u: "ks" }]);
    expect(itemNeeds(item)).toEqual(seg.needs);
    expect(itemNeeds({ needs: null })).toBeNull();
    expect(itemNeeds({ needs: [{ r: "" }, "x"] })).toBeNull();
  });
  it("ďalší recept s rovnakým výrobkom: jeden riadok, potreby oboch, súčet ako z knihy", () => {
    const cib = listEntries(papRows, [{ recipeId: "paprikas", portions: 4 }], listPlans, [item], find).find((e) => e.name === seg.name)!;
    const sum = toListEntry(of(both, "cibula"));
    expect(cib).toMatchObject({ merge_id: "i1", merge_quantity: sum.quantity, merge_unit: sum.unit, merge_note: sum.note, merge_keys: ["paprikas", "segedin"], merge_expect: ["segedin"] });
    expect(cib.merge_needs?.map((x) => x.r)).toEqual(["segedin", "paprikas"]);
  });
  it("ten istý recept znova nahradí svoje potreby (iné porcie), nezdvojí ich", () => {
    expect(listEntries(segRows, [{ recipeId: "segedin", portions: 4 }], listPlans, [item], find).find((x) => x.name === seg.name)!.same).toBe(true);
    const eight = mergeIngredients([{ recipeId: "segedin", portions: 8 }], find);
    const e = listEntries(eight, [{ recipeId: "segedin", portions: 8 }], listPlans, [item], find).find((x) => x.name === seg.name)!;
    expect(e.merge_needs).toEqual([{ r: "segedin", n: "Segedínsky guláš", k: "cibula", f: "cibula", q: 4, u: "ks" }]);
    expect(e.merge_quantity).toBe(4);
  });
  it("koľko chce ktorý recept – po receptoch, aj rôzne jednotky jednej suroviny", () => {
    const needs = [
      { r: "pizza", n: "Pizza", k: "maslo", f: "maslo", q: 1, u: "lyzica" },
      { r: "pal", n: "Palacinky", k: "maslo", f: "maslo", q: 150, u: "g" },
      { r: "pal", n: "Palacinky", k: "maslo", f: "maslo", q: 20, u: "g" },
    ];
    expect(recipeNeedText("Maslo", "dairy", needs, "pizza")).toBe("potrebné 1 lyžica");
    expect(recipeNeedText("Maslo", "dairy", needs, "pal")).toBe("potrebné 170 g");
    expect(recipeNeedText("Maslo", "dairy", needs, "iny")).toBe("");
    // na nákup spolu: 1 lyžica (~15 g) + 170 g → 1 balenie, v poznámke časti tak, ako ich píšu recepty
    const e = needsEntry("Maslo", "dairy", needs);
    expect(e).toMatchObject({ quantity: 1, unit: "ks", recipes: ["pal", "pizza"] });
    expect(e.note).toBe("potrebné 1 lyžica + 170 g · na Pizza, Palacinky");
    expect(needsRow("Maslo", "dairy", needs).parts).toEqual([{ qty: 1, unit: "lyzica" }, { qty: 170, unit: "g" }]);
  });
  it("odobratie receptu: spoločný riadok len pre zvyšné, vlastný sa zmaže, kúpený ostane", () => {
    const sum = toListEntry(of(both, "cibula"));
    const shared = { id: "i1", name: sum.name, status: "OPEN", note: sum.note, quantity: sum.quantity, unit: sum.unit, recipe_keys: sum.recipes, needs: sum.needs, category_id: sum.category_id };
    const smot = toListEntry(of(papRows, "smotana"));
    const own = { id: "i2", name: smot.name, status: "OPEN", note: smot.note, quantity: smot.quantity, unit: smot.unit, recipe_keys: smot.recipes, needs: smot.needs, category_id: smot.category_id };
    const bought = { ...own, id: "i3", status: "PURCHASED" };
    const manual = { id: "i4", name: "Cibuľa", status: "OPEN", note: null, quantity: 1, unit: "ks" };
    const r = recipeRemoval([shared, own, bought, manual], { key: "paprikas", name: "Kurací paprikáš" }, plans2, find);
    expect(r.del).toEqual(["i2"]);
    expect(r.updates).toHaveLength(1);
    expect(r.updates[0]).toMatchObject({ merge_id: "i1", merge_quantity: seg.quantity, merge_note: seg.note, merge_keys: ["segedin"], merge_needs: seg.needs, merge_expect: ["paprikas", "segedin"] });
    expect(r.undo[0]).toMatchObject({ merge_id: "i1", merge_quantity: sum.quantity, merge_note: sum.note, merge_keys: ["paprikas", "segedin"], merge_needs: sum.needs, merge_expect: ["segedin"] });
    expect(r.kept).toEqual([{ id: "i1", name: sum.name, others: ["Segedínsky guláš"] }]);
    // len jedna surovina (odobratie z receptu v zozname)
    expect(recipeRemoval([shared, own], { key: "paprikas", name: "Kurací paprikáš" }, plans2, find, new Set(["i2"])).updates).toHaveLength(0);
  });
  it("zmazaná položka sa pri Vrátiť pridá späť aj s potrebami", () => {
    expect(restoreEntry({ name: "Smotana", quantity: 1, unit: "ks", note: "potrebné 200 ml · na Kurací paprikáš", category_id: "dairy", recipe_keys: ["paprikas"], needs: [{ r: "paprikas", n: "Kurací paprikáš", k: "smotana", f: "smotana", q: 200, u: "ml" }] }))
      .toMatchObject({ name: "Smotana", quantity: 1, unit: "ks", recipes: ["paprikas"], needs: [{ r: "paprikas", q: 200, u: "ml" }] });
  });
});

describe("shopVariant – iný výrobok na nákup ako potravina z databázy", () => {
  const rowsOf = (...ings: { food: string; qty: number; unit: string; orig: string }[]) =>
    mergeIngredients([{ recipeId: "v", portions: 4 }], () => ({ id: "v", name: "V", portions: 4, ingredients: ings.map((i) => ({ ...i, note: "" })), steps: [] }) as never);
  it("cherry paradajky sú samostatný riadok s vlastným názvom, množstvo v gramoch ostáva", () => {
    const rows = rowsOf({ food: "paradajky", qty: 16, unit: "ks", orig: "16 cherry paradajok" }, { food: "paradajky", qty: 2, unit: "ks", orig: "2 paradajky" });
    expect(rows.map((r) => r.name).sort()).toEqual(["Cherry paradajky", "Paradajky"]);
    expect(buyPlan(rows.find((r) => r.name === "Cherry paradajky")!)).toMatchObject({ name: "Cherry paradajky", qty: 0.25, unit: "kg" });
  });
  it("vetvičky tymianu sú čerstvý tymian v zelenine, lyžička sušeného ostáva sušený", () => {
    const fresh = rowsOf({ food: "tymian", qty: 4, unit: "ks", orig: "4 vetvičky tymianu" })[0]!;
    expect(fresh).toMatchObject({ name: "Tymian čerstvý", cat: "produce", staple: false });
    expect(buyPlan(fresh)).toMatchObject({ qty: 1, unit: "ks", detail: "potrebné 4 vetvičky" });
    expect(rowsOf({ food: "tymian", qty: 1, unit: "lyzicka", orig: "1 lyžička sušeného tymianu" })[0]!.name).toBe("Tymian sušený");
  });
  it("celé, mleté, drvené, čerstvé a sušené sú rôzne výrobky", () => {
    const name = (food: string, orig: string, unit = "lyzicka") => rowsOf({ food, qty: 1, unit, orig })[0]!.name;
    expect(name("rasca", "1 lyžička mletej rasce")).toBe("Mletá rasca");
    expect(name("rasca", "1 lyžička celej rasce")).toBe("Rasca");
    expect(name("skorica", "2 tyčinky škorice", "ks")).toBe("Celá škorica");
    expect(name("koriander", "1 lyžička mletého koriandra")).toBe("Mletý koriander");
    expect(name("oregano", "1 lyžica čerstvého oregana")).toBe("Čerstvé oregano");
    expect(name("oregano", "1 lyžička sušeného oregana")).toBe("Oregano sušené");
    expect(name("majoran", "1 čajová lyžička čerstvého drveného majoránu")).toBe("Majorán sušený");
    expect(rowsOf({ food: "rasca", qty: 1, unit: "lyzicka", orig: "1 lyžička mletej rasce" })[0]!.staple).toBe(true);
    expect(rowsOf({ food: "rasca", qty: 1, unit: "lyzicka", orig: "celá rasca" }, { food: "rasca", qty: 1, unit: "lyzicka", orig: "mletá rasca" })).toHaveLength(2);
  });
});

describe("isForRecipe – položka zoznamu a recept", () => {
  it("uložené kľúče majú prednosť pred poznámkou", () => {
    expect(isForRecipe({ note: "na Guláš", recipe_keys: ["rizoto"] }, "gulas", "Guláš")).toBe(false);
    expect(isForRecipe({ note: null, recipe_keys: ["gulas"] }, "gulas", "Guláš")).toBe(true);
  });
  it("staršia položka: celý názov receptu v poznámke, nie jeho časť", () => {
    expect(isForRecipe({ note: "potrebné 2 ks · na Palacinky s džemom" }, "p", "Palacinky")).toBe(false);
    expect(isForRecipe({ note: "potrebné 2 ks · na Palacinky s džemom" }, "p", "Palacinky s džemom")).toBe(true);
    expect(isForRecipe({ note: "na Guláš, Palacinky" }, "p", "Palacinky")).toBe(true);
    expect(isForRecipe({ note: "na Guláš, Palacinky" }, "g", "Guláš")).toBe(true);
    expect(isForRecipe({ note: "na Bravčový guláš" }, "g", "guláš")).toBe(false);
    expect(isForRecipe({ note: "na Guláš · bez laktózy" }, "g", "Guláš")).toBe(true);
    expect(isForRecipe({ note: "needed 2 pcs · for Goulash" }, "g", "Goulash")).toBe(true);
    expect(isForRecipe({ note: "od babky" }, "g", "Guláš")).toBe(false);
  });
});

describe("jedna surovina z viacerých častí receptu = jeden riadok nákupu", () => {
  const part = (food: string, qty: number, unit: string | undefined, orig: string, group: string, label?: string): Ingredient =>
    ({ food, qty, unit: unit as string, orig, group, ...(label ? { label } : {}) });
  const pizza: Recipe = {
    ...base, id: "pizza", name: "Domáca pizza", category: "pecivo" as Recipe["category"], meat: null as unknown as Recipe["meat"],
    ingredients: [
      part("olivovy_olej", 1, "lyzica", "1 lyžica olivového oleja", "OMÁČKA"),
      part("olivovy_olej", 1, "lyzica", "1 lyžica olivového oleja", "CESTO"),
      part("olivovy_olej", 0, undefined, "olivový olej", "PIZZA"),
      part("maslo", 1, "lyzica", "1 lyžica masla", "CESTO"),
      part("maslo", 150, "g", "150 g masla", "PIZZA"),
      part("pyre_x", 200, "g", "200 g mangového pyré", "OMÁČKA", "mangové pyré"),
      part("pyre_x", 1, "hrst", "1 hrsť mangového pyré", "PIZZA", "mangové pyré"),
      part("paradajky", 250, "g", "250 g cherry paradajok", "PIZZA"),
      part("paradajky", 2, "ks", "2 paradajky", "OMÁČKA"),
    ],
  };
  const rows = mergeIngredients([{ recipeId: "pizza", portions: 4 }], () => pizza);
  const byName = (n: string) => rows.filter((r) => buyPlan(r).name === n);

  it("olej z omáčky, cesta a na potretie: jeden riadok, jedna fľaša, v poznámke obe časti", () => {
    const oil = byName("Olivový olej");
    expect(oil).toHaveLength(1);
    const p = buyPlan(oil[0]!);
    expect(p.qty).toBe(1);
    expect(p.detail).toBe("potrebné 2 lyžice + podľa potreby");
    expect(toListEntry(oil[0]!).note).toBe("potrebné 2 lyžice + podľa potreby · na Domáca pizza");
  });

  it("lyžica + gramy: jeden riadok, nákup zo súčtu, v poznámke ako v recepte", () => {
    const butter = byName("Maslo");
    expect(butter).toHaveLength(1);
    expect(butter[0]!.qty).toBe(165); // 150 g + lyžica (15 g) na nákup
    expect(butter[0]!.unit).toBe("g");
    expect(buyPlan(butter[0]!).detail).toBe("potrebné 1 lyžica + 150 g");
  });

  it("surovina mimo databázy v gramoch a hrsti: jeden riadok", () => {
    const pyre = rows.filter((r) => r.key === "x:mangove pyre");
    expect(pyre).toHaveLength(1);
    expect(buyPlan(pyre[0]!).detail).toBe("potrebné 200 g + 1 hrsť");
  });

  it("žiadna surovina nie je v nákupe dvakrát a cherry ostanú samostatným výrobkom", () => {
    const names = rows.map((r) => buyPlan(r).name);
    expect(new Set(names).size).toBe(names.length);
    expect(names).toContain("Cherry paradajky");
    expect(names).toContain("Paradajky");
  });

  it("riadok receptu nájde svoj riadok nákupu (mám doma, cena) – aj cherry paradajky", () => {
    for (const ing of pizza.ingredients) expect(rows.some((r) => r.key === shopKey(ing))).toBe(true);
  });
});
