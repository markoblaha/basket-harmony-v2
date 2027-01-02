/*
 * Kniha receptov Basket Harmony – pomocné funkcie knihy (fotky, alergény, suroviny pri kroku) a overenie
 * receptu porovnaním s ostatnými receptami toho istého variantu (bookCheck). Samotné recepty sú v kniha-overene.ts. Výživa a alergény sa počítajú
 * zo surovín (foods.ts, USDA), nič sa nepíše ručne. Kontroly sú v kniha.test.ts.
 */
import { FOODS, type Allergen } from "./foods";
import { findRef, toGrams } from "./logic";
import type { BookCheck, Ingredient, Recipe, Step } from "./types";

/**
 * Obrázky receptov z databázy (image_path): pre každý recept sa raz pridá CSS pravidlo pic-kb_<id>_1 (veľký) a _1s (malý náhľad),
 * ktoré používajú karty, kategórie a celá obrazovka (bookPics). Súbor „-1s“ je malý náhľad vedľa hlavného obrázka.
 */
export function injectBookPics(items: { id: string; path: string | null; n?: number }[]) {
  if (typeof document === "undefined") return;
  let el = document.getElementById("book-pics") as HTMLStyleElement | null;
  if (!el) {
    el = document.createElement("style");
    el.id = "book-pics";
    document.head.appendChild(el);
  }
  el.textContent = items
    .filter((x) => x.path)
    .map((x) => {
      const small = x.path!.replace(/-1\.webp$/, "-1s.webp");
      // Ďalšie fotky (_2, _3 …) ležia vedľa hlavnej: <id>-2.webp, <id>-3.webp.
      const more = Array.from({ length: Math.max(0, (x.n ?? 1) - 1) }, (_, k) => {
        const url = x.path!.replace(/-1\.webp$/, `-${k + 2}.webp`);
        return `.pic-kb_${x.id}_${k + 2}, .bhm .pic-kb_${x.id}_${k + 2} { background-image: url("${url}"); }`;
      });
      return [`.pic-kb_${x.id}_1, .bhm .pic-kb_${x.id}_1 { background-image: url("${x.path}"); } .pic-kb_${x.id}_1s, .bhm .pic-kb_${x.id}_1s { background-image: url("${small}"); }`, ...more].join(" ");
    })
    .join("\n");
}

/** Triedy fotiek receptu: pic-kb_<id>_<n> (súbory public/kniha/<id>-<n>.webp). */
export function bookPics(r: Pick<Recipe, "id" | "book">) {
  const n = r.book?.photos ?? 0;
  return Array.from({ length: n }, (_, k) => `kb_${r.id}_${k + 1}`);
}

/** Alergény receptu – odvodené zo surovín (nikdy nie ručne). */
export function recipeAllergens(r: Pick<Recipe, "ingredients">) {
  const al = new Set<Allergen>();
  const check = new Set<string>();
  // Surovina mimo databázy potravín: alergény nepoznáme – appka to musí povedať, nie tváriť sa, že žiadne nie sú.
  const unknown = new Set<string>();
  for (const ing of r.ingredients) {
    const food = FOODS[ing.food];
    // Potravina bez údaja o alergénoch (al) sa ráta ako neznáma – appka nesmie mlčky tvrdiť, že alergény nemá.
    if (!food || !food.al) unknown.add(ing.label || ing.food);
    for (const a of food?.al ?? []) al.add(a);
    if (food?.check && food.al?.length) check.add(ing.label || food.name);
  }
  return { allergens: [...al], check: [...check], unknown: [...unknown] };
}

/** Adresy fotiek receptu z knihy (veľké na celú obrazovku) a malá prvá fotka ako náhľad počas načítania. */
export function bookPhotos(r: Pick<Recipe, "id" | "book">) {
  const n = r.book?.photos ?? 0;
  // Adresa z databázy (priečinok s verziou, aby telefón nedržal staré fotky v pamäti), inak pôvodné /kniha/<id>.
  const base = r.book?.photoBase ?? `/kniha/${r.id}`;
  return {
    urls: Array.from({ length: n }, (_, k) => `${base}-${k + 1}.webp`),
    small: n ? `${base}-1s.webp` : null,
  };
}

/* Ako sa surovina volá v texte postupu (začiatky slov, slovenské tvary). Používa ho kontrolný program
 * (kniha.test.ts: suroviny ↔ postup) aj varenie (suroviny pri kroku). Nová surovina v knihe = nový riadok. */
