/*
 * Kontrolný program knihy receptov (bez AI). Beží pri každom `npm run check` – recept s chybou zastaví build.
 * Pravidlá: prototyp/recepty-vyroba-navrh.html („Ako vznikne recept“, „Kvalita“).
 */
import { describe, expect, it } from "vitest";
import { FOODS } from "./foods";
import { SAID, bookCheck, recipeAllergens, said, stepAmounts, stepFoods } from "./kniha";
import { findRef, leadAmount, recipeNutrition, scaleIngredients } from "./logic";
import fixture from "./__fixtures__/kniha.json";
import type { Recipe } from "./types";

/** Vzorka receptov z databázy knihy (zdroj pravdy je DB; vzorka slúži len na test kontrol a výpočtov). */
const BOOK = fixture as unknown as Recipe[];

/** Metóda kotva: písmená zdrojov hlavného jedla alebo skupiny s vlastnými zdrojmi (halušky) a ich kotva. */
const checkOf = (r: Recipe, g?: string) => {
  const c = r.book!.check!;
  if (g && c.groups?.[g]) return { letters: c.groups[g].src, anchor: c.groups[g].anchor };
  const inGroup = Object.values(c.groups ?? {}).map((x) => x.src).join("");
  return { letters: r.book!.sources.map((s) => s.k).filter((k) => !inGroup.includes(k)).join(""), anchor: c.anchor };
};

