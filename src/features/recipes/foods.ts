/*
 * Databáza potravín pre recepty (z prototypu; hodnoty na 100 g jedlej časti, orientačne podľa
 * bežných tabuliek USDA / EuroFIR). Názvy sú údaje (ako názvy produktov), nie text rozhrania.
 * n: [kcal, bielkoviny, sacharidy, z toho cukry, tuky, z toho nasýtené, vláknina, soľ] alebo null = bez údajov.
 * g = hmotnosť 1 kusu, lyz = g v 1 lyžici, lyzk = g v 1 lyžičke, dens = g v 1 ml,
 * loose = kupuje sa na váhu, pack = bežné balenie v obchode (g | ml | ks).
 * cat = kategória položky v nákupnom zozname.
 * Pri potravinách z knihy receptov sú hodnoty z USDA FoodData Central (SR Legacy, kód fdc v poznámke),
 * al = alergény (14 alergénov EÚ, nariadenie 1169/2011, príloha II), check = kupovaný výrobok, ktorého zloženie
 * sa líši podľa značky (skontrolovať obal), edible = jedlý podiel (bez kostí), free = nekupuje sa (voda).
 */
export type Food = {
  name: string;
  cat: string;
  n: number[] | null;
  g: number | null;
  lyz: number;
  lyzk: number;
  dens: number;
  loose: boolean;
  pack: { g?: number; ml?: number; ks?: number } | null;
  /** Alergény (14 alergénov EÚ). Pri potravinách z knihy receptov je vždy vyplnené (aj prázdne). */
  al?: Allergen[];
  /** Kupovaný výrobok, ktorého zloženie sa líši podľa značky – pri alergénoch „skontroluj obal“. */
  check?: boolean;
  /** Jedlý podiel (napr. kurča s kosťami 0,68) – pre výživové hodnoty. */
  edible?: number;
  /** Nekupuje sa (voda). */
  free?: boolean;
  /** Pripravuje sa doma podľa návodu pri surovine (zápražka) – do nákupu sa neprenáša. */
  made?: boolean;
};

/** 14 alergénov EÚ (nariadenie 1169/2011, príloha II). */
export const ALLERGENS = ["lepok", "korysovce", "vajcia", "ryby", "arasidy", "soja", "mlieko", "orechy", "zeler", "horcica", "sezam", "siricitany", "vlci_bob", "makkyse"] as const;
export type Allergen = (typeof ALLERGENS)[number];

type Opts = Partial<Pick<Food, "g" | "lyz" | "lyzk" | "dens" | "loose" | "pack" | "al" | "check" | "edible" | "free" | "made">>;
function f(name: string, cat: string, n: number[] | null, o: Opts = {}): Food {
  const food: Food = { name, cat, n, g: o.g ?? null, lyz: o.lyz ?? 15, lyzk: o.lyzk ?? 5, dens: o.dens ?? 1, loose: !!o.loose, pack: o.pack ?? null };
  if (o.al) food.al = o.al;
  if (o.check) food.check = true;
  if (o.edible) food.edible = o.edible;
  if (o.free) food.free = true;
  if (o.made) food.made = true;
  return food;
}

export const FOODS: Record<string, Food> = {
  // ---------------------------------------------------- vždy doma (state.staples)
  sol: f("Soľ", "pantry", [0, 0, 0, 0, 0, 0, 0, 100], { lyz: 18, lyzk: 6, pack: { g: 1000 }, al: [] }),
  olej: f("Olej", "pantry", [884, 0, 0, 0, 100, 10, 0, 0], { lyz: 13, lyzk: 4.5, dens: 0.92, pack: { ml: 1000 }, al: [] }),
  korenie: f("Čierne korenie", "pantry", [251, 10.4, 64, 0.6, 3.3, 1.4, 25, 0.05], { lyz: 7, lyzk: 2.5, pack: { g: 50 }, al: [] }),
  cukor: f("Cukor", "pantry", [387, 0, 100, 99.8, 0, 0, 0, 0], { lyz: 12, lyzk: 4, dens: 0.85, pack: { g: 1000 }, al: [] }), // fdc 169655
  rasca: f("Rasca", "pantry", [333, 19.8, 50, 0.6, 14.6, 0.6, 38, 0.04], { lyz: 6, lyzk: 2, pack: { g: 30 }, al: [] }),
  paprika_mleta: f("Mletá sladká paprika", "pantry", [282, 14.1, 54, 10.3, 12.9, 2.1, 34.9, 0.17], { lyz: 7, lyzk: 2.5, pack: { g: 50 }, al: [] }), // fdc 171329
  muka: f("Hladká múka", "pantry", [364, 10.3, 76.3, 0.3, 1, 0.2, 2.7, 0.01], { lyz: 10, lyzk: 3, dens: 0.55, pack: { g: 1000 }, al: ["lepok"] }), // fdc 169761

  // ---------------------------------------------------- mäso a ryby
  pliecko: f("Bravčové pliecko", "meat_fish", [236, 17.2, 0, 0, 18, 6.2, 0, 0.16], { loose: true, al: [] }), // fdc 167843
  krkovicka: f("Bravčová krkovička", "meat_fish", [250, 16, 0, 0, 21, 7.5, 0, 0.15], { loose: true, al: [] }),
  bravcove_stehno: f("Bravčové stehno (rezne)", "meat_fish", [140, 21, 0, 0, 6, 2, 0, 0.15], { loose: true, al: [] }),
  kuracie_prsia: f("Kuracie prsia", "meat_fish", [120, 22.5, 0, 0, 2.6, 0.6, 0, 0.11], { loose: true, al: [] }), // fdc 171077
  kuracie_stehna: f("Kuracie stehná", "meat_fish", [214, 16.4, 0.2, 0, 16, 4.4, 0, 0.21], { loose: true, g: 250, edible: 0.75, al: [] }), // fdc 172378 (stehno s kožou); jedlý podiel odhad – kosť asi štvrtina
  hovadzie: f("Hovädzie zadné", "meat_fish", [198, 20.7, 0, 0, 12.2, 4.8, 0, 0.13], { loose: true, al: [] }), // fdc 168697
  mlete: f("Mleté mäso zmiešané", "meat_fish", [263, 16.9, 0, 0, 21.2, 7.9, 0, 0.14], { pack: { g: 500 }, al: [] }), // fdc 167902
  slanina: f("Údená slanina", "meat_fish", [393, 13.7, 0, 0.3, 37.1, 12.6, 0, 1.88], { pack: { g: 150 }, al: [] }), // fdc 168277
  parky: f("Párky", "meat_fish", [269, 12.8, 0.3, 0, 23.7, 8.7, 0.1, 2.04], { g: 50, pack: { g: 250 }, al: [], check: true }), // fdc 172964
  losos: f("Losos filet", "meat_fish", [208, 20, 0, 0, 13, 3.1, 0, 0.15], { pack: { g: 200 }, al: ["ryby"] }),

  // ---------------------------------------------------- ovocie a zelenina
  cibula: f("Cibuľa", "produce", [40, 1.1, 9.3, 4.2, 0.1, 0, 1.7, 0], { g: 120, loose: true, al: [] }), // fdc 170000
  cervena_cibula: f("Červená cibuľa", "produce", [40, 1.1, 9.3, 4.2, 0.1, 0, 1.7, 0], { g: 120, loose: true, al: [] }), // fdc 170000
  cesnak: f("Cesnak", "produce", [149, 6.4, 33, 1, 0.5, 0.1, 2.1, 0.04], { g: 40, pack: { ks: 1 }, al: [] }), // fdc 169230
  zemiaky: f("Zemiaky", "produce", [77, 2, 17.5, 0.8, 0.1, 0, 2.1, 0.01], { g: 125, loose: true, al: [] }), // fdc 170026
  mrkva: f("Mrkva", "produce", [41, 0.9, 9.6, 4.7, 0.2, 0, 2.8, 0.17], { g: 80, loose: true, al: [] }), // fdc 170393
  cuketa: f("Cuketa", "produce", [17, 1.2, 3.1, 2.5, 0.3, 0.1, 1, 0.02], { g: 200, loose: true, al: [] }), // fdc 169291
  petrzlen: f("Petržlen koreň", "produce", [55, 3, 12, 4.9, 0.6, 0.1, 4.3, 0.03], { g: 80, loose: true, al: [] }),
  zeler: f("Zeler", "produce", [42, 1.5, 9.2, 1.6, 0.3, 0.1, 1.8, 0.25], { g: 400, loose: true, al: ["zeler"] }), // fdc 170400
  sampinony: f("Šampiňóny", "produce", [22, 3.1, 3.3, 2, 0.3, 0.1, 1, 0.01], { pack: { g: 250 }, al: [] }), // fdc 169251
  paradajky: f("Paradajky", "produce", [18, 0.9, 3.9, 2.6, 0.2, 0, 1.2, 0.01], { g: 120, loose: true, al: [] }), // fdc 170457
  uhorka: f("Uhorka šalátová", "produce", [15, 0.7, 3.6, 1.7, 0.1, 0, 0.5, 0], { g: 300, al: [] }),
  paprika: f("Paprika", "produce", [20, 0.9, 4.6, 2.4, 0.2, 0.1, 1.7, 0.01], { g: 150, loose: true, al: [] }), // fdc 170427 (zelená)
  paprika_cervena: f("Červená paprika", "produce", [26, 1, 6, 4.2, 0.3, 0.1, 2.1, 0.01], { g: 180, loose: true, al: [] }), // fdc 170108
  brokolica: f("Brokolica", "produce", [34, 2.8, 6.6, 1.7, 0.4, 0, 2.6, 0.08], { g: 400, al: [] }),
  citron: f("Citrón", "produce", [29, 1.1, 9.3, 2.5, 0.3, 0, 2.8, 0.01], { g: 100, al: [] }), // fdc 167746
  kopor: f("Kôpor čerstvý", "produce", [43, 3.5, 7, 0, 1.1, 0.1, 2.1, 0.15], { g: 25, lyz: 4, pack: { ks: 1 }, al: [] }), // fdc 172233
  cucoriedky: f("Čučoriedky", "produce", [57, 0.7, 14, 10, 0.3, 0, 2.4, 0], { pack: { g: 125 }, al: [] }),
  brusnice: f("Brusnice (kompót)", "pantry", [159, 0.9, 40.4, 31.8, 0.1, 0, 1.1, 0.01], { lyz: 20, lyzk: 7, pack: { g: 200 }, al: [] }), // fdc 173961

  // ---------------------------------------------------- mliečne a vajcia
  kysla_smotana: f("Kyslá smotana", "dairy_eggs", [198, 2.4, 4.6, 3.4, 19.4, 10.1, 0, 0.08], { pack: { g: 200 }, al: ["mlieko"] }), // fdc 171257
  smotana: f("Smotana na varenie", "dairy_eggs", [131, 3.1, 4.3, 4.1, 11.5, 7, 0, 0.15], { pack: { ml: 250 }, al: ["mlieko"] }), // fdc 171255 (10–18 % tuku)
  mlieko: f("Mlieko polotučné", "dairy_eggs", [50, 3.3, 4.8, 5.1, 2, 1.3, 0, 0.12], { dens: 1.03, pack: { ml: 1000 }, al: ["mlieko"] }), // fdc 171267
  vajce: f("Vajcia", "dairy_eggs", [143, 12.6, 0.7, 0.4, 9.5, 3.1, 0, 0.35], { g: 50, pack: { ks: 10 }, al: ["vajcia"] }), // fdc 171287
  maslo: f("Maslo", "dairy_eggs", [717, 0.9, 0.1, 0.1, 81.1, 50.5, 0, 0.03], { lyz: 14, pack: { g: 250 }, al: ["mlieko"] }), // fdc 173430
  parmezan: f("Parmezán", "dairy_eggs", [392, 35.8, 3.2, 0.1, 25, 14.9, 0, 2.94], { pack: { g: 100 }, al: ["mlieko"] }), // fdc 170848
  eidam: f("Eidam", "dairy_eggs", [357, 25, 1.4, 0, 28.6, 18.7, 0, 2.43], { g: 40, pack: { g: 100 }, al: ["mlieko"] }), // fdc 173419; g = plátok asi 1,5 cm (40 g)
  bryndza: f("Bryndza", "dairy_eggs", [260, 14, 2, 2, 21, 14, 0, 2.4], { lyz: 20, pack: { g: 125 }, al: ["mlieko"] }),
  feta: f("Feta", "dairy_eggs", [264, 14, 4, 4, 21, 15, 0, 2.8], { pack: { g: 200 }, al: ["mlieko"] }),
  tvaroh: f("Tvaroh", "dairy_eggs", [120, 13, 3.5, 3.5, 6, 4, 0, 0.08], { g: 250, lyz: 20, pack: { g: 250 }, al: ["mlieko"] }),

  // ---------------------------------------------------- trvanlivé a pečivo
  spagety: f("Špagety", "pantry", [371, 13, 74.7, 2.7, 1.5, 0.3, 3.2, 0.01], { pack: { g: 500 }, al: ["lepok"], check: true }), // fdc 169736
  cestoviny: f("Cestoviny (kolienka)", "pantry", [371, 13, 74.7, 2.7, 1.5, 0.3, 3.2, 0.01], { pack: { g: 500 }, al: ["lepok"], check: true }), // fdc 169736
  ryza: f("Ryža", "pantry", [365, 7.1, 80, 0.1, 0.7, 0.2, 1.3, 0.01], { lyz: 15, pack: { g: 1000 }, al: [] }), // fdc 169756
  sosovica: f("Šošovica", "pantry", [352, 25, 60, 2, 1.1, 0.2, 11, 0.02], { pack: { g: 500 }, al: [] }),
  struhanka: f("Strúhanka", "pantry", [395, 13.3, 72, 6.2, 5.3, 1.2, 4.5, 1.83], { lyz: 8, lyzk: 2.7, dens: 0.45, pack: { g: 250 }, al: ["lepok"], check: true }), // fdc 174928
  pasirovane: f("Pasírované paradajky", "pantry", [16, 0.8, 3.5, 2.6, 0.3, 0, 1.9, 0.29], { pack: { g: 500 }, al: [] }), // fdc 170051
  kapusta: f("Kyslá kapusta", "pantry", [19, 0.9, 4.3, 1.8, 0.1, 0, 2.9, 1.65], { pack: { g: 500 }, al: [] }), // fdc 169279
  kokosove_mlieko: f("Kokosové mlieko", "pantry", [197, 2, 3, 2, 20, 18, 0, 0.05], { pack: { ml: 400 }, al: [] }),
  kari: f("Kari pasta", "pantry", [200, 3, 15, 6, 14, 2, 4, 6], { lyz: 15, pack: { g: 100 }, al: [], check: true }),
  horcica: f("Horčica plnotučná", "pantry", [60, 3.7, 5.8, 0.9, 3.3, 0.2, 4, 2.76], { lyz: 15, lyzk: 5, pack: { g: 200 }, al: ["horcica"] }), // fdc 172234
  olivovy_olej: f("Olivový olej", "pantry", [884, 0, 0, 0, 100, 13.8, 0, 0], { lyz: 13, dens: 0.92, pack: { ml: 500 }, al: [] }), // fdc 171413
  olivy: f("Olivy", "pantry", [145, 1, 4, 0, 15, 2, 3, 3], { pack: { g: 150 }, al: [] }),
  oregano: f("Oregano sušené", "pantry", [265, 9, 68.9, 4.1, 4.3, 1.6, 42.5, 0.06], { lyz: 3, lyzk: 1, pack: { g: 10 }, al: [] }), // fdc 171328
  majoran: f("Majorán sušený", "pantry", [271, 12.7, 60.6, 4.1, 7, 0.5, 40.3, 0.19], { lyz: 3, lyzk: 1, pack: { g: 10 }, al: [] }), // fdc 170928
  ocot: f("Ocot", "pantry", [18, 0, 0.6, 0.6, 0, 0, 0, 0], { lyz: 15, lyzk: 5, pack: { ml: 1000 }, al: [] }),
  prasok: f("Kypriaci prášok", "pantry", [53, 0, 28, 0, 0, 0, 0, 26], { g: 12, lyzk: 4, pack: { g: 12 }, al: [], check: true }), // 1 balenie 12 g
  drozdie: f("Droždie", "dairy_eggs", [105, 8.4, 18, 0, 1.9, 0.3, 8, 0.1], { g: 42, pack: { g: 42 }, al: [] }),
  dzem: f("Džem / lekvár", "pantry", [250, 0.4, 61, 55, 0.1, 0, 1, 0], { lyz: 20, pack: { g: 340 }, al: [] }),
  uhorky_kysle: f("Sterilizované uhorky", "pantry", [12, 0.5, 2.4, 1.1, 0.3, 0.1, 1, 2.02], { g: 60, pack: { g: 670 }, al: [], check: true }), // fdc 168558
  knedla: f("Knedľa parená", "bakery", [230, 7, 45, 2, 2, 0.5, 2, 1], { g: 400, pack: { ks: 1 }, al: ["lepok", "vajcia", "mlieko"], check: true }),
  chlieb: f("Chlieb", "bakery", [250, 8.5, 48, 3, 1.5, 0.3, 5, 1.2], { g: 40, pack: { g: 500 }, al: ["lepok"], check: true }),
};