export const SAID: Record<string, string> = {
  pliecko: "mäs", bocik: "bôčik|mäs", kurca: "kurč|mäs", kuracie_stehna: "steh|mäs|kurať|kurac", kuracie_prsia: "pr[sŕ]s(?!t)|mäs|kurať|kurac", mlete: "mäs", mast: "masť|mast[ií]", cibula: "cibu", cesnak: "cesn", rasca: "rasc",
  paprika_mleta: "papri", paprika_udena: "papri", sol: "soľ|osoľ|osol|soli", korenie: "koren|koreň|okoren|okoreň", gulas_korenie: "koren", tekute_korenie: "tekut\\S* koren",
  vyvar: "vývar", kapusta: "kapust", smotana_sladka: "smotan", smotana: "smotan", kysla_smotana: "smotan", muka: "múk", muka_polohruba: "múk", muka_hruba: "múk",
  lad: "ľad(?!ov|n)", sojova_omacka: "sójov\\S*|wok\\S* omáčk", knedla: "knedľ", olej: "olej", voda: "vod(?!n|orov)", vajce: "vajc|vajce|vajíč|žĺt|bielk", zltok: "žĺt", maslo: "masl(?!ov)", zemiaky: "zemiak", sampinony: "hub", kopor: "kôpor", ocot: "oct",
  tuk: "tuk", cukor: "cukr(?!ár)|cukor|pocukr", cukor_mly: "cukr(?!ár)|cukor|práškov", cukor_vanil: "vanilk", med: "med(om)?\\b", soda: "sód", kondenz: "kondenz\\S* mliek|karamel",
  orechy: "orech(y|mi)\\b", olivovy_olej: "olej", mrkva: "mrkv", zeler_stopkovy: "zeler", pasirovane: "paradaj", muskat: "muškát", lasagne: "lasagn",
  parmezan: "parmez|syr", pecorino: "pecorin|syr", kremovy_syr: "syr", mlieko: "mliek", hovadzie: "mäs|sviečkov", udene: "mäs|údené", klobasa: "klobás",
  huby_susene: "hub|hríb", baklazan: "baklažán", pretlak: "paradajk\\S* pretlak|pretlak", paradajky_kraj: "paradaj", fazula: "fazu", paprika: "papri", paprika_cervena: "papri",
  chilli: "chilli", rimska_rasca: "rímsk\\S* rasc", skorica: "škoric", bobkovy_list: "bobkov", nove_korenie: "nov\\S* koren", korenie_cele: "koren",
  citron: "citrón", citron_kora: "kôru|kôra|kôry|citrónov\\S* kôr", vanilka: "vanilk", brusnice: "brusn", horcica: "horčic", uhorky_kysle: "uhor", ryza: "ryž", eidam: "syr", oregano: "oregan",
  majoran: "majorán", slanina: "slanin|pancett|špek", parky: "párk|párok", zeler: "zeler", petrzlen: "petržl", petrzlenova_vnat: "petržl|vňať",
  bryndza: "bryndz", spagety: "špaget|cestovin", cestoviny: "kolienk|cestovin", susienky: "sušienk", majoneza: "majonéz", tatarska: "tatársk",
  kakao: "kaka", prasok: "kypriac|prášk\\S* do peč", paradajky: "paradaj", klincek: "klinček", ryza_varena: "ryž", pazitka: "pažít", marhule: "marhu",
  cokolada_horka: "čokolád(?!ov)", cokolada_biela: "čokolád(?!ov)", cokolada_mliecna: "čokolád(?!ov)", rum: "rum(?!un|ov)|tuzemák", mascarpone: "mascarpon", jahody: "jah[oô]d(?!ov)", maliny: "malin",
  skrob: "škrob|zlat\\S* klas", puding: "puding|pudink", zelatina: "želatín", zelatina_platky: "želatín", kokos: "kokos(?!ov\\S* (mliek|vod|smotan|olej))", piskoty: "piškót", banan: "banán(?!ov)", mak: "mak(om|u|a)?\\b",
  cmar: "cmar", jogurt_biely: "jogurt", jogurt_grecky: "jogurt", ovsene_vlocky: "vločk", krupica: "krupic", ricotta: "ricott", kefir: "kefír",
  ceresne: "čereš(?!ňovic)", slivky: "slivk", hrusky: "hrušk", pomaranc: "pomaranč(?!ov\\S* sirup)", limetka: "limetk", mango: "mang", kiwi: "kiwi", javorovy_sirup: "sirup", mandle: "mandl",
  pistacie: "pistáci", marcipan: "marcipán", amaretto: "amarett(?!i)", brandy: "brandy|koňak", tekvicove_pyre: "tekvic", mandlovy_napoj: "nápoj", gastanove_pyre: "gaštan|(?<!(?:na|zemiak\\S*|tekvic\\S*|mang\\S*|malin\\S*)\\s)pyré", instantna_kava: "káv(?!ov)", kava: "káv(?!ov)|espress",
  slahacka_prasok: "šľahačk\\S* v prášk|zmes\\S* na šľahanie", lieskove_oriesky: "oriešk|liesk", visne: "višn", veka: "vek[uyao]\\b|veky", pernik: "perník", pseno: "pšen", vino_biele: "vín", vianocka: "vianočk", zmrzlina: "zmrzlin", kakaove_maslo: "kakaov\\S* masl",
  listkove_cesto: "lístkov", skoricovy_cukor: "škoricov\\S* cukor|škoricov\\S* cukr", hrozienka: "hrozien", tvaroh: "tvaroh(?!ov)", struhanka: "strúhank", hrasok: "hrášok|hrášk", jablko: "jablk|jabĺk", kapia: "kápi",
  miso_pasta: "pastu miso|miso\\b", // nie „misky“
  worcester: "worcester\\w*", // nie „pripravenou omáčkou“
};
/** Výraz, ktorý nájde surovinu v texte (na začiatku slova). */
export const said = (food: string) => new RegExp(`(^|[^a-záäčďéíĺľňóôŕšťúýž])(${SAID[food] ?? "\\u0000"})`, "i");

/* ------------------------------------------------------------------ množstvá priamo v postupe */

/** Úsek textu kroku; za úsekom môže nasledovať množstvo suroviny („múku (500 g)“). part = len časť („polovicu (z 8 ks)“). */
/** Kúsok textu kroku: text končí zmienkou suroviny dlhou `mark` znakov (zvýrazní sa), za ňou množstvo `amt`. */
export type StepSeg = { text: string; amt?: string; part?: boolean; mark?: number; /** Suroviny, ktorých celé množstvo sa pridáva práve tu. */ whole?: Ingredient[] };

/** „Zalejeme vývarom alebo vodou“: tekutina, ktorú recept v surovinách neuvádza, sa len vyznačí (bez množstva). */
const POUR = /(?:zale|podle|prile|dole|zali|podli)\p{L}*\s+(?:\p{L}+\s+)?((?:vývarom|vodou)(?:\s+(?:alebo|či)\s+(?:\p{L}+\s+)?(?:vývarom|vodou))?)(?!\p{L})/giu;

const LETTER = "a-záäčďéíĺľňóôŕšťúýžàâçèêëîïûœ";
const ADJ = /(ý|á|é|í|ej|ou|ých|ého|ú|ym|ými)$/i;
const SKIP = new Set(["na", "do", "zo", "so", "pre", "bez", "alebo", "podľa", "chuti", "ozdobu", "potretie", "vymastenie", "posypanie"]);
const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const stem = (w: string) => w.slice(0, Math.max(3, w.length <= 4 ? w.length - 1 : w.length - 2));
const words = (ing: Ingredient) => (ing.label ?? "").toLowerCase().split(/[^a-záäčďéíĺľňóôŕšťúýž]+/).filter((w) => w.length >= 3 && !SKIP.has(w));