describe.each(BOOK.map((r) => [r.name, r] as const))("kniha: %s", (_, r) => {
  const b = r.book!;
  const foods = new Set(r.ingredients.map((x) => x.food));

  it("každý krok má zdroj a odkazy {…} v krokoch existujú", () => {
    const all = b.sources.map((s) => s.k).join("");
    const scaled = scaleIngredients(r, r.portions);
    r.steps.forEach((st, i) => {
      expect(st.src, `krok ${i + 1} bez zdroja`).toBeTruthy();
      expect([...(st.src ?? "")].every((k) => all.includes(k)), `krok ${i + 1}`).toBe(true);
      for (const m of st.text.matchAll(/\{([^}]+)\}/g)) expect(findRef(scaled, m[1]!), `krok ${i + 1}: {${m[1]}}`).toBeTruthy();
    });
  });

  it("suroviny ↔ postup: každá surovina sa použije a postup nepoužíva nič navyše", () => {
    for (const food of foods) expect(SAID[food], `chýba tvar slova pre ${food}`).toBeTruthy();
    const text = r.steps.map((s) => s.text).join("\n");
    for (const ing of r.ingredients) {
      const used = said(ing.food).test(text) || text.includes(`{${ing.ref ?? ing.food}}`);
      expect(used, `${ing.label || FOODS[ing.food]?.name} nie je v postupe`).toBe(true);
    }
    // Slová surovín receptu (aj náhrad „masť alebo olej“) sa z textu vyškrtnú; čo ostane a patrí inej potravine, v surovinách chýba.
    const alts = new Set(r.ingredients.flatMap((x) => x.alt ?? []));
    let rest = text.replace(/\{[^}]+\}/g, " "); // {kľúč} je odkaz na množstvo, nie slovo
    for (const food of [...foods, ...alts]) rest = rest.replace(new RegExp(`${said(food).source}[^\\s,.;:()]*`, "gi"), " ");
    for (const food of Object.keys(SAID)) {
      if (foods.has(food) || alts.has(food) || FOODS[food]?.free) continue;
      expect(said(food).test(rest), `postup spomína ${FOODS[food]?.name}, ktorá nie je v surovinách`).toBe(false);
    }
  });

  it("bezpečnosť: hydina 74 °C, mäkký žĺtok s upozornením", () => {
    const all = r.steps.map((s) => [s.text, s.done, s.warn].join(" ")).join("\n");
    if (foods.has("kurca")) expect(all).toMatch(/74 °C/);
    if (foods.has("vajce") && /žĺtok ostane mäkký/.test(all)) expect(all).toMatch(/tehotné/);
  });

  it("časy: čakanie má časovač a súčet sedí s celkovým časom", () => {
    for (const st of r.steps) if (st.wait) expect(st.timerMin, st.text).toBeGreaterThan(0);
    const sum = r.steps.reduce((a, s) => a + (s.timerMin ?? 0), 0);
    expect(sum).toBeLessThanOrEqual(r.minutes * 1.25);
    expect(b.active).toBeLessThanOrEqual(r.minutes);
  });

  it("alergény a výživa sa dajú vypočítať zo všetkých surovín", () => {
    for (const ing of r.ingredients) {
      expect(FOODS[ing.food], ing.food).toBeTruthy();
      expect(Array.isArray(FOODS[ing.food]!.al), `${ing.food} nemá alergény`).toBe(true);
      expect(FOODS[ing.food]!.n, `${ing.food} nemá výživu`).toBeTruthy();
    }
    const nu = recipeNutrition(r);
    expect(nu.unknown).toEqual([]);
    expect(nu.perPortion.kcal).toBeGreaterThan(80);
    expect(nu.perPortion.kcal).toBeLessThan(1500);
    expect(recipeAllergens(r).allergens.length).toBeGreaterThan(0);
  });

  it("porovnanie: 11–20 receptov toho istého variantu aspoň z 3 webov, recept (kotva) je jeden z nich", () => {
    expect(b.check, "recept nie je overený metódou kotva").toBeTruthy();
    const c = b.check!;
    expect(new Set(b.sources.map((s) => s.url)).size, "rovnaký recept dvakrát").toBe(b.sources.length);
    for (const s of b.sources) expect(s.url).toMatch(/^https:\/\//);
    for (const g of [undefined, ...Object.keys(c.groups ?? {})]) {
      const { letters, anchor } = checkOf(r, g);
      const sites = new Set(b.sources.filter((s) => letters.includes(s.k)).map((s) => s.site));
      expect(letters.length, g).toBeGreaterThanOrEqual(g ? 8 : 11);
      expect(letters.length, g).toBeLessThanOrEqual(20);
      expect(sites.size, g).toBeGreaterThanOrEqual(3);
      expect(letters.includes(anchor), `kotva ${g ?? ""}`).toBe(true);
      if (!c.whole) expect(c.portions[anchor], "kotva má uvedené porcie").toBeGreaterThan(0);
    }
    for (const row of c.rows) {
      const { letters } = checkOf(r, row.group);
      for (const k of Object.keys(row.v)) expect(letters.includes(k), `${row.foods}: zdroj ${k}`).toBe(true);
    }
  });

  it.skipIf(!!b.check?.whole)("porcie sú ako v pôvodnom recepte", () => {
    expect(r.portions).toBe(b.check!.portions[b.check!.anchor]);
  });

  it("chýba najviac 1 surovina väčšiny", () => {
    expect(bookCheck(r)!.missing.length, bookCheck(r)!.missing.join(", ")).toBeLessThanOrEqual(1);
  });

  it("najviac 1 množstvo je neobvyklé (mimo Tukeyho hraníc)", () => {
    const out = bookCheck(r)!.rows.filter((x) => x.typical === false).map((x) => `${x.foods.join("+")}: ${x.ours?.toFixed(1)} (obvykle ${x.fenceLo?.toFixed(1)}–${x.fenceHi?.toFixed(1)})`);
    expect(out.length, out.join("; ")).toBeLessThanOrEqual(1);
  });

  it("metóda kotva: úkony väčšiny sú v postupe, každý úkon v postupe robí kotva alebo aspoň 30 % zdrojov", () => {
    const c = b.check!;
    const res = bookCheck(r)!;
    expect(res.actsMissing.length, `chýbajú úkony väčšiny: ${res.actsMissing.join(", ")}`).toBeLessThanOrEqual(Math.floor(res.actsMajor / 2));
    for (const a of c.acts) {
      const { letters, anchor } = checkOf(r, a.group);
      expect([...a.src].every((k) => letters.includes(k)), a.a).toBe(true);
      if (a.step) expect(a.src.length / letters.length >= 0.3 || a.src.includes(anchor), `${a.a}: robí ho málo zdrojov`).toBe(true);
      if (a.step) expect(a.step, a.a).toBeLessThanOrEqual(r.steps.length);
    }
    // každý krok robí niektorý zo zdrojov a krok úkonu má jeho zdroje
    for (const a of c.acts) if (a.step) expect(r.steps[a.step - 1]!.src, a.a).toBeTruthy();
  });

  it("prešiel kontrolou (inak patrí do karantény, nie do knihy)", () => {
    expect(bookCheck(r)!.ok).toBe(true);
  });

  // Obrázky sa tu nekontrolujú: vzorka je len testovacia (recepty a ich obrázky sú v databáze, súbory v public/kniha nie sú).
  it("má údaj o obrázku (fotky alebo obrázok skúšobnej šarže)", () => {
    expect(b.photos).toBeGreaterThanOrEqual(b.batch ? 1 : 3);
  });
});