/* Ďalšie potraviny knihy receptov (hodnoty USDA FoodData Central, SR Legacy). */
Object.assign(FOODS, {
  kurca: f("Kurča celé", "meat_fish", [215, 18.6, 0, 0, 15.1, 4.3, 0, 0.17], { g: 1300, loose: true, edible: 0.68, al: [] }), // fdc 171447
  mast: f("Bravčová masť", "meat_fish", [902, 0, 0, 0, 100, 39.2, 0, 0], { lyz: 13, lyzk: 4.5, pack: { g: 250 }, al: [] }), // fdc 171401
  vyvar: f("Vývar", "pantry", [13, 2, 1.2, 0.5, 0.1, 0, 0, 0.49], { pack: { ml: 500 }, al: ["zeler"], check: true }), // fdc 172883
  voda: f("Voda", "pantry", [0, 0, 0, 0, 0, 0, 0, 0], { al: [], free: true }),
  smotana_sladka: f("Smotana na šľahanie", "dairy_eggs", [340, 2.8, 2.8, 2.9, 36.1, 23, 0, 0.07], { pack: { ml: 250 }, al: ["mlieko"] }), // fdc 170859
  tuk: f("Tuk na pečenie", "pantry", [717, 0.2, 0.7, 0, 80.7, 15.2, 0, 0.01], { pack: { g: 250 }, al: [], check: true }), // fdc 173585
  med: f("Med", "pantry", [304, 0.3, 82.4, 82.1, 0, 0, 0.2, 0.01], { lyz: 20, lyzk: 7, pack: { g: 500 }, al: [] }), // fdc 169640
  kondenz: f("Kondenzované mlieko sladené", "pantry", [321, 7.9, 54.4, 54.4, 8.7, 5.5, 0, 0.32], { g: 397, pack: { ks: 1 }, al: ["mlieko"] }), // fdc 171275
  soda: f("Sóda bikarbóna", "pantry", [0, 0, 0, 0, 0, 0, 0, 68.4], { lyzk: 4.6, pack: { g: 20 }, al: [] }), // fdc 175040
  orechy: f("Vlašské orechy", "pantry", [654, 15.2, 13.7, 2.6, 65.2, 6.1, 6.7, 0.01], { pack: { g: 100 }, al: ["orechy"] }), // fdc 170187
  lasagne: f("Lasagne platne", "pantry", [371, 13, 74.7, 2.7, 1.5, 0.3, 3.2, 0.01], { pack: { g: 500 }, al: ["lepok"], check: true }), // fdc 168927
  zeler_stopkovy: f("Zeler stopkový", "produce", [14, 0.7, 3, 1.3, 0.2, 0, 1.6, 0.2], { g: 40, pack: { ks: 1 }, al: ["zeler"] }), // fdc 169988
  muskat: f("Muškátový orech", "pantry", [525, 5.8, 49.3, 3, 36.3, 25.9, 20.8, 0.04], { lyzk: 2.2, pack: { g: 20 }, al: [] }), // fdc 171326
  // ---------------------------------------------------- skúšobná šarža 1 (17. 11. 2026), USDA SR Legacy; g/lyz/lyzk/dens rovnako ako vo výbere receptov
  muka_polohruba: f("Polohrubá múka", "pantry", [364, 10.3, 76.3, 0.3, 1, 0.2, 2.7, 0.01], { lyz: 10, lyzk: 3, dens: 0.6, pack: { g: 1000 }, al: ["lepok"] }), // fdc 168894
  muka_hruba: f("Hrubá múka", "pantry", [361, 12, 72.5, 0.3, 1.7, 0.2, 2.4, 0.01], { lyz: 12, lyzk: 4, dens: 0.65, pack: { g: 1000 }, al: ["lepok"] }), // fdc 168896
  kremovy_syr: f("Krémový syr (Lučina, Philadelphia)", "dairy_eggs", [350, 6.2, 5.5, 3.8, 34.4, 20.2, 0, 0.79], { pack: { g: 200 }, al: ["mlieko"] }), // fdc 173418
  susienky: f("Maslové sušienky (BeBe)", "pantry", [467, 6.1, 68.9, 20.2, 18.8, 11.1, 0.8, 0.7], { g: 7, pack: { g: 130 }, al: ["lepok", "mlieko"], check: true }), // fdc 174950
  zltok: f("Vaječný žĺtok", "dairy_eggs", [322, 15.9, 3.6, 0.6, 26.5, 9.6, 0, 0.12], { g: 18, pack: { ks: 10 }, al: ["vajcia"] }), // fdc 172184 (kupujú sa vajcia)
  pecorino: f("Pecorino", "dairy_eggs", [387, 31.8, 3.6, 0.7, 26.9, 17.1, 0, 3.58], { lyz: 6, lyzk: 2, pack: { g: 100 }, al: ["mlieko"] }), // fdc 171249 (romano)
  majoneza: f("Majonéza", "pantry", [680, 1, 0.6, 0.6, 74.8, 11.7, 0, 1.59], { lyz: 14, lyzk: 5, dens: 0.95, pack: { g: 250 }, al: ["vajcia"], check: true }), // fdc 171009
  cukor_mly: f("Práškový cukor", "pantry", [389, 0, 99.8, 97.8, 0, 0, 0, 0.01], { lyz: 8, lyzk: 3, dens: 0.56, pack: { g: 500 }, al: [] }), // fdc 169656
  cukor_vanil: f("Vanilkový cukor", "pantry", [387, 0, 100, 99.8, 0, 0, 0, 0], { g: 20, lyz: 12, lyzk: 4, pack: { g: 20 }, al: [] }), // fdc 169655 (ako cukor); 1 balenie 20 g
  kakao: f("Kakao", "pantry", [228, 19.6, 57.9, 1.8, 13.7, 8.1, 37, 0.05], { lyz: 7, lyzk: 2.5, dens: 0.5, pack: { g: 100 }, al: [] }), // fdc 169593
  citron_kora: f("Citrónová kôra", "produce", [47, 1.5, 16, 4.2, 0.3, 0, 10.6, 0.01], { g: 3, lyz: 6, lyzk: 2, al: [] }), // fdc 167749; kôra z 1 citróna 3 g
  vanilka: f("Vanilkový extrakt", "pantry", [288, 0.1, 12.7, 12.7, 0.1, 0, 0, 0.02], { g: 3, lyz: 13, lyzk: 4.3, pack: { ml: 50 }, al: [] }), // fdc 173471
  bocik: f("Bravčový bôčik", "meat_fish", [518, 9.3, 0, 0, 53, 19.3, 0, 0.08], { loose: true, al: [] }), // fdc 167812
  petrzlenova_vnat: f("Petržlenová vňať", "produce", [36, 3, 6.3, 0.8, 0.8, 0.1, 3.3, 0.14], { lyz: 4, lyzk: 1.3, pack: { g: 30 }, al: [] }), // fdc 170416
  kapia: f("Sterilizovaná kápia", "pantry", [18, 0.8, 3.9, 0, 0.3, 0, 1.2, 3.42], { lyz: 15, lyzk: 5, pack: { g: 300 }, al: [], check: true }), // fdc 168546
  gulas_korenie: f("Korenie na guláš", "pantry", [282, 14.1, 54, 10.3, 12.9, 2.1, 34.9, 0.17], { lyz: 7, lyzk: 2.5, pack: { g: 30 }, al: [], check: true }), // zmes, hodnoty ako paprika (fdc 171329)
  hrasok: f("Sterilizovaný hrášok", "pantry", [69, 4.4, 12.6, 4.2, 0.3, 0.1, 4.1, 0.01], { lyz: 12, lyzk: 4, pack: { g: 400 }, al: [] }), // fdc 170104
  jablko: f("Jablko", "produce", [52, 0.3, 13.8, 10.4, 0.2, 0, 2.4, 0], { g: 180, loose: true, al: [] }), // fdc 171688
  tatarska: f("Tatárska omáčka", "pantry", [211, 1, 13.3, 4.2, 16.7, 3.3, 0.5, 1.67], { lyz: 14, lyzk: 5, pack: { g: 250 }, al: ["vajcia", "horcica"], check: true }), // fdc 171826
  tekute_korenie: f("Tekuté korenie (Maggi)", "pantry", [53, 8.1, 4.9, 0.4, 0.6, 0.1, 0.8, 13.73], { lyz: 15, lyzk: 5, pack: { ml: 160 }, al: ["lepok", "soja"], check: true }), // ako sójová omáčka fdc 174277
  // ---------------------------------------------------- šarža 2 (17. 11. 2026), USDA SR Legacy
  salama: f("Šunková saláma", "meat_fish", [164, 16.6, 3.6, 1, 8.8, 0.5, 1.3, 2.04], { pack: { g: 100 }, al: [], check: true }), // fdc 173864 (šunka)
  veka: f("Veka", "bakery", [266, 8.9, 49, 5.7, 3.3, 0.7, 2.7, 1.2], { g: 400, pack: { ks: 1 }, al: ["lepok"], check: true }), // fdc 172686 (biely chlieb)
  pernik: f("Perník (na strúhanie)", "bakery", [356, 5.5, 72, 38, 5.5, 1.5, 2, 0.6], { lyz: 7, pack: { g: 200 }, al: ["lepok", "vajcia", "mlieko"], check: true }), // fdc 174971 (gingerbread)
  praclik: f("Praclík", "bakery", [380, 10.3, 79.8, 2.8, 2.6, 0.4, 3, 3.4], { g: 30, pack: { ks: 1 }, al: ["lepok"], check: true }), // približné hodnoty tvrdých praclíkov (check)
  rozok: f("Rožok", "bakery", [310, 10.9, 52, 5.5, 6.5, 1.4, 2, 1.17], { g: 40, pack: { ks: 1 }, al: ["lepok"], check: true }), // fdc 172793
  korenie_mlete_maso: f("Korenie na mleté mäso", "pantry", [282, 14.1, 54, 10.3, 12.9, 2.1, 34.9, 0.17], { lyz: 7, lyzk: 2.5, pack: { g: 30 }, al: [], check: true }), // zmes, hodnoty ako paprika (fdc 171329)
  listkove_cesto: f("Lístkové cesto", "dairy_eggs", [551, 7.3, 45.1, 0.7, 38.1, 9.6, 1.5, 0.62], { g: 275, pack: { g: 500 }, al: ["lepok"], check: true }), // fdc 172790
  hrozienka: f("Hrozienka", "pantry", [299, 3.3, 79.3, 65.2, 0.2, 0.1, 4.5, 0.07], { lyz: 10, lyzk: 3.5, pack: { g: 100 }, al: ["siricitany"], check: true }), // fdc 168165
  skoricovy_cukor: f("Škoricový cukor", "pantry", [387, 0, 100, 99.8, 0, 0, 0, 0], { g: 20, lyz: 12, lyzk: 4, pack: { g: 20 }, al: [] }), // ako cukor; 1 balenie 20 g
  marhule: f("Marhule", "produce", [48, 1.4, 11.1, 9.2, 0.4, 0, 2, 0], { g: 40, loose: true, al: [] }), // fdc 171697
  pazitka: f("Pažítka", "produce", [30, 3.3, 4.3, 1.9, 0.7, 0.1, 2.5, 0.01], { lyz: 3, lyzk: 1, pack: { g: 25 }, al: [] }), // fdc 169994
  klincek: f("Klinčeky", "pantry", [274, 6, 65.5, 2.4, 13, 4, 33.9, 0.69], { g: 0.1, lyzk: 2.1, pack: { g: 20 }, al: [] }), // fdc 171321
  ryza_varena: f("Varená ryža", "pantry", [130, 2.7, 28.2, 0.1, 0.3, 0.1, 0.4, 0], { lyz: 15, lyzk: 5, pack: { g: 1000 }, al: [] }), // fdc 168878 (kupuje sa suchá ryža)
  paprika_udena: f("Údená paprika", "pantry", [282, 14.1, 54, 10.3, 12.9, 2.1, 34.9, 0.17], { lyz: 7, lyzk: 2.5, pack: { g: 50 }, al: [] }), // fdc 171329
  // ---------------------------------------------------- recepty overené metódou „kotva“ (15. 11. 2026), USDA SR Legacy
  bobkovy_list: f("Bobkový list", "pantry", [313, 7.6, 75, 0, 8.4, 2.3, 26.3, 0.06], { g: 0.2, pack: { g: 10 }, al: [] }), // fdc 170917
  nove_korenie: f("Nové korenie", "pantry", [263, 6.1, 72.1, 0, 8.7, 2.5, 21.6, 0.19], { g: 0.1, lyzk: 2, pack: { g: 20 }, al: [] }), // fdc 171315
  korenie_cele: f("Čierne korenie celé", "pantry", [251, 10.4, 64, 0.6, 3.3, 1.4, 25.3, 0.05], { g: 0.06, lyzk: 3, pack: { g: 30 }, al: [] }), // ako mleté
  skorica: f("Škorica mletá", "pantry", [247, 4, 80.6, 2.2, 1.2, 0.3, 53.1, 0.03], { g: 3, lyz: 8, lyzk: 2.6, pack: { g: 20 }, al: [] }), // fdc 171320
  rimska_rasca: f("Rímska rasca (kmín)", "pantry", [375, 17.8, 44.2, 2.2, 22.3, 1.5, 10.5, 0.42], { lyz: 6, lyzk: 2, pack: { g: 30 }, al: [] }), // fdc 170923
  chilli: f("Chilli mleté", "pantry", [318, 12, 56.6, 10.3, 17.3, 3.3, 27.2, 0.07], { lyz: 5.4, lyzk: 1.8, pack: { g: 30 }, al: [] }), // fdc 170932
  udene: f("Údené bravčové mäso", "meat_fish", [269, 16.5, 0, 0, 22, 7.9, 0, 3.12], { loose: true, al: [] }), // fdc 168288
  klobasa: f("Údená klobása", "meat_fish", [313, 13.3, 1.9, 0, 27.6, 9.7, 0, 2.93], { g: 120, pack: { g: 250 }, al: [], check: true }), // fdc 172939
  huby_susene: f("Sušené huby", "pantry", [296, 9.6, 75.4, 2.2, 1, 0.2, 11.5, 0.03], { pack: { g: 20 }, al: [] }), // fdc 168436
  baklazan: f("Baklažán", "produce", [25, 1, 5.9, 3.5, 0.2, 0, 3, 0.01], { g: 300, loose: true, al: [] }), // fdc 169228
  pretlak: f("Paradajkový pretlak", "pantry", [82, 4.3, 18.9, 12.2, 0.5, 0.1, 4.1, 0.15], { lyz: 16, lyzk: 5.5, pack: { g: 70 }, al: [] }), // fdc 170459
  paradajky_kraj: f("Krájané paradajky (konzerva)", "pantry", [16, 0.8, 3.5, 2.5, 0.2, 0, 1.9, 0.29], { pack: { g: 400 }, al: [] }), // fdc 170051
  fazula: f("Červená fazuľa (konzerva)", "pantry", [124, 8, 21.5, 3.8, 1.1, 0.2, 5.5, 0.58], { g: 240, pack: { ks: 1 }, al: [] }), // fdc 174285, scedená
  // ---------------------------------------------------- doplnené pre knihu (22. 11.) – hodnoty USDA FoodData Central, orientačne
  kakaove_maslo: f("Kakaové maslo", "pantry", [884, 0, 0, 0, 100, 60, 0, 0], { pack: { g: 100 }, al: [], check: true }), // fdc 171025
  cokolada_horka: f("Horká čokoláda", "pantry", [546, 4.9, 61, 48, 31, 18.5, 7, 0.03], { pack: { g: 100 }, al: ["soja", "mlieko"], check: true }),
  cokolada_biela: f("Biela čokoláda", "pantry", [539, 5.9, 59, 59, 32, 19.4, 0.2, 0.2], { pack: { g: 100 }, al: ["mlieko", "soja"], check: true }),
  cokolada_mliecna: f("Mliečna čokoláda", "pantry", [535, 7.7, 59.4, 51.5, 29.7, 18.5, 3.4, 0.2], { pack: { g: 100 }, al: ["mlieko", "soja"], check: true }),
  rum: f("Rum", "pantry", [231, 0, 0, 0, 0, 0, 0, 0], { lyz: 14, lyzk: 5, dens: 0.94, pack: { ml: 500 }, al: [] }),
  amaretto: f("Amaretto", "pantry", [310, 0, 46, 46, 0, 0, 0, 0], { lyz: 16, lyzk: 5, dens: 1.1, pack: { ml: 700 }, al: [], check: true }),
  brandy: f("Brandy / koňak", "pantry", [231, 0, 0, 0, 0, 0, 0, 0], { lyz: 14, lyzk: 5, dens: 0.95, pack: { ml: 500 }, al: [] }),
  ceresnovica: f("Čerešňovica", "pantry", [231, 0, 0, 0, 0, 0, 0, 0], { lyz: 14, lyzk: 5, dens: 0.95, pack: { ml: 500 }, al: [] }),
  liker: f("Ovocný likér", "pantry", [300, 0, 35, 35, 0, 0, 0, 0], { lyz: 16, lyzk: 5, dens: 1.1, pack: { ml: 500 }, al: [], check: true }),
  vajecny_liker: f("Vaječný likér", "pantry", [290, 4, 30, 28, 10, 6, 0, 0.1], { lyz: 16, lyzk: 5, dens: 1.05, pack: { ml: 500 }, al: ["vajcia", "mlieko"], check: true }),
  pivo: f("Pivo svetlé", "pantry", [43, 0.5, 3.6, 0, 0, 0, 0, 0.01], { pack: { ml: 500 }, al: ["lepok"] }),
  vino_biele: f("Biele víno", "pantry", [82, 0.1, 2.6, 1, 0, 0, 0, 0.01], { dens: 0.99, pack: { ml: 750 }, al: ["siricitany"] }), // fdc 174834
  vino_cervene: f("Červené víno", "pantry", [85, 0.1, 2.6, 0.6, 0, 0, 0, 0.01], { dens: 0.99, pack: { ml: 750 }, al: ["siricitany"] }),
  mascarpone: f("Mascarpone", "dairy_eggs", [429, 4.6, 4.8, 4, 44, 30, 0, 0.1], { lyz: 15, pack: { g: 250 }, al: ["mlieko"] }),
  ricotta: f("Ricotta", "dairy_eggs", [174, 11.3, 3, 0.3, 13, 8.3, 0, 0.21], { pack: { g: 250 }, al: ["mlieko"] }),
  creme_fraiche: f("Crème fraîche", "dairy_eggs", [292, 2.4, 2.7, 2.7, 30, 19, 0, 0.08], { pack: { g: 200 }, al: ["mlieko"] }),
  cmar: f("Cmar (podmaslie)", "dairy_eggs", [40, 3.3, 4.8, 4.8, 0.9, 0.5, 0, 0.26], { dens: 1.03, pack: { ml: 500 }, al: ["mlieko"] }),
  kefir: f("Kefír", "dairy_eggs", [52, 3.5, 4.5, 4.5, 2, 1.3, 0, 0.1], { dens: 1.03, pack: { ml: 500 }, al: ["mlieko"] }),
  jogurt_biely: f("Biely jogurt", "dairy_eggs", [61, 3.5, 4.7, 4.7, 3.3, 2.1, 0, 0.12], { lyz: 15, pack: { g: 150 }, al: ["mlieko"] }),
  jogurt_grecky: f("Grécky jogurt", "dairy_eggs", [97, 9, 4, 4, 5, 3.3, 0, 0.1], { lyz: 15, pack: { g: 150 }, al: ["mlieko"] }),
  bielok: f("Vaječný bielok", "dairy_eggs", [52, 10.9, 0.7, 0.7, 0.2, 0, 0, 0.42], { g: 33, dens: 1.04, al: ["vajcia"] }),
  slahacka_prasok: f("Šľahačka v prášku", "pantry", [600, 6, 50, 40, 42, 40, 0, 0.3], { pack: { g: 40 }, al: ["mlieko"], check: true }),
  stuzovac: f("Stužovač šľahačky", "pantry", [380, 0, 95, 30, 0, 0, 0, 0.5], { pack: { g: 10 }, al: [], check: true }),
  vanilkova_omacka: f("Vanilková omáčka", "dairy_eggs", [110, 3, 18, 15, 3, 2, 0, 0.15], { pack: { ml: 500 }, al: ["mlieko"], check: true }),
  karamelova_omacka: f("Karamelová omáčka", "pantry", [400, 2, 70, 60, 12, 8, 0, 0.6], { lyz: 20, pack: { g: 250 }, al: ["mlieko"], check: true }),
  ovocie: f("Ovocie", "produce", [50, 0.8, 12, 9, 0.3, 0, 2, 0], { g: 150, pack: { g: 400 }, loose: true, al: [] }),
  jahody: f("Jahody", "produce", [32, 0.7, 7.7, 4.9, 0.3, 0, 2, 0], { g: 15, pack: { g: 250 }, al: [] }),
  maliny: f("Maliny", "produce", [52, 1.2, 11.9, 4.4, 0.7, 0, 6.5, 0], { pack: { g: 125 }, al: [] }),
  ostruziny: f("Ostružiny", "produce", [43, 1.4, 9.6, 4.9, 0.5, 0, 5.3, 0], { pack: { g: 125 }, al: [] }),
  visne: f("Višne", "produce", [50, 1, 12.2, 8.5, 0.3, 0.1, 1.6, 0], { g: 5, loose: true, al: [] }), // fdc 173954
  ceresne: f("Čerešne", "produce", [63, 1.1, 16, 12.8, 0.2, 0, 2.1, 0], { g: 8, loose: true, al: [] }),
  slivky: f("Slivky", "produce", [46, 0.7, 11.4, 9.9, 0.3, 0, 1.4, 0], { g: 30, loose: true, al: [] }),
  susene_slivky: f("Sušené slivky", "pantry", [240, 2.2, 63.9, 38.1, 0.4, 0, 7.1, 0.01], { pack: { g: 200 }, al: ["siricitany"], check: true }),
  hrusky: f("Hrušky", "produce", [57, 0.4, 15.2, 9.8, 0.1, 0, 3.1, 0], { g: 180, loose: true, al: [] }),
  hrusky_kompot: f("Hrušky v kompóte", "pantry", [74, 0.2, 19, 17, 0.1, 0, 1.6, 0.01], { g: 80, pack: { g: 410 }, al: [] }),
  banan: f("Banán", "produce", [89, 1.1, 22.8, 12.2, 0.3, 0.1, 2.6, 0], { g: 120, loose: true, al: [] }),
  kiwi: f("Kiwi", "produce", [61, 1.1, 14.7, 9, 0.5, 0, 3, 0], { g: 75, al: [] }),
  figy: f("Figy", "produce", [74, 0.8, 19.2, 16.3, 0.3, 0.1, 2.9, 0], { g: 50, al: [] }),
  mango: f("Mango", "produce", [60, 0.8, 15, 13.7, 0.4, 0.1, 1.6, 0], { g: 300, al: [] }),
  maracuja: f("Maracuja (dužina)", "produce", [97, 2.2, 23.4, 11.2, 0.7, 0.1, 10.4, 0.07], { g: 18, al: [] }),
  pomaranc: f("Pomaranč", "produce", [47, 0.9, 11.8, 9.4, 0.1, 0, 2.4, 0], { g: 180, dens: 1.04, al: [] }),
  limetka: f("Limetka", "produce", [30, 0.7, 10.5, 1.7, 0.2, 0, 2.8, 0], { g: 65, al: [] }),
  mandarinky_kompot: f("Mandarínky v kompóte", "pantry", [61, 0.5, 16, 15, 0, 0, 0.7, 0.01], { pack: { g: 312 }, al: [] }),
  rebarbora: f("Rebarbora", "produce", [21, 0.9, 4.5, 1.1, 0.2, 0.1, 1.8, 0.01], { loose: true, al: [] }),
  tekvicove_pyre: f("Tekvicové pyré", "produce", [34, 1.1, 8.1, 3.3, 0.3, 0.1, 2.9, 0.01], { al: [] }),
  gastanove_pyre: f("Gaštanové pyré (sladené)", "pantry", [240, 1.5, 55, 40, 1, 0.2, 4, 0.05], { pack: { g: 435 }, al: [], check: true }),
  pomarancova_kora: f("Pomarančová kôra", "produce", [97, 1.5, 25, 0, 0.2, 0, 10.6, 0.01], { g: 6, lyz: 6, lyzk: 2, al: [] }),
  kandizovana_kora: f("Kandizovaná kôra", "pantry", [322, 0.3, 82, 80, 0.1, 0, 1.6, 0.2], { lyz: 12, lyzk: 4, pack: { g: 100 }, al: ["siricitany"], check: true }),
  zazvor: f("Zázvor čerstvý", "produce", [80, 1.8, 17.8, 1.7, 0.8, 0.2, 2, 0.03], { lyzk: 2, al: [] }),
  zazvor_kandizovany: f("Kandizovaný zázvor", "pantry", [350, 0.1, 90, 70, 0.2, 0, 1, 0.02], { lyzk: 4, pack: { g: 100 }, al: [], check: true }),
  mata: f("Mäta čerstvá", "produce", [44, 3.3, 8.4, 0, 0.7, 0.2, 6.8, 0.08], { g: 20, al: [] }),
  bazalka: f("Bazalka čerstvá", "produce", [23, 3.2, 2.7, 0.3, 0.6, 0, 1.6, 0.01], { g: 20, al: [] }),
  rozmarin: f("Rozmarín čerstvý", "produce", [131, 3.3, 20.7, 0, 5.9, 2.8, 14.1, 0.07], { g: 1, al: [] }),
  jedle_kvety: f("Jedlé kvety", "produce", [20, 1, 4, 1, 0, 0, 1, 0], { al: [], check: true }),
  skrob: f("Kukuričný / zemiakový škrob", "pantry", [381, 0.3, 91, 0, 0.1, 0, 0.9, 0.02], { lyz: 10, lyzk: 3, pack: { g: 200 }, al: [] }),
  puding: f("Vanilkový pudingový prášok", "pantry", [350, 0.3, 86, 1, 0.1, 0, 0, 0.3], { lyz: 10, lyzk: 3, pack: { g: 37 }, al: [], check: true }),
  zelatina: f("Želatína", "pantry", [335, 85.6, 0, 0, 0.1, 0, 0, 0.5], { g: 2, lyz: 10, lyzk: 3, pack: { g: 20 }, al: [] }),
  zelatina_platky: f("Plátková želatína", "pantry", [335, 85.6, 0, 0, 0.1, 0, 0, 0.5], { g: 2, al: [] }),
  tortove_zele: f("Tortové želé", "pantry", [380, 0, 94, 70, 0, 0, 0, 0.3], { pack: { g: 10 }, al: [], check: true }),
  kokos: f("Strúhaný kokos", "pantry", [660, 6.9, 23.7, 7.4, 64.5, 57, 16.3, 0.09], { lyz: 6, lyzk: 2, dens: 0.35, pack: { g: 100 }, al: [] }),
  kokosovy_olej: f("Kokosový olej", "pantry", [892, 0, 0, 0, 99, 82, 0, 0], { lyz: 13, lyzk: 4.5, pack: { g: 400 }, al: [] }),
  piskoty: f("Cukrárske piškóty", "pantry", [386, 8.5, 79, 40, 3.5, 1.2, 1, 0.3], { g: 6, pack: { g: 120 }, al: ["lepok", "vajcia"], check: true }),
  oblatky: f("Oblátky", "pantry", [480, 6, 65, 30, 22, 12, 1.5, 0.3], { g: 20, pack: { g: 175 }, al: ["lepok", "mlieko", "soja"], check: true }),
  linecke_susienky: f("Linecké sušienky", "pantry", [500, 6, 62, 25, 25, 15, 2, 0.3], { g: 10, al: ["lepok", "mlieko"], check: true }),
  lotus_natierka: f("Nátierka Lotus", "pantry", [584, 2.7, 57, 37, 38, 9, 1, 0.6], { lyz: 18, pack: { g: 400 }, al: ["lepok", "soja"], check: true }),
  toastovy_chlieb: f("Toastový chlieb", "bakery", [265, 9, 49, 5, 3.2, 0.7, 2.7, 1.2], { g: 25, pack: { g: 500 }, al: ["lepok"], check: true }),
  instantna_kava: f("Instantná káva", "pantry", [353, 12.2, 75.4, 0, 0.5, 0.2, 0, 0.09], { lyz: 5, lyzk: 2, pack: { g: 100 }, al: [] }),
  kava: f("Káva (espresso)", "pantry", [9, 0.1, 1.7, 0, 0.2, 0.1, 0, 0.04], { g: 30, al: [] }),
  matcha: f("Matcha", "pantry", [324, 30, 39, 0, 5, 1, 38, 0.01], { lyz: 6, lyzk: 2, pack: { g: 30 }, al: [] }),
  mak: f("Mak", "pantry", [525, 18, 28, 3, 41.6, 4.5, 19.5, 0.07], { lyz: 9, lyzk: 3, pack: { g: 200 }, al: [] }),
  ovsene_vlocky: f("Ovsené vločky", "pantry", [379, 13.2, 67.7, 1, 6.5, 1.1, 10.1, 0.01], { lyz: 8, lyzk: 3, dens: 0.4, pack: { g: 500 }, al: ["lepok"] }),
  pseno: f("Pšeno", "pantry", [378, 11, 73, 0, 4.2, 0.7, 8.5, 0.01], { lyz: 12, lyzk: 4, pack: { g: 500 }, al: [] }), // fdc 169702 (millet)
  vianocka: f("Vianočka", "bakery", [330, 8, 55, 15, 8.5, 4.5, 2, 0.8], { g: 500, al: ["lepok", "vajcia", "mlieko"], check: true }),
  zmrzlina: f("Smotanová zmrzlina", "frozen", [207, 3.5, 23.6, 21, 11, 6.8, 0.7, 0.2], { lyz: 15, al: ["mlieko"], check: true }), // fdc 167575 (vanilla ice cream)
  krupica: f("Detská krupica", "pantry", [360, 12.7, 72.8, 0.4, 1.1, 0.2, 3.9, 0], { lyz: 10, lyzk: 3, pack: { g: 500 }, al: ["lepok"] }),
  muka_celozrnna: f("Celozrnná múka", "pantry", [340, 13.2, 72, 0.4, 2.5, 0.4, 10.7, 0.01], { lyz: 10, lyzk: 3, pack: { g: 1000 }, al: ["lepok"] }),
  muka_spaldova: f("Špaldová múka", "pantry", [338, 14.6, 70, 6.8, 2.4, 0.4, 10.7, 0.02], { lyz: 10, lyzk: 3, pack: { g: 1000 }, al: ["lepok"] }),
  lieskove_oriesky: f("Lieskové oriešky", "pantry", [628, 15, 16.7, 4.3, 60.8, 4.5, 9.7, 0], { lyz: 8, lyzk: 3, pack: { g: 100 }, al: ["orechy"] }), // fdc 170581
  cokoladovy_topping: f("Čokoládový topping", "pantry", [279, 2.2, 63, 52, 1.1, 0.5, 2.8, 0.1], { lyz: 20, lyzk: 7, pack: { g: 200 }, al: [], check: true }), // fdc 168827 (čokoládový sirup)
  mandle: f("Mandle", "pantry", [579, 21.2, 21.6, 4.4, 49.9, 3.8, 12.5, 0], { lyz: 8, lyzk: 3, pack: { g: 100 }, al: ["orechy"] }),
  mandlovy_napoj: f("Mandľový nápoj", "dairy_eggs", [13, 0.4, 0.1, 0.1, 1.1, 0.1, 0.2, 0.13], { dens: 1.01, pack: { ml: 1000 }, al: ["orechy"], check: true }), // nesladený, priemer výrobkov
  pistacie: f("Pistácie", "pantry", [560, 20.2, 27.2, 7.7, 45.3, 5.9, 10.6, 0.01], { lyz: 9, lyzk: 3, pack: { g: 100 }, al: ["orechy"] }),
  pistaciova_pasta: f("Pistáciová pasta", "pantry", [600, 20, 20, 7, 50, 6, 10, 0.01], { lyz: 16, pack: { g: 200 }, al: ["orechy"], check: true }),
  marcipan: f("Marcipán", "pantry", [444, 6.7, 61, 53, 20, 1.6, 4.6, 0.02], { pack: { g: 200 }, al: ["orechy"], check: true }),
  arasidy: f("Arašidy", "pantry", [567, 25.8, 16.1, 4, 49.2, 6.3, 8.5, 0.02], { lyz: 9, pack: { g: 150 }, al: ["arasidy"] }),
  arasidove_maslo: f("Arašidové maslo", "pantry", [588, 25, 20, 9, 50, 10, 6, 1.1], { lyz: 16, lyzk: 5, pack: { g: 340 }, al: ["arasidy"] }),
  semienka: f("Semienka (zmes)", "pantry", [570, 20, 20, 2, 48, 6, 10, 0.02], { lyz: 9, pack: { g: 200 }, al: ["sezam"], check: true }),
  javorovy_sirup: f("Javorový sirup", "pantry", [260, 0, 67, 60, 0.1, 0, 0, 0.02], { lyz: 20, lyzk: 7, dens: 1.32, pack: { ml: 250 }, al: [] }),
  sirup: f("Ovocný sirup", "pantry", [270, 0, 68, 65, 0, 0, 0, 0.02], { lyz: 20, lyzk: 7, dens: 1.3, pack: { ml: 500 }, al: [], check: true }),
  melasa: f("Melasa", "pantry", [290, 0, 74.7, 74.7, 0.1, 0, 0, 0.1], { lyz: 20, lyzk: 7, dens: 1.4, al: [] }),
  karamelky: f("Karamelky", "pantry", [382, 4.6, 77, 65, 8.1, 6, 0, 0.6], { g: 8, al: ["mlieko"], check: true }),
  fondan: f("Fondán", "pantry", [380, 0, 95, 90, 0, 0, 0, 0], { g: 250, pack: { g: 250 }, al: [], check: true }),
  cukrove_zdobenie: f("Cukrové zdobenie", "pantry", [390, 0, 98, 90, 0.5, 0.3, 0, 0], { pack: { g: 40 }, lyzk: 4, al: [], check: true }),
  farbivo: f("Potravinárske farbivo", "pantry", [0, 0, 0, 0, 0, 0, 0, 0], { lyzk: 5, al: [], check: true }),
  aroma: f("Aróma (rumová, punčová)", "pantry", [0, 0, 0, 0, 0, 0, 0, 0], { lyzk: 5, al: [], check: true }),
  mandlovy_extrakt: f("Mandľový extrakt", "pantry", [0, 0, 0, 0, 0, 0, 0, 0], { lyzk: 5, al: ["orechy"], check: true }),
  voda_pomarancove_kvety: f("Voda z pomarančových kvetov", "pantry", [0, 0, 0, 0, 0, 0, 0, 0], { al: [] }),
  kyselina_citronova: f("Kyselina citrónová", "pantry", [0, 0, 0, 0, 0, 0, 0, 0], { lyzk: 4, al: [] }),
  kardamon: f("Kardamón", "pantry", [311, 10.8, 68.5, 0, 6.7, 0.7, 28, 0.04], { g: 0.2, lyzk: 2, al: [] }),
  badian: f("Badián", "pantry", [337, 17.6, 50, 0, 15.9, 0.6, 14.6, 0.04], { g: 0.5, lyzk: 2, al: [] }),
  aniz: f("Aníz mletý", "pantry", [337, 17.6, 50, 0, 15.9, 0.6, 14.6, 0.04], { lyzk: 2, al: [] }),
  zazvor_mlety: f("Zázvor mletý", "pantry", [335, 9, 71.6, 3.4, 4.2, 2.6, 14.1, 0.07], { lyz: 6, lyzk: 2, al: [] }),
  pernikove_korenie: f("Perníkové korenie", "pantry", [300, 5, 70, 3, 4, 1, 25, 0.1], { lyzk: 2.5, pack: { g: 20 }, al: [], check: true }),
  tymian: f("Tymian sušený", "pantry", [276, 9.1, 63.9, 1.7, 7.4, 2.7, 37, 0.14], { lyzk: 1, al: [] }),
  bazalka_susena: f("Bazalka sušená", "pantry", [233, 23, 47.8, 1.7, 4, 2.2, 37.7, 0.19], { lyzk: 1, al: [] }),
  kecup: f("Kečup", "pantry", [101, 1, 27, 22, 0.1, 0, 0.3, 2.3], { lyz: 17, pack: { g: 500 }, al: [], check: true }),
  kacica: f("Kačica celá", "meat_fish", [337, 19, 0, 0, 28.4, 9.7, 0, 0.15], { g: 2500, edible: 0.6, al: [] }),
  kacacie_prsia: f("Kačacie prsia", "meat_fish", [337, 19, 0, 0, 28.4, 9.7, 0, 0.15], { g: 350, edible: 0.95, loose: true, al: [] }), // hodnoty celej kačice s kožou
  kacacie_stehno: f("Kačacie stehno", "meat_fish", [337, 19, 0, 0, 28.4, 9.7, 0, 0.15], { g: 300, edible: 0.7, loose: true, al: [] }), // hodnoty celej kačice s kožou
  zaprazka: f("Tmavá zápražka", "pantry", [480, 6, 50, 1, 28, 18, 2, 0.1], { al: ["lepok"], made: true }), // pokyn majiteľa 17. 12.: robí sa doma, do nákupu nejde (ani múka namiesto nej)
  sojove_tycinky: f("Sójové tyčinky", "pantry", [400, 10, 60, 20, 12, 6, 3, 1], { g: 10, al: ["soja", "lepok"], check: true }),
  /* Polievky – dávka 1 (USDA FoodData Central, SR Legacy; kód fdc v poznámke). */
  hovadzie_kosti: f("Hovädzia polievková zmes s kosťou", "meat_fish", [180, 19, 0, 0, 11.4, 4.5, 0, 0.17], { loose: true, edible: 0.5, al: [] }), // fdc 169597 (predné), jedlý podiel odhad
  morcacie_kosti: f("Morčacie diely na polievku", "meat_fish", [197, 20, 0, 0, 12.6, 3.4, 0, 0.17], { loose: true, edible: 0.5, al: [] }), // fdc 172852 (krídla s kožou)
  drzky: f("Hovädzie držky varené", "meat_fish", [94, 11.7, 2, 0, 4.1, 1.4, 0, 0.17], { pack: { g: 500 }, al: [] }), // fdc 168635
  kapor: f("Kapor", "meat_fish", [127, 17.8, 0, 0, 5.6, 1.1, 0, 0.12], { loose: true, edible: 0.6, al: ["ryby"] }), // fdc 175122
  krevety: f("Krevety varené lúpané", "frozen", [99, 24, 0.2, 0, 0.3, 0.1, 0, 0.28], { g: 12, pack: { g: 200 }, al: ["korysovce"] }), // fdc 175180
  karfiol: f("Karfiol", "produce", [25, 1.9, 5, 1.9, 0.3, 0.1, 2, 0.08], { g: 600, pack: { ks: 1 }, al: [] }), // fdc 169986
  por: f("Pór", "produce", [61, 1.5, 14.2, 3.9, 0.3, 0, 1.8, 0.05], { g: 200, pack: { ks: 1 }, al: [] }), // fdc 169246
  kalerab: f("Kaleráb", "produce", [27, 1.7, 6.2, 2.6, 0.1, 0, 3.6, 0.05], { g: 300, pack: { ks: 1 }, al: [] }), // fdc 169205
  fenikel: f("Fenikel", "produce", [31, 1.2, 7.3, 3.9, 0.2, 0.1, 3.1, 0.13], { g: 250, pack: { ks: 1 }, al: [] }), // fdc 169385
  batat: f("Batat", "produce", [86, 1.6, 20.1, 4.2, 0.1, 0, 3, 0.14], { g: 300, loose: true, al: [] }), // fdc 168482
  tekvica: f("Tekvica Hokkaido", "produce", [26, 1, 6.5, 2.8, 0.1, 0.1, 0.5, 0], { g: 1000, pack: { ks: 1 }, al: [] }), // fdc 168448
  spenat: f("Špenát mladý", "produce", [23, 2.9, 3.6, 0.4, 0.4, 0.1, 2.2, 0.2], { pack: { g: 125 }, al: [] }), // fdc 168462
  hliva: f("Hliva ustricová", "produce", [33, 3.3, 6.1, 1.1, 0.4, 0.1, 2.3, 0.05], { pack: { g: 200 }, al: [] }), // fdc 168580
  cibulka_jarna: f("Jarná cibuľka", "produce", [32, 1.8, 7.3, 2.3, 0.2, 0, 2.6, 0.04], { g: 15, pack: { ks: 1 }, al: [] }), // fdc 170005
  kukurica: f("Sterilizovaná kukurica", "pantry", [67, 2.3, 14.3, 4.5, 0.9, 0.1, 1.7, 0.5], { lyz: 15, pack: { g: 340 }, al: [] }), // fdc 168559 (scedená)
  fazula_biela: f("Biela fazuľa suchá", "pantry", [333, 23.4, 60.3, 2.1, 0.9, 0.2, 15.2, 0.04], { pack: { g: 500 }, al: [] }), // fdc 175200
  hrstkova_zmes: f("Hŕstková zmes (strukoviny a obilniny)", "pantry", [340, 20, 58, 3, 1.5, 0.3, 14, 0.03], { pack: { g: 500 }, al: ["lepok"], check: true }), // zmes, odhad podľa strukovín a krúp
  rezance: f("Polievkové rezance", "pantry", [384, 14.2, 71.3, 1.9, 4.4, 0.9, 3.3, 0.05], { pack: { g: 250 }, al: ["lepok", "vajcia"], check: true }), // fdc 169731 (vaječné)
  bageta: f("Bageta", "bakery", [272, 10.8, 51.9, 4.3, 2.4, 0.5, 2.2, 1.5], { g: 250, pack: { ks: 1 }, al: ["lepok"], check: true }), // fdc 172670
  krutony: f("Krutóny", "bakery", [407, 11.9, 73.5, 0, 6.6, 1.5, 5.1, 1.75], { pack: { g: 100 }, al: ["lepok"], check: true }), // fdc 174943
  smotana_ovsena: f("Ovsená smotana na varenie", "dairy_eggs", [150, 1, 6, 1, 13, 1.2, 0.5, 0.1], { pack: { ml: 200 }, al: ["lepok"], check: true }), // podľa obalu bežných výrobkov
  sezam: f("Sezam", "pantry", [573, 17.7, 23.4, 0.3, 49.7, 7, 11.8, 0.03], { lyz: 9, lyzk: 3, pack: { g: 100 }, al: ["sezam"] }), // fdc 170150
  kurkuma: f("Kurkuma mletá", "pantry", [312, 9.7, 67.1, 3.2, 3.3, 1.8, 22.7, 0.07], { lyz: 7, lyzk: 3, pack: { g: 30 }, al: [] }), // fdc 172231
  paprika_stiplava: f("Mletá štipľavá paprika", "pantry", [282, 14.1, 54, 10.3, 12.9, 2.1, 34.9, 0.17], { lyz: 7, lyzk: 2.5, pack: { g: 50 }, al: [] }), // ako sladká, fdc 171329
  cesnak_suseny: f("Sušený cesnak", "pantry", [331, 16.6, 72.7, 2.4, 0.7, 0.2, 9, 0.15], { lyz: 9, lyzk: 3, pack: { g: 30 }, al: [] }), // fdc 171325
  /* Polievky – dávka 2 (USDA FoodData Central, SR Legacy). */
  slepica: f("Sliepka", "meat_fish", [258, 17.5, 0, 0, 20.3, 5.8, 0, 0.18], { g: 1800, loose: true, edible: 0.65, al: [] }), // fdc 172375 (mäso s kožou)
  kuracie_droby: f("Kuracie drobky a krídla", "meat_fish", [124, 17.9, 1.8, 0, 4.5, 1.3, 0, 0.19], { loose: true, edible: 0.8, al: [] }), // fdc 171092 (drobky)
  kuracia_pecen: f("Kuracia pečeň", "meat_fish", [119, 16.9, 0.7, 0, 4.8, 1.6, 0, 0.18], { pack: { g: 500 }, al: [] }), // fdc 171060
  korenova_zelenina: f("Koreňová zelenina (mrkva, zeler, petržlen)", "produce", [40, 1.2, 9, 4, 0.3, 0.1, 3, 0.1], { loose: true, al: ["zeler"] }), // zmes, priemer fdc 170393/169988/170417
  hrasok_mrazeny: f("Mrazený hrášok", "frozen", [77, 5.2, 13.6, 4.9, 0.4, 0.1, 4.5, 0.27], { pack: { g: 450 }, al: [] }), // fdc 170101
  hrach_suchy: f("Suchý lúpaný hrach", "pantry", [341, 24.6, 60.4, 8, 1.2, 0.2, 25.5, 0.04], { pack: { g: 500 }, al: [] }), // fdc 172428
  fazulka: f("Zelená fazuľka", "frozen", [31, 1.8, 7, 3.3, 0.2, 0, 2.7, 0.02], { pack: { g: 450 }, al: [] }), // fdc 169961
  huby_lesne: f("Lesné huby čerstvé", "produce", [22, 2.5, 4.3, 1.7, 0.1, 0, 0.6, 0.01], { loose: true, al: [] }), // fdc 169249 (hnedé huby), lesné podobne
  cedar: f("Čedar", "dairy_eggs", [403, 22.9, 3.1, 0.5, 33.3, 18.9, 0, 1.63], { pack: { g: 200 }, al: ["mlieko"] }), // fdc 173414
  /* Polievky – dávka 3 (USDA FoodData Central, SR Legacy; zmesi a výrobky odhadom podľa obalu, check). */
  kralik: f("Králik", "meat_fish", [136, 20, 0, 0, 5.6, 1.7, 0, 0.1], { loose: true, edible: 0.7, al: [] }), // fdc 174348
  morcacie_stehno: f("Morčacie stehno", "meat_fish", [144, 19.5, 0, 0, 7.4, 2.2, 0, 0.19], { loose: true, edible: 0.75, al: [] }), // fdc 171505
  bravcove_s_kostou: f("Bravčové s kosťou (bok, koleno, chvost)", "meat_fish", [260, 16, 0, 0, 22, 8, 0, 0.15], { loose: true, edible: 0.6, al: [] }), // odhad fdc 167812/168250
  losos_udeny: f("Údený losos", "meat_fish", [117, 18.3, 0, 0, 4.3, 0.9, 0, 1.96], { pack: { g: 100 }, al: ["ryby"] }), // fdc 173686
  pstruh: f("Pstruh dúhový", "meat_fish", [141, 19.9, 0, 0, 6.2, 1.8, 0, 0.13], { loose: true, edible: 0.6, al: ["ryby"] }), // fdc 175154
  morske_plody: f("Morské plody (zmes)", "frozen", [80, 15, 2, 0, 1.5, 0.3, 0, 0.8], { pack: { g: 400 }, al: ["makkyse", "korysovce"], check: true }), // zmes, odhad
  sunka_serrano: f("Šunka Serrano", "meat_fish", [241, 31, 0, 0, 13, 4.5, 0, 5.5], { pack: { g: 100 }, al: [] }), // podľa obalu
  tofu: f("Tofu", "dairy_eggs", [144, 15.8, 2.8, 0.6, 8.7, 1.3, 2.3, 0.04], { pack: { g: 180 }, al: ["soja"], check: true }), // fdc 172475
  veganske_gulocky: f("Vegánske guľôčky", "frozen", [200, 15, 12, 2, 10, 1, 4, 1.4], { pack: { g: 200 }, al: ["soja", "lepok"], check: true }), // podľa obalu
  cicer: f("Cícer suchý", "pantry", [378, 20.5, 63, 10.7, 6, 0.6, 12.2, 0.06], { pack: { g: 500 }, al: [] }), // fdc 173756
  cicer_vareny: f("Cícer varený", "pantry", [164, 8.9, 27.4, 4.8, 2.6, 0.3, 7.6, 0.02], { pack: { g: 400 }, al: [] }), // fdc 173757
  fazula_biela_konz: f("Biela fazuľa (konzerva)", "pantry", [114, 7.3, 21, 0.3, 0.3, 0.1, 4.8, 0.01], { pack: { g: 400 }, al: [] }), // fdc 175202
  bulgur: f("Bulgur", "pantry", [342, 12.3, 75.9, 0.4, 1.3, 0.2, 12.5, 0.04], { pack: { g: 500 }, al: ["lepok"] }), // fdc 170285
  zavarka: f("Smažená závarka do polievky", "pantry", [480, 9, 60, 1, 23, 3, 3, 1.5], { pack: { g: 200 }, al: ["lepok", "vajcia"], check: true }), // podľa obalu
  vegeta: f("Vegeta (zeleninové korenie)", "pantry", [150, 10, 21, 13, 0.6, 0.2, 1, 56], { lyz: 15, lyzk: 5, pack: { g: 250 }, al: ["zeler"], check: true }), // približne podľa obalu (soľ, zelenina, glutaman; check)
  bujon: f("Bujón (kocka)", "pantry", [250, 10, 20, 5, 15, 7, 0, 55], { g: 10, pack: { ks: 6 }, al: ["zeler"], check: true }), // podľa obalu
  sojova_omacka: f("Sójová omáčka", "pantry", [53, 8.1, 4.9, 0.4, 0.6, 0.1, 0.8, 14.5], { lyz: 16, lyzk: 5, dens: 1.1, pack: { ml: 150 }, al: ["soja", "lepok"], check: true }), // fdc 174277
  kari_pasta: f("Kari pasta červená", "pantry", [130, 3, 15, 5, 7, 1, 4, 6], { lyz: 15, lyzk: 5, pack: { g: 100 }, al: ["korysovce"], check: true }), // podľa obalu (krevetová pasta)
  balsamico: f("Balzamikový ocot", "pantry", [88, 0.5, 17, 15, 0, 0, 0, 0.06], { lyz: 16, lyzk: 5, pack: { ml: 250 }, al: ["siricitany"] }), // fdc 172241
  chren: f("Chren strúhaný", "pantry", [48, 1.2, 11.3, 8, 0.7, 0.1, 3.3, 0.8], { lyz: 15, lyzk: 5, pack: { g: 200 }, al: [], check: true }), // fdc 168556
  nori: f("Riasa nori", "pantry", [35, 5.8, 5.1, 0.5, 0.3, 0.1, 0.3, 0.12], { g: 3, pack: { ks: 10 }, al: [] }), // fdc 168457
  kozi_syr: f("Kozí syr čerstvý", "dairy_eggs", [264, 18.5, 0.9, 0.9, 21.1, 14.6, 0, 1.15], { pack: { g: 150 }, al: ["mlieko"] }), // fdc 173435
  ementaler: f("Ementál", "dairy_eggs", [380, 27, 5.4, 1.3, 27.8, 17.8, 0, 0.47], { pack: { g: 150 }, al: ["mlieko"] }), // fdc 171249
  syr_plesnivy: f("Plesňový syr", "dairy_eggs", [353, 21.4, 2.3, 0.5, 28.7, 18.7, 0, 3.5], { pack: { g: 150 }, al: ["mlieko"] }), // fdc 172175
  balkansky_syr: f("Balkánsky syr", "dairy_eggs", [264, 14, 4, 4, 21, 15, 0, 2.8], { pack: { g: 200 }, al: ["mlieko"] }), // ako feta
  mozzarella: f("Mozzarella", "dairy_eggs", [280, 27.5, 3.1, 1, 17.1, 10.9, 0, 1.6], { pack: { g: 125 }, al: ["mlieko"] }), // fdc 171244
  brie: f("Brie", "dairy_eggs", [334, 20.8, 0.5, 0.5, 27.7, 17.4, 0, 1.6], { pack: { g: 200 }, al: ["mlieko"] }), // fdc 172174
  zemla: f("Žemľa", "bakery", [277, 9.5, 52, 4, 3.6, 0.8, 2.3, 1.3], { g: 50, pack: { ks: 1 }, al: ["lepok"], check: true }), // fdc 172679
  ciabatta: f("Ciabatta", "bakery", [271, 9, 50, 2, 3.5, 0.6, 2.4, 1.3], { g: 250, pack: { ks: 1 }, al: ["lepok"], check: true }), // podľa obalu
  avokado: f("Avokádo", "produce", [160, 2, 8.5, 0.7, 14.7, 2.1, 6.7, 0.02], { g: 200, al: [] }), // fdc 171705
  redkovka: f("Reďkovka biela", "produce", [18, 0.6, 4.1, 2.5, 0.1, 0, 1.6, 0.05], { g: 400, al: [] }), // fdc 169276 (daikon)
  koriander: f("Koriander čerstvý", "produce", [23, 2.1, 3.7, 0.9, 0.5, 0, 2.8, 0.12], { lyz: 4, pack: { g: 30 }, al: [] }), // fdc 169997
  chilli_paprika: f("Štipľavá paprička", "produce", [40, 1.9, 8.8, 5.3, 0.4, 0, 1.5, 0.02], { g: 10, al: [] }), // fdc 168577
  rukola: f("Rukola", "produce", [25, 2.6, 3.7, 2, 0.7, 0.1, 1.6, 0.07], { pack: { g: 100 }, al: [] }), // fdc 169387
  kel: f("Kel", "produce", [27, 2, 6.1, 2.3, 0.1, 0, 3.1, 0.07], { g: 800, pack: { ks: 1 }, al: [] }), // fdc 169977
  ruzickovy_kel: f("Ružičkový kel", "produce", [43, 3.4, 9, 2.2, 0.3, 0.1, 3.8, 0.06], { g: 15, pack: { g: 500 }, al: [] }), // fdc 170383
  pak_choi: f("Pak choi", "produce", [13, 1.5, 2.2, 1.2, 0.2, 0, 1, 0.16], { g: 150, pack: { ks: 1 }, al: [] }), // fdc 169995
  cvikla: f("Červená repa", "produce", [43, 1.6, 9.6, 6.8, 0.2, 0, 2.8, 0.2], { g: 250, loose: true, al: [] }), // fdc 169145
  sparga: f("Špargľa", "produce", [20, 2.2, 3.9, 1.9, 0.1, 0, 2.1, 0.01], { pack: { g: 500 }, al: [] }), // fdc 168389
  huby: f("Huby (shiitake, shimeji)", "produce", [34, 2.2, 6.8, 2.4, 0.5, 0.1, 2.5, 0.02], { pack: { g: 150 }, al: [] }), // fdc 168434
  slnecnicove_semienka: f("Slnečnicové semienka", "pantry", [584, 20.8, 20, 2.6, 51.5, 4.5, 8.6, 0.02], { lyz: 9, pack: { g: 100 }, al: [] }), // fdc 170562
  dzus_jablkovy: f("Jablková šťava", "pantry", [46, 0.1, 11.3, 9.6, 0.1, 0, 0.2, 0.01], { pack: { ml: 1000 }, al: [] }), // fdc 173933
  kesu: f("Kešu orechy", "pantry", [553, 18.2, 30.2, 5.9, 43.9, 7.8, 3.3, 0.03], { pack: { g: 100 }, al: ["orechy"] }), // fdc 170162
  susene_paradajky: f("Sušené paradajky v oleji", "pantry", [213, 5.1, 23.3, 0, 14.1, 1.9, 5.8, 0.67], { pack: { g: 280 }, al: [] }), // fdc 170458
  smotana_sojova: f("Sójová smotana na varenie", "dairy_eggs", [170, 2.5, 4, 1, 16, 2, 0.5, 0.1], { pack: { ml: 200 }, al: ["soja"], check: true }), // podľa obalu
  tekvicove_semienka: f("Tekvicové semienka", "pantry", [559, 30.2, 10.7, 1.4, 49, 8.7, 6, 0.02], { lyz: 9, pack: { g: 100 }, al: [] }), // fdc 170556
  provensalske_bylinky: f("Provensálske bylinky", "pantry", [265, 9, 64, 4, 5, 2, 38, 0.06], { lyz: 3, lyzk: 1, pack: { g: 20 }, al: [] }), // zmes sušených byliniek, ako oregano
  kari_korenie: f("Karí korenie", "pantry", [325, 14.3, 55.8, 2.8, 14, 2.2, 53.2, 0.13], { lyz: 6, lyzk: 2, pack: { g: 30 }, al: [] }), // fdc 170924
  /* Polievky – dávka 4 (USDA FoodData Central, SR Legacy; výrobky podľa obalu, check). */
  rybia_omacka: f("Rybia omáčka", "pantry", [35, 5.1, 3.6, 3.6, 0, 0, 0, 18.4], { lyz: 18, lyzk: 6, dens: 1.2, pack: { ml: 200 }, al: ["ryby"], check: true }), // fdc 174531
  galangal: f("Galangal", "produce", [80, 1.8, 17.8, 1.7, 0.8, 0.2, 2, 0.03], { g: 30, al: [] }), // ako zázvor
  citronova_trava: f("Citrónová tráva", "produce", [99, 1.8, 25.3, 0, 0.5, 0.1, 0, 0.01], { g: 20, pack: { ks: 3 }, al: [] }), // fdc 168573
  kafirove_listy: f("Kafírové listy", "produce", null, { g: 0.5, pack: { g: 10 }, al: [] }),
  ryzove_rezance: f("Ryžové rezance", "pantry", [364, 6, 80, 0, 0.6, 0.2, 1.6, 0.4], { pack: { g: 200 }, al: [], check: true }), // fdc 168923
  perila: f("Perila (vietnamská mäta)", "produce", null, { pack: { ks: 1 }, al: [] }),
  klicky_mungo: f("Klíčky mungo", "produce", [30, 3, 5.9, 4.1, 0.2, 0, 1.8, 0.01], { pack: { g: 200 }, al: [] }), // fdc 168587
  zitny_kvas: f("Žitný kvások", "pantry", [100, 3, 20, 0, 0.5, 0.1, 3, 0.5], { pack: { g: 500 }, al: ["lepok"], check: true }), // podľa obalu
  pastrnak: f("Paštrnák", "produce", [75, 1.2, 18, 4.8, 0.3, 0.1, 4.9, 0.02], { g: 150, loose: true, al: [] }), // fdc 170417
  talianske_bylinky: f("Talianske bylinky sušené", "pantry", [265, 9, 64, 4, 5, 2, 38, 0.06], { lyz: 3, lyzk: 1, pack: { g: 20 }, al: [] }), // zmes, ako oregano
  masove_gulky: f("Mäsové guľky hotové", "meat_fish", [250, 15, 8, 1, 18, 7, 0.5, 1.5], { pack: { g: 500 }, al: ["lepok", "vajcia"], check: true }), // podľa obalu
  polnicek: f("Polníček", "produce", [21, 2, 3.6, 0, 0.4, 0, 0, 0.01], { pack: { g: 100 }, al: [] }), // fdc 168429
  libecek: f("Libeček", "produce", null, { pack: { ks: 1 }, al: ["zeler"] }), // príbuzný zeleru
  /* Polievky – dávka 5 (USDA FoodData Central, SR Legacy; výrobky podľa obalu, check). */
  miso_pasta: f("Miso pasta", "pantry", [198, 12.8, 25.4, 6.2, 6, 1, 5.4, 9.4], { lyz: 17, lyzk: 6, pack: { g: 300 }, al: ["soja"], check: true }), // fdc 172442
  wakame: f("Riasa wakame", "pantry", [45, 3, 9.1, 0.7, 0.6, 0.1, 0.5, 2.2], { g: 2, pack: { g: 50 }, al: [] }), // fdc 168458
  salotka: f("Šalotka", "produce", [72, 2.5, 16.8, 7.9, 0.1, 0, 3.2, 0.03], { g: 30, al: [] }), // fdc 170499
  worcester: f("Worcestrová omáčka", "pantry", [78, 0, 19.5, 10, 0, 0, 0, 2.5], { lyzk: 6, pack: { ml: 150 }, al: ["ryby"], check: true }), // fdc 171609 (sardely)
  kapusta_biela: f("Biela kapusta", "produce", [25, 1.3, 5.8, 3.2, 0.1, 0, 2.5, 0.05], { g: 1000, loose: true, al: [] }), // fdc 169975
  zelenina_sezonna: f("Sezónna zelenina", "produce", [30, 1.5, 6, 3, 0.2, 0, 2.5, 0.05], { loose: true, al: [] }), // odhad (zmes)
  /* Mäso – dávka 1 (USDA FoodData Central, SR Legacy; výrobky podľa obalu, check). */
  hovadzie_svieckovica: f("Hovädzia sviečkovica", "meat_fish", [143, 21, 0, 0, 6.3, 2.5, 0, 0.13], { loose: true, al: [] }), // fdc 169449
  hovadzie_predne: f("Hovädzie predné (hruď, plece, nožina)", "meat_fish", [180, 19, 0, 0, 11.4, 4.5, 0, 0.17], { loose: true, al: [] }), // fdc 169597
  hovadzia_rostenka: f("Hovädzia roštenka", "meat_fish", [187, 20, 0, 0, 11.7, 4.7, 0, 0.14], { loose: true, al: [] }), // fdc 169547
  mlete_hovadzie: f("Mleté hovädzie mäso", "meat_fish", [254, 17.2, 0, 0, 20, 7.6, 0, 0.17], { pack: { g: 500 }, al: [] }), // fdc 174036 (80 % chudé)
  bravcove_rebierka: f("Bravčové rebierka", "meat_fish", [277, 15.5, 0, 0, 23.4, 8.2, 0, 0.21], { loose: true, edible: 0.7, al: [] }), // fdc 167820
  bravcove_koleno: f("Bravčové koleno", "meat_fish", [221, 18.4, 0, 0, 16, 5.5, 0, 0.2], { g: 1200, loose: true, edible: 0.6, al: [] }), // fdc 167866
  bravcova_panenka: f("Bravčová panenka", "meat_fish", [120, 21, 0, 0, 3.5, 1.2, 0, 0.13], { loose: true, al: [] }), // fdc 168249
  bravcova_kotleta: f("Bravčová kotleta s kosťou", "meat_fish", [172, 20, 0, 0, 9.6, 3.3, 0, 0.14], { g: 250, loose: true, edible: 0.8, al: [] }), // fdc 167849
  bravcova_pecen: f("Bravčová pečeň", "meat_fish", [134, 21.4, 2.5, 0, 3.7, 1.2, 0, 0.22], { loose: true, al: [] }), // fdc 168254
  jelenie: f("Jelenie mäso", "meat_fish", [120, 23, 0, 0, 2.4, 0.9, 0, 0.13], { loose: true, al: [] }), // fdc 174466
  diviak: f("Diviačie mäso", "meat_fish", [122, 21.5, 0, 0, 3.3, 1, 0, 0.1], { loose: true, al: [] }), // fdc 172626
  jahnacie: f("Jahňacie mäso", "meat_fish", [230, 17, 0, 0, 17.5, 7.5, 0, 0.17], { loose: true, edible: 0.75, al: [] }), // fdc 174351
  sunka: f("Šunka", "meat_fish", [145, 21, 1.5, 1, 6, 2, 0, 2.5], { pack: { g: 100 }, al: [], check: true }), // fdc 168266
  skvarky: f("Škvarky", "meat_fish", [600, 30, 0, 0, 53, 19, 0, 1.5], { pack: { g: 200 }, al: [] }), // podľa obalu
  specle: f("Špecle", "pantry", [280, 9, 50, 1, 4, 1, 2, 0.8], { pack: { g: 500 }, al: ["lepok", "vajcia"], check: true }), // podľa obalu (chladené)
  pohanka: f("Pohánka", "pantry", [343, 13.3, 71.5, 0, 3.4, 0.7, 10, 0.03], { pack: { g: 500 }, al: [] }), // fdc 170286
  kapusta_cervena: f("Červená kapusta", "produce", [31, 1.4, 7.4, 3.8, 0.2, 0, 2.1, 0.07], { g: 1000, loose: true, al: [] }), // fdc 169977
  kapary: f("Kapary", "pantry", [23, 2.4, 4.9, 0.4, 0.9, 0.2, 3.2, 6.8], { lyz: 9, pack: { g: 100 }, al: [] }), // fdc 172240
  salat_ladovy: f("Ľadový šalát", "produce", [14, 0.9, 3, 1.8, 0.1, 0, 1.2, 0.03], { g: 500, pack: { ks: 1 }, al: [] }), // fdc 169249
  lokse: f("Lokše", "pantry", [220, 5, 42, 1, 3, 0.5, 2.5, 0.8], { g: 60, pack: { ks: 6 }, al: ["lepok"] }), // zemiakové placky (zemiaky + múka), priemer
  sulance: f("Zemiakové šúľance", "pantry", [160, 4, 33, 1, 1, 0.2, 2, 0.6], { pack: { g: 500 }, al: ["lepok", "vajcia"] }), // priemer balené
  ajvar: f("Ajvar", "pantry", [70, 1.5, 7, 6, 4, 0.5, 2.5, 1.3], { lyz: 20, pack: { g: 350 }, al: [] }), // priemer
  chilli_omacka: f("Pikantná chilli omáčka", "pantry", [110, 1, 25, 20, 0.5, 0.1, 1, 3], { lyz: 15, pack: { ml: 200 }, al: [] }), // priemer sweet chilli / hot sauce
  ustricova_omacka: f("Ustricová omáčka", "pantry", [51, 1.4, 11, 0, 0.3, 0.1, 0.3, 6.9], { lyz: 18, pack: { ml: 250 }, al: ["makkyse", "lepok", "soja"] }), // fdc 174531
  salvia: f("Šalvia", "produce", [44, 1, 6, 0, 1.3, 0.7, 4, 0.03], { loose: true, al: [] }), // čerstvá
  safran: f("Šafran", "pantry", [310, 11.4, 65, 0, 5.9, 1.6, 3.9, 0.4], { pack: { g: 1 }, al: [] }), // fdc 170934
  kari_listy: f("Kari listy", "produce", [108, 6, 18.7, 0, 1, 0.1, 6.4, 0.01], { loose: true, al: [] }), // čerstvé listy kari (curry leaves)
  piniove_oriesky: f("Píniové oriešky", "pantry", [673, 13.7, 13.1, 3.6, 68.4, 4.9, 3.7, 0.01], { lyz: 9, pack: { g: 50 }, al: ["orechy"] }), // fdc 170591
  treska: f("Treska", "meat_fish", [82, 17.8, 0, 0, 0.7, 0.1, 0, 0.14], { loose: true, al: ["ryby"] }), // fdc 171955
  tuniak: f("Tuniak (steak)", "meat_fish", [109, 24.4, 0, 0, 0.5, 0.2, 0, 0.11], { loose: true, al: ["ryby"] }), // fdc 175159
  tuniak_konzerva: f("Tuniak vo vlastnej šťave", "pantry", [116, 25.5, 0, 0, 0.8, 0.2, 0, 0.85], { pack: { g: 160 }, al: ["ryby"] }), // fdc 175158
  morsky_vlk: f("Morský vlk", "meat_fish", [97, 18.4, 0, 0, 2, 0.5, 0, 0.17], { loose: true, edible: 0.5, al: ["ryby"] }), // fdc 175139
  zubac: f("Zubáč", "meat_fish", [84, 19.1, 0, 0, 0.7, 0.1, 0, 0.13], { loose: true, al: ["ryby"] }), // fdc 175160 (walleye)
  prazma: f("Pražma", "meat_fish", [105, 19.6, 0, 0, 2.9, 0.6, 0, 0.18], { loose: true, edible: 0.5, al: ["ryby"] }), // fdc 175128 (porgy)
  stuka: f("Šťuka", "meat_fish", [88, 19.3, 0, 0, 0.7, 0.1, 0, 0.1], { loose: true, al: ["ryby"] }), // fdc 175150
  sumec: f("Sumček africký", "meat_fish", [105, 16.4, 0, 0, 4.4, 1, 0, 0.11], { loose: true, al: ["ryby"] }), // fdc 175133 (catfish)
  makrela: f("Makrela", "meat_fish", [205, 18.6, 0, 0, 13.9, 3.3, 0, 0.23], { loose: true, al: ["ryby"] }), // fdc 175119
  sardinky: f("Sardinky v oleji", "pantry", [208, 24.6, 0, 0, 11.5, 1.5, 0, 0.77], { pack: { g: 125 }, al: ["ryby"] }), // fdc 175139
  kalmare: f("Kalmáre", "meat_fish", [92, 15.6, 3.1, 0, 1.4, 0.4, 0, 0.11], { loose: true, al: ["makkyse"] }), // fdc 174220
  kaviar: f("Kaviár", "pantry", [264, 24.6, 4, 0, 17.9, 4.1, 0, 3.7], { pack: { g: 50 }, al: ["ryby"] }), // fdc 173678
  quinoa: f("Quinoa", "pantry", [368, 14.1, 64.2, 0, 6.1, 0.7, 7, 0.01], { pack: { g: 500 }, al: [] }), // fdc 168874
  polenta: f("Polenta (kukuričná krupica)", "pantry", [370, 8.1, 79, 0.6, 1.7, 0.2, 3.9, 0.01], { pack: { g: 500 }, al: [] }), // fdc 168888
  halloumi: f("Halloumi", "dairy_eggs", [321, 21, 2.2, 2.2, 25, 17, 0, 2.7], { pack: { g: 225 }, al: ["mlieko"] }), // priemer
  udeny_syr: f("Údený syr (oštiepok, scamorza)", "dairy_eggs", [330, 24, 1, 1, 26, 16, 0, 2], { pack: { g: 150 }, al: ["mlieko"] }), // priemer
  tvarozky: f("Olomoucké tvarôžky", "dairy_eggs", [123, 28, 0.2, 0.2, 0.6, 0.4, 0, 5.4], { pack: { g: 125 }, al: ["mlieko"] }), // priemer
  wasabi: f("Wasabi pasta", "pantry", [292, 2.2, 47, 0, 11, 1, 6, 6], { lyz: 10, pack: { g: 43 }, al: ["horcica"] }), // priemer (chren, horčica)
  bbq_omacka: f("BBQ omáčka", "pantry", [172, 0.8, 40.8, 33, 0.6, 0.1, 0.9, 1.03], { lyz: 17, pack: { ml: 500 }, al: [] }), // fdc 174524
  bambusove_vyhonky: f("Bambusové výhonky (konzerva)", "pantry", [19, 1.8, 3.2, 1.1, 0.4, 0.1, 1.4, 0.01], { pack: { g: 225 }, al: [] }), // fdc 169211
  bechamel: f("Bešamelová omáčka", "dairy_eggs", [100, 3, 8, 4, 6, 3.5, 0.2, 0.4], { pack: { ml: 500 }, al: ["lepok", "mlieko"] }), // priemer
  holandska_omacka: f("Holandská omáčka", "dairy_eggs", [486, 3, 2, 1, 52, 30, 0, 1], { lyz: 15, pack: { ml: 250 }, al: ["vajcia", "mlieko"] }), // priemer
  krevetove_lupienky: f("Krevetové lupienky", "pantry", [530, 3, 62, 3, 30, 3, 1, 1.5], { pack: { g: 100 }, al: ["korysovce"] }), // priemer
  lad: f("Ľad (kocky)", "frozen", [0, 0, 0, 0, 0, 0, 0, 0], { pack: { g: 1000 }, al: [] }),
  chia: f("Chia semienka", "pantry", [486, 16.5, 42.1, 0, 30.7, 3.3, 34.4, 0.04], { lyz: 12, pack: { g: 200 }, al: [] }), // fdc 170554
  kokosova_voda: f("Kokosová voda", "pantry", [19, 0.7, 3.7, 2.6, 0.2, 0.2, 1.1, 0.26], { pack: { ml: 330 }, al: [] }), // fdc 170174
  granola: f("Granola (pečené müsli)", "pantry", [471, 10, 64, 24, 20, 3.5, 7, 0.03], { pack: { g: 500 }, al: ["lepok", "orechy"] }), // fdc 173904
  muka_kukuricna: f("Kukuričná múka", "pantry", [361, 6.9, 76.9, 0.6, 3.9, 0.5, 7.3, 0.01], { pack: { g: 500 }, al: [] }), // fdc 168893
  medvedi_cesnak: f("Medvedí cesnak", "produce", [30, 2.5, 4, 1, 0.5, 0.1, 2, 0.02], { loose: true, al: [] }), // priemer (listová zelenina)
  hoisin: f("Hoisin omáčka", "pantry", [220, 3.3, 44, 27, 3.4, 0.6, 2.8, 1.6], { lyz: 16, pack: { ml: 250 }, al: ["soja", "lepok"] }), // fdc 172884
  tamarind: f("Tamarindová pasta", "pantry", [239, 2.8, 62.5, 57.4, 0.6, 0.3, 5.1, 0.03], { lyz: 18, pack: { g: 200 }, al: [] }), // fdc 169197 (tamarind)
  ancovicky: f("Ančovičky v oleji", "pantry", [210, 28.9, 0, 0, 9.7, 2.2, 0, 3.7], { pack: { g: 50 }, al: ["ryby"] }), // fdc 174183
  veganske_mlete: f("Vegánske mleté (rastlinná náhrada mäsa)", "frozen", [218, 17, 6, 1, 14, 2, 4, 1.2], { pack: { g: 275 }, al: ["soja"] }), // priemer výrobkov (sója/hrach)
  cornflakes: f("Kukuričné lupienky (cornflakes)", "pantry", [357, 7.5, 84, 9.5, 0.4, 0.1, 3.3, 0.73], { pack: { g: 375 }, al: [] }), // fdc 173904 (corn flakes)
  camembert: f("Camembert", "dairy_eggs", [300, 19.8, 0.5, 0.5, 24.3, 15.3, 0, 2.1], { g: 250, pack: { g: 250 }, al: ["mlieko"] }), // fdc 171078
  gochujang: f("Gochujang (kórejská chilli pasta)", "pantry", null, { lyz: 18, pack: { g: 200 }, al: ["soja", "lepok"], check: true }),
  catni: f("Mangové čatní", "pantry", null, { lyz: 20, pack: { g: 300 }, al: [], check: true }),
  dresing_taliansky: f("Taliansky dresing", "pantry", null, { pack: { ml: 250 }, al: [], check: true }),
  cakanka: f("Čakanka (puky)", "produce", [17, 0.9, 4, 0.3, 0.1, 0, 3.1, 0.01], { g: 125, loose: true, al: [] }), // fdc 169988
  morcacie_prsia: f("Morčacie prsia", "meat_fish", [114, 23.7, 0.1, 0, 1.5, 0.4, 0, 0.15], { loose: true, al: [] }), // fdc 171479
  kuracie_kridla: f("Kuracie krídla", "meat_fish", [191, 17.5, 0, 0, 12.9, 3.7, 0, 0.2], { loose: true, edible: 0.7, al: [] }), // fdc 171458
  morcacie_kridla: f("Morčacie krídla", "meat_fish", [197, 20.2, 0, 0, 12.3, 3.3, 0, 0.17], { loose: true, edible: 0.6, al: [] }), // USDA SR Legacy, turkey wing, meat and skin, raw
  hus: f("Husacie mäso", "meat_fish", [371, 15.9, 0, 0, 33.6, 9.8, 0, 0.18], { loose: true, al: [] }), // fdc 172411
  husacie_prsia: f("Husacie prsia", "meat_fish", [371, 15.9, 0, 0, 33.6, 9.8, 0, 0.18], { g: 400, edible: 0.95, loose: true, al: [] }), // hodnoty husi s kožou
  husacie_stehno: f("Husacie stehno", "meat_fish", [371, 15.9, 0, 0, 33.6, 9.8, 0, 0.18], { g: 400, edible: 0.7, loose: true, al: [] }), // hodnoty husi s kožou
  borievky: f("Borievky", "pantry", [44, 0.5, 9, 0, 0.5, 0, 6, 0.01], { pack: { g: 20 }, al: [] }), // sušené borievky (koreniny, pri štipke zanedbateľné)
  tortilla: f("Pšeničná tortilla", "pantry", [306, 8.2, 50, 2.6, 7.8, 2.9, 3.5, 1.2], { g: 60, pack: { ks: 6 }, al: ["lepok"] }), // fdc 175037
  telacia_pecen: f("Teľacia pečeň", "meat_fish", [140, 20, 2.9, 0, 4.9, 1.6, 0, 0.2], { loose: true, al: [] }), // fdc 168626
  krupy: f("Jačmenné krúpy", "pantry", [352, 9.9, 77.7, 0.8, 1.2, 0.2, 15.6, 0.02], { pack: { g: 500 }, al: ["lepok"] }), // fdc 170284
  kuskus: f("Kuskus", "pantry", [376, 12.8, 77.4, 0.4, 0.6, 0.1, 5, 0.03], { pack: { g: 500 }, al: ["lepok"] }), // fdc 169699
  tarhona: f("Tarhoňa", "pantry", [370, 13, 72, 2, 3, 0.8, 3, 0.05], { pack: { g: 250 }, al: ["lepok", "vajcia"] }), // vaječné cestoviny fdc 169731
  telecie: f("Teľacie mäso", "meat_fish", [112, 20.3, 0, 0, 2.6, 0.8, 0, 0.21], { loose: true, al: [] }), // fdc 172457
  pesto: f("Pesto", "pantry", [418, 5, 6, 2, 41, 6.5, 1.5, 1.8], { lyz: 15, pack: { g: 190 }, al: ["mlieko", "orechy"] }), // priemer bazalkové pesto
  gnocchi: f("Zemiakové gnocchi", "pantry", [150, 3.5, 33, 0.5, 0.3, 0.1, 1.5, 0.9], { pack: { g: 500 }, al: ["lepok", "vajcia"] }), // priemer balené gnocchi
} satisfies Record<string, Food>);