/** Ako sa surovina hľadá v texte kroku: slovník SAID, inak podstatné meno z názvu suroviny (začiatok slova). */
function nounPattern(ing: Ingredient): string | null {
  if (SAID[ing.food]) return SAID[ing.food]!;
  const ws = words(ing);
  const noun = ws.find((w) => !ADJ.test(w)) ?? ws[ws.length - 1];
  // „pečivo“ → „peči“ by zachytilo aj „pečieme“, „pečie“ (sloveso) – ponechá sa „pečiv“.
  // „prsia“ → „prs“ by zachytilo aj „prstom“; „pŕs“ (2. pád) sa hľadá tiež.
  if (noun === "prsia" || noun === "prsné") return "pr[sŕ]s(?!t)";
  return noun ? esc(noun === "pečivo" ? "pečiv" : stem(noun)) : null;
}

/** Slová, ktoré pred zmienkou znamenajú, že sa pridáva len časť suroviny. */
/** Slová pred neskoršou zmienkou, ktoré znamenajú, že sa predtým použila len časť suroviny. */
const LATER = /(zvyš|ostatn|druh[úáé]\s+(polovic|časť|tretin)|zbytok|zostávajúc|zvyšok|zvyšnú|ďalš[íiou]+\s+(polovic|časť))[^\s,]*\s+([^\s,]+\s+)?$/i;
/** „Všetky suroviny“, „všetky ostatné prísady“: krok použije celú skupinu surovín. */
const ALL = /všetk\S* (\S+ )?(suroviny|surovín|prísady|prísad|ingrediencie|ingrediencií)/gi;
/** Podstatné mená jedál a vrstiev: „syrová vrstva“ či „vanilkový krém“ nie je surovina syr ani vanilka. */
const GENERIC = /^(krém|vrstv|náplň|náplne|náplni|plnk|plnok|základ|podklad|hmot|cest|zmes|polev|pen[uaoy]?$|kúpe|karamel|sneh|korpus|drobenk|sirup)/i;
/** Riadok rozdelený na viac použití („3 vajcia (2 do cesta + 1 na potretie)“): pri zmienke sa ukáže „z 3 ks“. */
const SPLIT_ORIG = /\(\s*\d+[^)]*(?:\+\s*\d+|,\s+\d+\s)[^)]*\)/;
const PART = /(polovic|polovičk|tretin|štvrtin|časť|časti|zvyš|zvyšok|trochu|kúsok|po lyžiciach|po častiach|lyžicu|lyžičku|hrsť)[^\s,]*\s+([^\s,]+\s+)?$/i;

/**
 * Množstvá surovín priamo v postupe: pri prvej zmienke suroviny v recepte sa za slovo doplní jej množstvo pre zvolené
 * porcie, aby sa dalo variť len podľa postupu. Text kroku ostáva presne podľa zdroja – množstvo je z vlastného zoznamu
 * surovín receptu. Ak už pred slovom číslo je („s 2 lyžicami mlieka“) alebo nie je jasné, ktorá z rovnakých surovín
 * to je (cukor do cesta aj do krému a krok nemá skupinu), množstvo sa nedoplní.
 */