(BOOK.some((x) => x.book?.check) ? describe : describe.skip)("kniha: suroviny pri krokoch receptov overených metódou kotva", () => {
  for (const r of BOOK.filter((x) => x.book?.check)) {
    it(`${r.name}: každý krok má zoznam surovín a každá surovina sa pri niektorom kroku použije`, () => {
      const scaled = scaleIngredients(r, r.portions);
      const used = new Set<string>();
      r.steps.forEach((st, i) => {
        expect(st.uses, `krok ${i + 1}`).toBeTruthy();
        for (const k of st.uses!) {
          expect(findRef(scaled, k), `krok ${i + 1}: ${k}`).toBeTruthy();
          used.add(k);
        }
      });
      for (const ing of r.ingredients) expect(used.has(ing.ref ?? ing.food), `${ing.ref ?? ing.food} nie je pri žiadnom kroku`).toBe(true);
    });
  }
});

describe("kniha: celá", () => {
  it("suroviny pri kroku: odkaz {kľúč} a slová z textu, soľ do vody nie", () => {
    const ing = [
      { food: "cibula", qty: 2, unit: "ks" },
      { food: "muka", qty: 3, unit: "lyzica" },
      { food: "sol", qty: 1, unit: "lyzicka", note: "do vody" },
    ] as Recipe["ingredients"];
    expect(stepFoods({ text: "Cibuľu ({cibula}) opeč, zapráš múkou a osoľ." }, ing).map((x) => x.food)).toEqual(["cibula", "muka"]);
  });
  it("suroviny pri kroku: skupina kroku má prednosť, skupina, ktorá príde neskôr, sa nepočíta", () => {
    const ing = [
      { food: "sol", qty: 1, unit: "lyzicka", group: "Na cesto" },
      { food: "voda", qty: 140, unit: "ml", group: "Na cesto" },
      { food: "zemiaky", qty: 250, unit: "g", group: "Na plnku" },
      { food: "sol", qty: 0, group: "Na plnku" },
    ] as Recipe["ingredients"];
    const steps = [{ ingGroup: "Na plnku" }, { ingGroup: "Na cesto" }];
    const plnka = stepFoods({ text: "Uvarte zemiaky v osolenej vode, osoľte.", ingGroup: "Na plnku" }, ing, steps, 0);
    expect(plnka.map((x) => `${x.food}:${x.group}`)).toEqual(["zemiaky:Na plnku", "sol:Na plnku"]);
    const cesto = stepFoods({ text: "Pridajte soľ a vlejte vodu.", ingGroup: "Na cesto" }, ing, steps, 1);
    expect(cesto.map((x) => `${x.food}:${x.group}`)).toEqual(["sol:Na cesto", "voda:Na cesto"]);
  });
  it("kľúče receptov sú jedinečné", () => {
    expect(new Set(BOOK.map((r) => r.id)).size).toBe(BOOK.length);
  });
  it("lasagne s vínom by mali siričitany – alergény idú zo surovín", () => {
    const fake = { ingredients: [{ food: "muka", qty: 1, unit: "g" }, { food: "parmezan", qty: 1, unit: "g" }] } as Recipe;
    expect(recipeAllergens(fake).allergens.sort()).toEqual(["lepok", "mlieko"]);
  });
});