/** Čo býva doma vždy (v „Čo máš doma?“ je predvolene označené). */
export const STAPLE_KEYS = ["sol", "olej", "korenie", "cukor", "rasca", "paprika_mleta", "muka"];

/**
 * Ikona suroviny v recepte tam, kde odhad podľa názvu nesedí („Maslové sušienky“ nie je maslo, „Mak“ nie sú špagety).
 * Kľúče sú obrázky z public/mk/em; ostatné potraviny dostanú ikonu odhadom podľa názvu.
 */
export const FOOD_EMOJI: Record<string, string> = {
  orechy: "chestnut",
  lieskove_oriesky: "chestnut",
  mandle: "chestnut",
  mandlovy_napoj: "milk",
  pistacie: "chestnut",
  arasidy: "chestnut",
  gastanove_pyre: "chestnut",
  amaretto: "wine",
  brandy: "wine",
  ceresnovica: "wine",
  liker: "wine",
  rum: "wine",
  vajecny_liker: "wine",
  vino_cervene: "wine",
  aniz: "herb",
  badian: "herb",
  bobkovy_list: "herb",
  klincek: "herb",
  kardamon: "herb",
  muskat: "herb",
  rasca: "herb",
  majoran: "herb",
  skorica: "herb",
  pernikove_korenie: "herb",
  zazvor: "herb",
  zazvor_kandizovany: "herb",
  zazvor_mlety: "herb",
  cokolada_mliecna: "chocolate",
  cokoladovy_topping: "chocolate",
  kakao: "chocolate",
  kakaove_maslo: "chocolate",
  cukrove_zdobenie: "sparkle",
  fondan: "sparkle",
  farbivo: "sparkle",
  marcipan: "cake",
  drozdie: "package",
  prasok: "package",
  soda: "package",
  puding: "package",
  slahacka_prasok: "package",
  stuzovac: "package",
  zelatina: "package",
  zelatina_platky: "package",
  tortove_zele: "package",
  semienka: "package",
  hrozienka: "grapes",
  slivky: "grapes",
  susene_slivky: "grapes",
  jahody: "strawberry",
  ostruziny: "blueberries",
  maracuja: "kiwi",
  marhule: "peach",
  figy: "peach",
  limetka: "lemon",
  pomarancova_kora: "tangerine",
  kandizovana_kora: "tangerine",
  javorovy_sirup: "honey",
  melasa: "honey",
  sirup: "honey",
  karamelky: "cookie",
  linecke_susienky: "cookie",
  susienky: "cookie",
  piskoty: "cookie",
  oblatky: "cookie",
  kokos: "bowl",
  mak: "bowl",
  krupica: "flour",
  listkove_cesto: "bread",
  ocot: "jar",
  pistaciova_pasta: "jar",
  arasidove_maslo: "jar",
  aroma: "jar",
  mandlovy_extrakt: "jar",
  vanilka: "jar",
  mast: "jar",
  creme_fraiche: "jar",
  ovocie: "apple",
  pseno: "rice",
  tekvicove_pyre: "sweetpotato",
  tuk: "butter",
  mascarpone: "cheese",
  ricotta: "cheese",
};