export function stepAmounts(steps: Pick<Step, "text" | "group" | "ingGroup">[], scaled: Ingredient[], amountOf: (ing: Ingredient) => string | null): StepSeg[][] {
  const seen = new Set<Ingredient>();
  // Surovina, ktorú postup neskôr spomína ako zvyšok či druhú časť („zvyšný cukor“, „druhú polovicu múky“): pri prvej
  // zmienke sa nepoužije celá, preto sa množstvo ukáže ako „z 200 g“ – aby sa nepridalo všetko naraz.
  const later = new Set<Ingredient>();
  for (const ing of scaled) {
    const pat = nounPattern(ing);
    if (!pat) continue;
    const re = new RegExp(`(^|[^${LETTER}])(${pat})`, "gi");
    let first = -1;
    steps.forEach((st, k) => {
      for (const m of st.text.matchAll(re)) {
        if (first < 0) { first = k; continue; }
        const before = st.text.slice(Math.max(0, m.index! + m[1]!.length - 30), m.index! + m[1]!.length);
        // „zvyšok smotanového krému“ je zvyšok krému, nie smotany
        const after = st.text.slice(m.index! + m[0].length).match(new RegExp(`^[${LETTER}]*\\s+([${LETTER}]+)`, "i"))?.[1];
        if (after && GENERIC.test(after)) continue;
        if (LATER.test(before)) later.add(ing);
      }
    });
  }
  // Zdroj pri zmienke uvádza iné množstvo, než je celé („15 ml likéru“ zo 105 ml): neskoršia zmienka je len časť.
  const partial = new Set<Ingredient>();
  // Skupiny surovín, ktorých vlastné kroky už prebehli („Sirup“): neskoršia zmienka v inom kroku je iná voda či maslo.
  const groupDone = new Set<string>();
  let prevGroup: string | undefined;
  // Prvý krok každej skupiny surovín (podľa ingGroup): voda spomenutá skôr („vodný kúpeľ“, „zrazila by sa voda“) nie je voda skupiny.
  const firstOf = new Map<string, number>();
  steps.forEach((st, k) => { if (st.ingGroup && !firstOf.has(st.ingGroup)) firstOf.set(st.ingGroup, k); });
  return steps.map((st, si) => {
    const text = st.text;
    const sg = st.ingGroup ?? st.group;
    if (prevGroup && prevGroup !== sg) groupDone.add(prevGroup);
    prevGroup = sg;
    type Hit = { ing: Ingredient; start: number; end: number; score: number; part: boolean; adj: boolean; quiet?: boolean };
    const hits: Hit[] = [];
    for (const ing of scaled) {
      if (seen.has(ing)) continue;
      // Surovina bez množstva („škorica na dochutenie“): len zvýraznenie prvej zmienky, bez zátvorky.
      if (!ing.qty) {
        const pat0 = nounPattern(ing);
        const m0 = pat0 ? text.match(new RegExp(`(^|[^${LETTER}])(${pat0})[${LETTER}]*`, "i")) : null;
        if (m0 && !steps.slice(0, si).some((p) => pat0 && new RegExp(`(^|[^${LETTER}])(${pat0})`, "i").test(p.text))) {
          const s0 = m0.index! + m0[1]!.length;
          hits.push({ ing, start: s0, end: s0 + m0[0].length - m0[1]!.length, score: -100, part: false, adj: false, quiet: true });
        }
        continue;
      }
      // Krok patrí k inej skupine surovín zdroja, kde je tá istá potravina („maslo“ do cesta, nie do drobenky).
      if (st.ingGroup && ing.group !== st.ingGroup && scaled.some((o) => o !== ing && o.food === ing.food && o.group === st.ingGroup)) continue;
      // Surovina skupiny, ktorej vlastné kroky prídu až neskôr, sa v skoršom kroku inej skupiny nepočíta
      // („žĺtok“ v piškótach nie je žĺtok do krému, ktorý sa robí až potom).
      if (st.ingGroup && ing.group && ing.group !== st.ingGroup && si < (firstOf.get(ing.group) ?? -1)) continue;
      // Krok bez skupiny pred krokmi skupiny („Krkovičku osoľte“ pred knedľami): tá istá potravina je aj v hlavnom zozname –
      // patrí jej (aj keď je bez množstva), nie soli do knedlí.
      if (!st.ingGroup && ing.group && si < (firstOf.get(ing.group) ?? -1) && scaled.some((o) => o !== ing && o.food === ing.food && !o.group)) continue;
      if (ing.food === "voda" && ing.group && si < (firstOf.get(ing.group) ?? 0)) continue;
      if (ing.group && groupDone.has(ing.group) && sg !== ing.group && scaled.some((o) => o.food === ing.food && o.group !== ing.group)) continue;
      const pat = nounPattern(ing);
      if (!pat) continue;
      let skipTo = -1;
      for (const m of text.matchAll(new RegExp(`(^|[^${LETTER}])(${pat})`, "gi"))) {
        const start = m.index! + m[1]!.length;
        if (start < skipTo) continue;
        // Koniec zmienky: celé posledné slovo zhody; prídavné meno („vanilkového“) aj s podstatným menom za ním („cukru“).
        let end = start + m[2]!.length;
        end += text.slice(end).match(new RegExp(`^[${LETTER}]*`, "i"))![0].length;
        const next = text.slice(end).match(new RegExp(`^ ([${LETTER}]{3,})`, "i"));
        // Ďalšie slovo patrí k tej istej surovine (je v jej názve): „vanilkového | cukru“, „pudingového | prášku“.
        // Aj keď je zhoda jasné prídavné meno („pudingový | prášok“, „vanilkového | cukru“).
        const isAdj = /(ový|ová|ové|ového|ovému|ovej|ovú|ových|ovou|ovým|ovými|ovom|nému|ný|ná|né|ného|nej|ným|nými|nom|ných|ských|ský|ská|ské)$/i.test(text.slice(start, end));
        // Prídavné meno, ktoré v riadku suroviny nie je („repkovom oleji“ pri „červenej repe“): iná surovina.
        const bareW = (w: string) => w.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
        const w5 = bareW(text.slice(start, end)).slice(0, 5);
        const ovAdj = /ov(ý|á|é|ého|ému|ej|ú|ých|ou|ým|ými|om)$/i.test(text.slice(start, end));
        // Slovo presnejšie zodpovedá inej surovine („papričkou“ = chilli paprička, nie červená paprika).
        const w6 = bareW(text.slice(start, end)).slice(0, 7);
        const has6 = (o: Ingredient) => words(o).some((w) => bareW(w).slice(0, 7) === w6);
        const common = (a: string, b: string) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
        const mineBest = Math.max(0, ...words(ing).map((w) => common(bareW(w), bareW(text.slice(start, end)))));
        if (!isAdj && w6.length === 7 && mineBest < 6 && !has6(ing) && scaled.some((o) => o !== ing && o.food !== ing.food && has6(o))) continue;
        if (ovAdj && ing.orig && w5.length === 5 && !bareW(ing.orig).includes(w5) && !bareW(ing.label ?? "").includes(w5)) {
          skipTo = end + (next ? next[0].length : 0); // aj podstatné meno za ním („lieskovými | orieškami“)
          continue;
        }
        // Prídavné meno od suroviny pri inom jedle („syrovú vrstvu“, „sušienkový základ“, „tvarohovú plnku“) nie je zmienka suroviny.
        // Prídavné meno pri podstatnom mene inej suroviny („vanilkový puding“ nie je vanilkový cukor): ak sa názov
        // suroviny („cukor“) nezhoduje so slovom ani s nasledujúcim slovom, nie je to táto surovina.
        const noun = words(ing).find((w) => !ADJ.test(w) && w !== "pyré");
        if (isAdj && next && noun && !text.slice(start, end).toLowerCase().startsWith(stem(noun).slice(0, 3)) && !(next && next[1]!.toLowerCase().startsWith(stem(noun).slice(0, 3)))) continue;
        if (isAdj && next && GENERIC.test(next[1]!) && !words(ing).some((w) => w.startsWith(next[1]!.toLowerCase().slice(0, 4)))) continue;
        // Prídavné meno od suroviny pred názvom inej suroviny („kakaovú smotanu“ je smotana, nie kakao).
        if (isAdj && next) {
          const nx = next[1]!.toLowerCase();
          const hits = (o: Ingredient) => words(o).some((w) => !ADJ.test(w) && w.length >= 4 && nx.startsWith(stem(w).slice(0, Math.max(3, stem(w).length - 1))));
          if (!hits(ing) && scaled.some((o) => o.food !== ing.food && hits(o))) continue;
        }
        if (next && !/^(a|aj|alebo|na|do|so|vo|zo|pre|sa)$/i.test(next[1]!) && (isAdj || words(ing).some((w) => next[1]!.toLowerCase().startsWith(stem(w).slice(0, Math.max(3, stem(w).length - 1)))))) end += next[0].length;
        const word = text.slice(start, end);
        // Prívlastok pred slovom patrí inej surovine („vanilkovom cukre“ nie je práškový cukor).
        const prev = text.slice(0, start).match(new RegExp(`([${LETTER}]{4,})\\s+$`, "i"))?.[1]?.toLowerCase();
        if (prev && /(ý|á|é|ej|om|ou|ým|ými|ých|ého|ému|ú)$/.test(prev)) {
          const p5 = prev.slice(0, 5);
          const mine = words(ing).some((w) => w.startsWith(p5));
          if (!mine && scaled.some((o) => o !== ing && o.food !== ing.food && words(o).some((w) => w.startsWith(p5)))) continue;
          // Prídavné meno odvodené od inej suroviny („hubový vývar“ = voda z húb, nie vývar zo surovín).
          const base = prev.match(/^(.{3,}?)ov(ý|á|é|ej|ú|om|ého|ému|ou|ým|ými|ých)$/)?.[1];
          const bare = (w: string) => w.normalize("NFD").replace(/\p{M}/gu, "");
          if (!mine && base && scaled.some((o) => o !== ing && o.food !== ing.food && words(o).some((w) => bare(w).startsWith(bare(base))))) continue;
        }
        // Vajcia: „žĺtky“ či „bielky“ nie sú počet vajec.
        if (ing.food === "vajce" && /^(žĺt|biel)/i.test(word)) continue;
        const before = text.slice(Math.max(0, start - 30), start);
        // Číslo pred slovom už je v zdroji („pridajte 1 vajce“): nič nedopĺňať; ak sedí s množstvom suroviny, je použitá.
        // číslo + najviac 2 slová (jednotka, prívlastok) tesne pred zmienkou, bez spojky medzi („2 žĺtky a mlieko“ nie)
        const num = before.match(/(?<!\bpo\s)((?:\d+(?:[,.]\d+)?|[½¼¾⅓⅔]|\d\/\d))\s+((?:[^\s,.;:]+\s+){0,2})$/); // „po ¼ pridávame“ nie je množstvo
        if (num && /(^|\s)(a|aj|alebo|s|so|z|zo)\s/i.test(" " + num[2])) num.length = 0;
        // „na kocky (asi 4x4 cm) nakrájané mäso“: rozmer kúska, nie množstvo mäsa.
        if (num?.length && (/\)|^\s*(cm|mm|°|min|hod|sek)/i.test(num[2]!) || /\d\s*x\s*$/i.test(before.slice(0, num.index)))) num.length = 0;
        // „okrem masla“, „bez cukru“, „namiesto smotany“: surovina sa práve nepridáva – žiadne množstvo.
        if (/(^|\s)(okrem|bez|namiesto|miesto)\s+([^\s,]+\s+)?$/i.test(before)) continue;
        // „Formu vymažte maslom a vysypte múkou“: na vymastenie formy, nie surovina do cesta.
        if (/(vymaž|vymaz|vymast|vytri|vytret|vysyp)\S*\s+([^\s,]+\s+)?$/i.test(before)) continue;
        // „do maslom vymazanej formy“: tuk na formu je aj za slovom.
        if (/^\s+(vymaz|vymaž|vymast|vytret)/i.test(text.slice(start + word.length))) continue;
        // „uvarenú zeleninu vyhoďte“: surovina sa vyhadzuje, nepridáva; „divoké korenie“ je zmes viacerých korenín.
        if (/^\s+(vyhoď|vyhodí|vyhodi)/i.test(text.slice(end)) || /divok\S*\s+$/i.test(before)) continue;
        // „prebytočnej vody“: voda, ktorá z cesta či tvarohu odchádza, nie surovina.
        if (/prebyto\S*\s+$/i.test(before)) continue;
        // Počet slovom („tri banány“, „dve vajcia“) je tiež množstvo zo zdroja.
        if (/(^|\s)(jeden|jedna|jedno|jednej|jednu|jednou|jedného|dva|dve|dvoch|dvoma|dvom|tri|troch|troma|štyri|štyroch|päť|šesť|pol)\s+([^\s,]+\s+)?$/i.test(before)) {
          seen.add(ing);
          hits.push({ ing, start, end, score: -100, part: false, adj: isAdj, quiet: true });
          break;
        }
        if (num?.length) {
          if (amountOf(ing)?.startsWith(num[1]!)) seen.add(ing);
          else partial.add(ing);
          // Množstvo je už v texte („300 ml smotany“): surovina sa len zvýrazní, bez zátvorky.
          hits.push({ ing, start, end, score: -100, part: false, adj: isAdj, quiet: true });
          break;
        }
        let score = sg && ing.group === sg ? 2 : 0;
        const adjW = words(ing).filter((w) => ADJ.test(w));
        // Prívlastok nájdený priamo v zmienke sa ráta, len ak tam je celý („kávou“ nie je „kávové“ zrná).
        const full = (w: string) => w.replace(/(ý|á|é|í|ej|ou|ých|ého|ú|ym|ými)$/i, "");
        const win = text.slice(Math.max(0, start - 30), start + word.length), off = start - Math.max(0, start - 30);
        if (adjW.some((w) => [...win.matchAll(new RegExp(`(^|[^${LETTER}])${esc(stem(w))}`, "gi"))].some((m) => {
          const at = m.index! + m[1]!.length;
          return at !== off || win.slice(at).toLowerCase().startsWith(full(w));
        }))) score += 3;
        // Vajcia po skoršom „žĺtku“/„bielku“: časť vajec už bola použitá („potrieme rozšľahaným vajíčkom“).
        const eggsUsed = ing.food === "vajce" && !scaled.some((o) => o.food === "zltok" || o.food === "bielok" || (o !== ing && o.food === "vajce")) &&
          steps.slice(0, si).some((p) => /(^|[^\p{L}])(žĺtk|žĺtok|bielk|bielok)/iu.test(p.text));
        hits.push({ ing, start, end, score, part: PART.test(before) || later.has(ing) || partial.has(ing) || eggsUsed || SPLIT_ORIG.test(ing.orig ?? ""), adj: isAdj });
        break;
      }
    }
    // Na jednom mieste len jedna surovina: najlepšia zhoda; pri rovnakej zhode dvoch surovín sa nedoplní nič.
    const byPos = new Map<number, Hit[]>();
    for (const h of hits) byPos.set(h.start, [...(byPos.get(h.start) ?? []), h]);
    const picked: Hit[] = [];
    for (const list of byPos.values()) {
      list.sort((a, b) => b.score - a.score);
      if (list.length > 1 && list[0]!.score === list[1]!.score) {
        if (list[0]!.quiet) { picked.push(list[0]!); continue; } // len zvýraznenie, „videné“ už rozhodla zmienka s číslom
        list.forEach((h) => seen.add(h.ing));
        continue;
      }
      picked.push(list[0]!);
    }
    if (!scaled.some((o) => o.food === "voda" || o.food === "vyvar")) {
      for (const m of text.matchAll(POUR)) {
        const start = m.index! + m[0].length - m[1]!.length;
        if (!picked.some((h) => h.start < start + m[1]!.length && start < h.end)) picked.push({ ing: { food: "voda", qty: 0, unit: "", label: m[1] } as unknown as Ingredient, start, end: start + m[1]!.length, score: -100, part: false, adj: false, quiet: true });
      }
    }
    picked.sort((a, b) => a.start - b.start);
    // „Všetky suroviny vložte do hrnca“ v kroku skupiny: jej suroviny sú použité (okrem tých za „okrem“).
    if (st.ingGroup) {
      for (const m of text.matchAll(ALL)) {
        if (/teplot|odváž|odmer|spoj/i.test(text.slice(m.index!, m.index! + m[0].length + 40))) continue;
        // „všetky suché ingrediencie“: len časť surovín skupiny, nie všetky
        if (/^(such|teku|sypk)/i.test(m[1] ?? "")) continue;
        const but = text.slice(m.index!).match(/okrem ([^.;:)]+)/i)?.[1] ?? "";
        for (const o of scaled) {
          const pat = nounPattern(o);
          if (o.group === st.ingGroup && !(pat && new RegExp(`(^|[^${LETTER}])(${pat})`, "i").test(but))) {
            seen.add(o);
            // Zmienka tej suroviny až za „všetky suroviny“ („…varíme, kým jablká zmäknú“) už nie je pridanie.
            for (let i = picked.length - 1; i >= 0; i--) if (picked[i]!.ing === o && picked[i]!.start > m.index!) picked.splice(i, 1);
          }
        }
      }
    }
    // Len zvýraznenie (bez množstva) nesmie prekryť skutočnú zmienku s množstvom.
    for (let i = picked.length - 1; i >= 0; i--) {
      const q = picked[i]!;
      // aj tesne pred ňou („arašidovým | maslom“ – prívlastok patrí k zmienke s množstvom)
      if (q.quiet && picked.some((o) => !o.quiet && o.start <= q.end + 1 && q.start < o.end)) picked.splice(i, 1);
    }
    const segs: StepSeg[] = [];
    let pos = 0;
    // Začiatok zvýraznenia: aj prívlastky pred slovom, ktoré sú v názve suroviny („kyslú | smotanu“, „nátierku z čerstvého | syra“).
    const markStart = (h: Hit) => {
      const src = `${h.ing.orig ?? ""} ${h.ing.label ?? ""}`.toLowerCase();
      let s = h.start;
      for (let n = 0; n < 4; n++) {
        const m = text.slice(pos, s).match(new RegExp(`(?:^|[^${LETTER}])([${LETTER}]+)(\\s+)$`, "i"));
        if (!m) break;
        const w = m[1]!.toLowerCase();
        if (w.length <= 2 ? !/^(z|zo)$/.test(w) : !src.includes(w.slice(0, Math.max(3, Math.min(5, w.length - 2))))) break;
        s -= m[1]!.length + m[2]!.length;
      }
      const lead = text.slice(s, h.start).match(/^(z|zo)\s+/i);
      return lead ? s + lead[0].length : s;
    };
    for (const h of picked) {
      // Prídavné meno vnútri názvu inej suroviny („kyselinu citrónovú“) nie je ďalšia surovina – nechá sa na neskôr.
      if (h.adj && h.start < pos && h.end <= pos) continue;
      const amt = h.quiet ? null : amountOf(h.ing);
      if (!h.quiet) seen.add(h.ing);
      if (!amt) {
        // Bez množstva (už je v texte, alebo „na posypanie“): surovina sa len zvýrazní.
        if (h.start >= pos) { segs.push({ text: text.slice(pos, h.end), mark: h.end - markStart(h) }); pos = h.end; }
        continue;
      }
      // Dve suroviny v jednej zmienke („kryštálového a vanilkového cukru“) → spoločná zátvorka.
      const last = segs[segs.length - 1];
      if (last && h.end <= pos) {
        last.amt = `${last.amt}, ${amt}`;
        if (!h.part) last.whole = [...(last.whole ?? []), h.ing];
        continue;
      }
      if (h.start < pos) continue;
      segs.push({ text: text.slice(pos, h.end), amt, part: h.part, mark: h.end - markStart(h), ...(h.part ? {} : { whole: [h.ing] }) });
      pos = h.end;
    }
    segs.push({ text: text.slice(pos) });
    return segs;
  });
}