describe("množstvá priamo v postupe", () => {
  const ing = (food: string, qty: number, unit: string, label: string, orig: string, group?: string) => ({ food, qty, unit, label, orig, ...(group ? { group } : {}) });
  const amountOf = (x: { orig?: string }) => leadAmount(x.orig ?? "");
  const show = (segs: { text: string; amt?: string; part?: boolean }[]) => segs.map((x) => x.text + (x.amt ? ` (${x.part ? "z " : ""}${x.amt})` : "")).join("");
  it("wok omáčka nie je panvica „wok“ a kocky ľadu nie sú voda", () => {
    const s = [ing("sojova_omacka", 2, "lyzica", "wok omáčka", "2 lyžice wok omáčky"), ing("lad", 10, "ks", "ľad", "10 kociek ľadu"), ing("voda", 100, "ml", "voda", "100 ml vody")];
    const out = show(stepAmounts([{ text: "Orestujeme v rozpálenom woku a pridáme wok omáčku. Zalejeme vodou a pridáme ľad." }], s as never, amountOf)[0]!);
    expect(out).not.toContain("woku (");
    expect(out).toContain("wok omáčku (2 lyžice)");
    expect(out).toContain("vodou (100 ml)");
    expect(out).toContain("ľad (10 kociek)");
  });
  it("rozmer kúskov nie je množstvo; vývar bez riadku v surovinách sa len vyznačí", () => {
    const s = [ing("hovadzie", 800, "g", "hovädzie mäso", "800 g hovädzie mäso")];
    const out = stepAmounts([{ text: "Pridáme na kocky (asi 4x4 cm) nakrájané mäso." }, { text: "Potom mäso osolíme. Zalejeme vývarom alebo vodou, aby bolo mäso ponorené." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Pridáme na kocky (asi 4x4 cm) nakrájané mäso (800 g).", "Potom mäso osolíme. Zalejeme vývarom alebo vodou, aby bolo mäso ponorené."]);
    expect(out[0]!.flatMap((x) => x.whole ?? [])).toHaveLength(1);
    const pour = out[1]!.find((x) => x.mark)!;
    expect(pour.text.slice(-pour.mark!)).toBe("vývarom alebo vodou");
  });
  it("prsia nie sú „prstom“, ale „pŕs“ áno", () => {
    const s = [ing("kuracie_prsia", 4, "ks", "kuracie prsia", "4 kuracie prsia")];
    expect(show(stepAmounts([{ text: "Uvoľnite prstom kožu na prsiach." }], s as never, amountOf)[0]!)).not.toContain("prstom (");
    expect(show(stepAmounts([{ text: "Kuracie prsia osoľte." }], s as never, amountOf)[0]!)).toBe("Kuracie prsia (4 ks) osoľte.");
  });
  it("pečivo nie je sloveso „pečieme“", () => {
    const s = [ing("chlieb", 0.5, "ks", "pečivo", "1/2 bieleho chleba alebo iného pečiva")];
    expect(stepAmounts([{ text: "Pečieme bez pokrievky. Podávame s pečivom." }], s as never, amountOf).map(show)).toEqual(["Pečieme bez pokrievky. Podávame s pečivom (1/2 ks)."]);
  });
  it("krok pred skupinou berie surovinu z hlavného zoznamu („osoľte“ mäso, nie soľ do knedlí); worcester nie je „omáčka“", () => {
    const s = [ing("sol", 0, "", "soľ", "soľ"), ing("sol", 10, "g", "soľ", "10 g soli", "Na knedle"), ing("worcester", 1, "lyzica", "worcesterová omáčka", "1 polievková lyžica worcesterovej omáčky")];
    const out = stepAmounts([{ text: "Mäso osoľte. Pridajte worcester." }, { text: "Potierajte pripravenou omáčkou." }, { text: "Zmiešajte múku a soľ.", ingGroup: "Na knedle" }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Mäso osoľte. Pridajte worcester (1 polievková lyžica).", "Potierajte pripravenou omáčkou.", "Zmiešajte múku a soľ (10 g)."]);
  });
  it("doplní množstvo pri prvej zmienke, nie keď číslo už je v texte", () => {
    const s = [ing("vajce", 2, "ks", "vajcia", "2 vajcia"), ing("muka", 1000, "g", "hladká múka", "1 kg hladkej múky"), ing("sol", 20, "g", "soľ", "20 g soli")];
    const out = stepAmounts([{ text: "Pridajte 1 vajce, múku a soľ." }, { text: "Potrite vajcom a poprášte múkou." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Pridajte 1 vajce, múku (1 kg) a soľ (20 g).", "Potrite vajcom (z 2 ks) a poprášte múkou."]);
  });
  it("časť suroviny a rovnaká surovina v dvoch skupinách", () => {
    const s = [ing("cukor", 100, "g", "kryštálový cukor", "100 g cukru", "Cesto"), ing("cukor", 50, "g", "kryštálový cukor", "50 g cukru", "Krém")];
    expect(show(stepAmounts([{ text: "Prisypte polovicu cukru.", group: "Krém" }], s as never, amountOf)[0]!)).toBe("Prisypte polovicu cukru (z 50 g).");
    expect(show(stepAmounts([{ text: "Prisypte cukor." }], s as never, amountOf)[0]!)).toBe("Prisypte cukor.");
  });
  it("vymastenie formy, vodný kúpeľ a prídavné mená iných jedál nie sú suroviny", () => {
    const s = [ing("maslo", 100, "g", "maslo", "100 g masla"), ing("voda", 50, "ml", "voda", "50 ml vody"), ing("kremovy_syr", 500, "g", "krémový syr", "500 g krémového syra")];
    const out = stepAmounts([{ text: "Formu vymažte maslom. Čokoládu rozpustite nad vodným kúpeľom a pripravte syrovú vrstvu." }, { text: "Maslo vyšľahajte, prilejte vodu a pridajte syr." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Formu vymažte maslom. Čokoládu rozpustite nad vodným kúpeľom a pripravte syrovú vrstvu.", "Maslo (100 g) vyšľahajte, prilejte vodu (50 ml) a pridajte syr (500 g)."]);
  });
  it("skupina kroku (ingGroup) a „všetky suroviny“", () => {
    const s = [ing("maslo", 60, "g", "maslo", "60 g masla", "Cesto"), ing("maslo", 80, "g", "maslo", "80 g masla", "Drobenka"), ing("cukor", 50, "g", "kryštálový cukor", "50 g cukru", "Drobenka")];
    const out = stepAmounts([{ text: "Rozpustite maslo.", ingGroup: "Cesto" }, { text: "Prilejte mlieko s maslom.", ingGroup: "Cesto" }, { text: "Všetky suroviny zmiešajte.", ingGroup: "Drobenka" }, { text: "Posypte cukrom." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Rozpustite maslo (60 g).", "Prilejte mlieko s maslom.", "Všetky suroviny zmiešajte.", "Posypte cukrom."]);
  });
  it("surovina neskoršej skupiny, prídavné meno pred inou surovinou, vymazanie olejom a prebytočná voda", () => {
    const s = [ing("vajce", 1, "ks", "vajce", "1 vajce", "Piškóty"), ing("zltok", 3, "ks", "žĺtky", "3 žĺtky", "Krém"), ing("kakao", 45, "g", "holandské kakao", "45 g kakaa", "Krém"),
      ing("smotana_sladka", 350, "ml", "smotana na šľahanie", "350 ml smotany", "Krém"), ing("olej", 30, "g", "rastlinný olej", "30 g oleja", "Krém"), ing("voda", 1, "lyzica", "voda", "1 lyžica vody", "Piškóty")];
    const out = stepAmounts([
      { text: "Bielok vyšľahajte, vmiešajte žĺtok. Plech vymazať rastlinným olejom.", ingGroup: "Piškóty" },
      { text: "Pridajte vodu.", ingGroup: "Piškóty" },
      { text: "Kakaovú smotanu vyšľahajte. Tvaroh zbavte prebytočnej vody.", ingGroup: "Krém" },
      { text: "Žĺtky a olej zmiešajte.", ingGroup: "Krém" },
    ], s as never, amountOf);
    expect(out.map(show)).toEqual(["Bielok vyšľahajte, vmiešajte žĺtok. Plech vymazať rastlinným olejom.", "Pridajte vodu (1 lyžica).",
      "Kakaovú smotanu vyšľahajte. Tvaroh zbavte prebytočnej vody.", "Žĺtky (3 ks) a olej (30 g) zmiešajte."]);
  });
  it("prídavné meno od inej suroviny („hubový vývar“) nie je zmienka tej suroviny", () => {
    const s = [ing("huby_susene", 2, "hrst", "sušené huby", "2 hrste sušených húb"), ing("vyvar", 1500, "ml", "vývar", "1,5 l vývaru")];
    const out = stepAmounts([{ text: "Huby povarte. Získate tak skvelý hubový vývar." }, { text: "Zápražku zalejte vývarom." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Huby (2 hrste) povarte. Získate tak skvelý hubový vývar.", "Zápražku zalejte vývarom (1,5 l)."]);
  });
  it("vyhodená zelenina a „divoké korenie“ nemajú množstvo", () => {
    const s = [ing("korenova_zelenina", 200, "g", "koreňová zelenina", "200 g koreňovej zeleniny"), ing("korenie_cele", 15, "ks", "celé čierne korenie", "15 guľôčok čierneho korenia")];
    const out = stepAmounts([{ text: "Pridáme divoké korenie. Vývar preceďte, uvarenú zeleninu vyhoďte." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Pridáme divoké korenie. Vývar preceďte, uvarenú zeleninu vyhoďte."]);
  });
  it("„repkový olej“ nie je repa; „2 000 ml“ a „1,5 hlávky“ sú celé množstvá", () => {
    const s = [ing("cvikla", 500, "g", "červená repa", "500 g predvarenej červenej repy"), ing("olej", 2, "lyzica", "olej", "2 lyžice repkového oleja"),
      ing("voda", 2000, "ml", "voda", "2 000 ml vody"), ing("cesnak", 1.5, "ks", "cesnak", "1,5 hlávky cesnaku")];
    const out = stepAmounts([{ text: "Na repkovom oleji orestujeme cesnak. Pridáme repu a zalejeme vodou." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Na repkovom oleji (2 lyžice) orestujeme cesnak (1,5 hlávky). Pridáme repu (500 g) a zalejeme vodou (2 000 ml)."]);
  });
  it("„chilli papričkou“ nie je červená paprika; „1 hrsť“ je hrsť", () => {
    const s = [ing("paprika_cervena", 2, "ks", "červená paprika", "2 červené papriky"), ing("chilli_paprika", 0, "", "štipľavá paprička", "chilli paprička, nasekaná"),
      ing("huby_susene", 1, "hrst", "sušené huby", "1 hrsť sušených húb")];
    const out = stepAmounts([{ text: "Pridajte papriky a huby. Podávajte s nasekanou chilli papričkou." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Pridajte papriky (2 ks) a huby (1 hrsť). Podávajte s nasekanou chilli papričkou."]);
  });
  it("„1 a 1/4 lyžičky“ je celé množstvo; „¼ lyžičkou“ v texte je už množstvo", () => {
    const s = [ing("paprika_mleta", 1.25, "lyzicka", "mletá sladká paprika", "1 a 1/4 lyžičky mletej sladkej papriky"), ing("sol", 1.5, "lyzicka", "soľ", "1 a ½ lyžičky soli")];
    expect(amountOf(s[0]!)).toBe("1 a 1/4 lyžičky");
    const out = stepAmounts([{ text: "Ochutíme soľou a ¼ lyžičkou mletej papriky." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Ochutíme soľou (1 a ½ lyžičky) a ¼ lyžičkou mletej papriky."]);
  });
  it("maslo za slovom „vymazanej formy“, vajcia po žĺtku, „všetky ingrediencie“", () => {
    const s = [ing("maslo", 30, "g", "maslo", "30 g masla", "Na potretie"), ing("vajce", 2, "ks", "vajcia", "2 vajcia", "Cesto"), ing("cukor_mly", 40, "g", "práškový cukor", "40 g práškového cukru", "Krém")];
    const out = stepAmounts([
      { text: "Z múky a jedného žĺtka vypracujeme cesto.", ingGroup: "Cesto" },
      { text: "Krém pripravíme zmiešaním všetkých ingrediencií.", ingGroup: "Krém" },
      { text: "Buchty poukladáme do maslom vymazanej formy a potrieme rozšľahaným vajíčkom. Posypeme práškovým cukrom." },
    ], s as never, amountOf);
    expect(out.map(show)[2]).toBe("Buchty poukladáme do maslom vymazanej formy a potrieme rozšľahaným vajíčkom (z 2 ks). Posypeme práškovým cukrom.");
  });
  it("„kávou“ je rozpustná káva skupiny, nie kávové zrná na ozdobu", () => {
    const s = [ing("instantna_kava", 20, "g", "instantná káva", "20 g rozpustnej kávy", "Krém"), ing("kava", 50, "g", "kávové zrná", "50 g kávových zŕn", "Na ozdobu")];
    const out = stepAmounts([{ text: "Mlieko vymiešame s kávou. Ozdobíme kávovými zrnami.", ingGroup: "Krém" }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Mlieko vymiešame s kávou (20 g). Ozdobíme kávovými zrnami."]);
  });
  it("„zvyšok smotanového krému“ nie je zvyšok smotany", () => {
    const s = [ing("smotana_sladka", 250, "ml", "smotana na šľahanie", "250 ml smotany na šľahanie", "Krém")];
    const out = stepAmounts([{ text: "Vyšľaháme smotanu na šľahanie.", ingGroup: "Krém" }, { text: "Natrieme zvyšok smotanového krému." }], s as never, amountOf);
    expect(out.map(show)[0]).toBe("Vyšľaháme smotanu (250 ml) na šľahanie.");
  });
  it("„všetky suroviny“ a neskoršia zmienka v tom istom kroku; „jahôd“ sú jahody", () => {
    const s = [ing("jablko", 1000, "g", "jablko", "1 kg jabĺk", "Náplň"), ing("cukor", 50, "g", "cukor", "50 g cukru", "Náplň"), ing("jahody", 500, "g", "jahody", "500 g jahôd")];
    const out = stepAmounts([{ text: "Všetky suroviny zmiešame a varíme, kým jablká zmäknú.", ingGroup: "Náplň" }, { text: "Polovicu jahôd rozmixujeme." }], s as never, amountOf);
    expect(out.map(show)).toEqual(["Všetky suroviny zmiešame a varíme, kým jablká zmäknú.", "Polovicu jahôd (z 500 g) rozmixujeme."]);
  });
  it("zvýraznenie suroviny v kroku: s prívlastkami z názvu, aj keď množstvo už je v texte", () => {
    const s = [ing("kysla_smotana", 250, "g", "kyslá smotana", "250 g kyslej smotany"), ing("kremovy_syr", 500, "g", "čerstvý syr", "500 g nátierky z čerstvého syra"),
      ing("smotana_sladka", 300, "ml", "smotana na šľahanie", "300 ml smotany na šľahanie")];
    const out = stepAmounts([{ text: "Vmiešame nátierku z čerstvého syra a kyslú smotanu." }, { text: "Nalejeme 300 ml smotany." }], s as never, amountOf);
    const marked = (segs: { text: string; mark?: number }[]) => segs.filter((x) => x.mark).map((x) => x.text.slice(x.text.length - x.mark!));
    expect(marked(out[0]!)).toEqual(["nátierku z čerstvého syra", "kyslú smotanu"]);
    expect(show(out[1]!)).toBe("Nalejeme 300 ml smotany.");
    expect(marked(out[1]!)).toEqual(["smotany"]);
  });
  it("riadok rozdelený na dve použitia („2 do cesta, 1 na potretie“) sa pri zmienke ukáže ako časť", () => {
    const s = [ing("vajce", 3, "ks", "vajcia", "3 vajcia (2 do cesta, 1 na potretie)")];
    const out = stepAmounts([{ text: "Záviny potrite rozšľahaným vajcom." }], s as never, amountOf);
    expect(show(out[0]!)).toBe("Záviny potrite rozšľahaným vajcom (z 3 ks).");
  });
  it("surovina bez množstva („škorica na dochutenie“) sa v kroku zvýrazní bez zátvorky", () => {
    const s = [ing("skorica", 0, "", "škorica", "mletá škorica na dochutenie")];
    const out = stepAmounts([{ text: "Vmiešajte škoricu." }], s as never, amountOf);
    expect(show(out[0]!)).toBe("Vmiešajte škoricu.");
    expect(out[0]!.filter((x) => x.mark).map((x) => x.text.slice(x.text.length - x.mark!))).toEqual(["škoricu"]);
  });
});