/**
 * Suroviny, ktoré krok používa (s množstvom pre zvolené porcie): {odkazy} v texte, potom slová z textu.
 * Pri surovine vo viacerých skupinách (múka do omáčky aj do halušiek) rozhodne skupina odkazov v kroku,
 * inak tá bez vlastného ref. Krok môže suroviny určiť priamo (uses).
 */
export function stepFoods(st: Pick<Step, "text" | "uses" | "ingGroup">, scaled: Ingredient[], steps?: Pick<Step, "ingGroup">[], si?: number): Ingredient[] {
  const pick = new Set<Ingredient>();
  if (st.uses) {
    for (const k of st.uses) {
      const x = findRef(scaled, k);
      if (x) pick.add(x);
    }
  } else {
    const refs = [...st.text.matchAll(/\{([^}]+)\}/g)].map((m) => findRef(scaled, m[1]!)).filter((x): x is Ingredient => !!x);
    refs.forEach((x) => pick.add(x));
    // Skupina surovín kroku má prednosť („osoľte“ v kroku plnky je soľ plnky, nie soľ do cesta) – ako pri množstvách v texte.
    const ctx = new Set(refs.map((x) => x.group));
    if (st.ingGroup) ctx.add(st.ingGroup);
    const firstOf = new Map<string, number>();
    steps?.forEach((x, k) => { if (x.ingGroup && !firstOf.has(x.ingGroup)) firstOf.set(x.ingGroup, k); });
    // Surovina skupiny, ktorej kroky prídu až neskôr, nepatrí skoršiemu kroku inej skupiny (voda do cesta ≠ voda na zemiaky).
    const notYet = (x: Ingredient) => !!st.ingGroup && si != null && !!x.group && x.group !== st.ingGroup && si < (firstOf.get(x.group) ?? -1);
    const text = st.text.replace(/\{[^}]+\}/g, " ");
    for (const food of new Set(scaled.map((x) => x.food))) {
      if ([...pick].some((x) => x.food === food) || !SAID[food] || !said(food).test(text)) continue;
      const cand = scaled.filter((x) => x.food === food && x.note !== "do vody" && !notYet(x));
      const x = cand.find((c) => ctx.has(c.group)) ?? cand.find((c) => !c.ref) ?? cand[0];
      if (x) pick.add(x);
    }
  }
  return scaled.filter((x) => pick.has(x));
}

/* ------------------------------------------------------------------ overenie metódou „kotva“ */

/** Percentil zoradených hodnôt (lineárne medzi susednými). */
function pct(sorted: number[], p: number) {
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  return sorted[lo]! + (sorted[Math.min(lo + 1, sorted.length - 1)]! - sorted[lo]!) * (i - lo);
}

/** Základná porcia: najčastejší počet porcií v zdrojoch; pri zhode ten bližší k mediánu. */
export function basePortions(portions: number[]) {
  const count = new Map<number, number>();
  for (const p of portions) count.set(p, (count.get(p) ?? 0) + 1);
  const top = Math.max(...count.values());
  const med = pct([...portions].sort((a, b) => a - b), 0.5);
  return [...count].filter(([, c]) => c === top).map(([p]) => p).sort((a, b) => Math.abs(a - med) - Math.abs(b - med) || a - b)[0]!;
}

export type CheckRow = {
  foods: string[];
  /** Skupina s vlastnými zdrojmi (napr. „Halušky“); undefined = hlavné jedlo. */
  group?: string;
  /** Počet zdrojov, s ktorými sa riadok porovnáva. */
  all: number;
  /** Názov riadku, keď spája viac potravín (napr. „Tuk (olej, maslo)“). */
  label?: string;
  unit: "g" | "ks";
  /** V koľkých zdrojoch surovina je (a z koľkých). */
  count: number;
  share: number;
  /** Naše množstvo na základné porcie (null = surovinu nemáme). */
  ours: number | null;
  /** Množstvo vo zdrojoch prepočítané na naše porcie: celé rozpätie a bežné rozpätie (20.–80. percentil). */
  min: number | null;
  max: number | null;
  lo: number | null;
  hi: number | null;
  /** Koľko zdrojov uvádza množstvo (porovnáva sa od 4). */
  quantified: number;
  /** Naše množstvo nie je neobvyklé – je v Tukeyho hraniciach (null = neporovnáva sa). Malé množstvá (koreniny pod 1 g)
   * sa porovnávajú len hrubo: neobvyklé je až viac ako trojnásobok bežného. Do pravidla „najviac 1“ sa ráta toto. */
  typical: boolean | null;
  /** Naše množstvo je v pásme „bežne“ (20.–80. percentil) – len informácia. */
  usual: boolean | null;
  /** Tukeyho hranice (log škála): mimo nich je množstvo neobvyklé. */
  fenceLo: number | null;
  fenceHi: number | null;
  inRange: boolean | null;
};

export type CheckResult = {
  /** Zdroje hlavného jedla (bez skupín s vlastnými zdrojmi). */
  sources: number;
  sites: number;
  /** Skupiny s vlastnými zdrojmi: koľko zdrojov a webov, kotva skupiny. */
  groups: { name: string; sources: number; sites: number; anchor: string }[];
  base: number;
  rows: CheckRow[];
  /** Suroviny väčšiny (viac ako polovica zdrojov), ktoré v recepte chýbajú. */
  missing: string[];
  /** Naše suroviny, ktoré má menej ako 30 % zdrojov (voliteľné menej ako 20 %), alebo nie sú v porovnaní. */
  weak: string[];
  /** Úkony väčšiny, ktoré v postupe chýbajú. */
  actsMissing: string[];
  /** Počet úkonov väčšiny. */
  actsMajor: number;
  /** Koľko našich množstiev je neobvyklých (mimo Tukeyho hraníc). */
  outside: number;
  /** Prešiel kontrolou: chýba najviac 1 surovina väčšiny, najviac 1 neobvyklé množstvo, väčšina úkonov väčšiny. */
  ok: boolean;
  /** Zhoda 0–1: priemer (suroviny väčšiny, množstvá v bežnom rozpätí, úkony väčšiny). */
  score: number;
  parts: { ingredients: number; amounts: number; steps: number };
};

/** Skupina porovnania, do ktorej surovina patrí (undefined = hlavné jedlo). */
export function checkGroup(c: BookCheck, ing: Pick<Ingredient, "group">) {
  return ing.group && (c.groups?.[ing.group] || c.rows.some((x) => x.group === ing.group)) ? ing.group : undefined;
}

/** Riadok porovnania pre surovinu (podľa potraviny a skupiny). */
export function checkRow<T extends { foods: string | string[]; group?: string }>(c: BookCheck, rows: T[], ing: Pick<Ingredient, "food" | "group">) {
  const g = checkGroup(c, ing);
  return rows.find((x) => (typeof x.foods === "string" ? x.foods.split("+") : x.foods).includes(ing.food) && x.group === g);
}

/** Naše množstvo pre riadok porovnania (gramy alebo kusy). */
function ourAmount(r: Recipe, c: BookCheck, foods: string[], unit: "g" | "ks", group?: string) {
  let sum = 0;
  let found = false;
  for (const ing of r.ingredients) {
    // Soľ do vody na varenie (halušky) v jedle neostane – do porovnania nepatrí.
    if (!foods.includes(ing.food) || checkGroup(c, ing) !== group || ing.note === "do vody") continue;
    found = true;
    if (unit === "ks") sum += ing.unit === "ks" ? ing.qty : (toGrams(ing.food, ing.qty, ing.unit) ?? 0) / (FOODS[ing.food]?.g || 1);
    else sum += toGrams(ing.food, ing.qty, ing.unit) ?? 0;
  }
  return found ? sum : null;
}

/** Porovná recept so všetkými zdrojmi (suroviny, množstvá na porciu, úkony) a vypočíta zhodu. */
export function bookCheck(r: Recipe): CheckResult | null {
  const c: BookCheck | undefined = r.book?.check;
  if (!c) return null;
  const src = r.book!.sources;
  const inGroup = new Set(Object.values(c.groups ?? {}).flatMap((g) => [...g.src]));
  const main = src.map((s) => s.k).filter((k) => !inGroup.has(k));
  const of = (g?: string) => (g && c.groups?.[g] ? [...c.groups[g].src] : main);
  const sites = (letters: string[]) => new Set(src.filter((s) => letters.includes(s.k)).map((s) => s.site)).size;
  const base = c.whole || !c.portions[c.anchor] ? r.portions : c.portions[c.anchor]!;
  // Množstvo zdroja/naše na porovnanie: na porciu, na celý kus, alebo (pečenie) na 100 g základnej suroviny.
  const baseRow = c.base ? c.rows.find((x) => x.foods.split("+").includes(c.base!)) : undefined;
  const ourBase = baseRow ? ourAmount(r, c, baseRow.foods.split("+"), baseRow.unit) : null;
  const rows: CheckRow[] = c.rows.map((row) => {
    const foods = row.foods.split("+");
    const letters = of(row.group);
    const have = Object.keys(row.v).filter((k) => letters.includes(k));
    const per = have
      .filter((k) => row.v[k]! > 0)
      .map((k) => {
        if (baseRow) return baseRow.v[k] ? (row.v[k]! / baseRow.v[k]!) * 100 : NaN;
        if (c.whole) return row.v[k]!;
        return c.portions[k] ? (row.v[k]! / c.portions[k]!) * r.portions : NaN;
      })
      .filter((x) => Number.isFinite(x))
      .sort((a, b) => a - b);
    const raw = ourAmount(r, c, foods, row.unit, row.group);
    const ours = raw == null ? null : baseRow ? (ourBase ? (raw / ourBase) * 100 : null) : raw;
    const q = per.length;
    const min = q ? per[0]! : null;
    const max = q ? per[q - 1]! : null;
    const lo = q >= 4 ? pct(per, 0.2) : min;
    const hi = q >= 4 ? pct(per, 0.8) : max;
    const near = (x: number, y: number) => Math.abs(x - y) < 1e-6;
    const isBase = row === baseRow;
    const cmp = ours != null && ours > 0 && q >= 4 && !isBase;
    // na porciu (alebo na 100 g základu) pod 1 g = korenina: porovnáva sa len hrubo
    const tiny = cmp && pct(per, 0.5) / (baseRow || c.whole ? 1 : r.portions) < 1;
    // Neobvyklé množstvo = mimo Tukeyho hraníc na logaritmickej škále (kvartily ± 1,5 × medzikvartilové rozpätie);
    // pásmo lo–hi (20.–80. percentil) je len informácia „bežne“.
    const lg = per.filter((x) => x > 0).map(Math.log);
    const q1 = lg.length >= 4 ? pct(lg, 0.25) : null;
    const q3 = lg.length >= 4 ? pct(lg, 0.75) : null;
    const fenceLo = q1 != null && q3 != null ? Math.exp(q1 - 1.5 * (q3 - q1)) : null;
    const fenceHi = q1 != null && q3 != null ? Math.exp(q3 + 1.5 * (q3 - q1)) : null;
    return {
      foods, group: row.group, all: letters.length, label: row.label, unit: row.unit, count: have.length, share: have.length / letters.length,
      ours, min, max, lo, hi, quantified: q,
      fenceLo, fenceHi,
      usual: cmp ? (ours! >= lo! || near(ours!, lo!)) && (ours! <= hi! || near(ours!, hi!)) : null,
      typical: !cmp ? null : tiny ? ours! <= hi! * 3 : ours! >= fenceLo! * 0.999 && ours! <= fenceHi! * 1.001,
      inRange: cmp ? (ours! >= min! || near(ours!, min!)) && (ours! <= max! || near(ours!, max!)) : null,
    };
  });
  const name = (foods: string[]) => foods.map((f) => FOODS[f]?.name ?? f).join(" + ");
  const core = rows.filter((x) => x.share > 0.5);
  // soľ a korenie zdroje často v zozname neuvádzajú – ich chýbanie sa nepočíta
  const missing = core.filter((x) => x.ours == null && !x.foods.every((f) => f === "sol" || f === "korenie")).map((x) => name(x.foods));
  const weak: string[] = [];
  for (const ing of r.ingredients) {
    if (FOODS[ing.food]?.free) continue;
    const row = checkRow(c, rows, ing);
    if (!row || row.share < (ing.optional ? 0.2 : 0.3)) weak.push(ing.label || FOODS[ing.food]?.name || ing.food);
  }
  const majorActs = c.acts.filter((a) => a.src.length / of(a.group).length > 0.5);
  const actsMissing = majorActs.filter((a) => !a.step).map((a) => a.a);
  const compared = rows.filter((x) => x.typical != null);
  const parts = {
    ingredients: core.length ? (core.length - missing.length) / core.length : 1,
    amounts: compared.length ? compared.filter((x) => x.typical).length / compared.length : 1,
    steps: majorActs.length ? (majorActs.length - actsMissing.length) / majorActs.length : 1,
  };
  const outside = rows.filter((x) => x.typical === false).length;
  return {
    sources: main.length,
    sites: sites(main),
    groups: Object.entries(c.groups ?? {}).map(([g, x]) => ({ name: g, sources: x.src.length, sites: sites([...x.src]), anchor: x.anchor })),
    base,
    rows,
    missing,
    weak,
    actsMissing,
    actsMajor: majorActs.length,
    outside,
    ok: missing.length <= 1 && outside <= 1 && actsMissing.length <= Math.floor(majorActs.length / 2),
    score: (parts.ingredients + parts.amounts + parts.steps) / 3,
    parts,
  };
}
