/**
 * Panel „Na recepty“ v zozname (návrh 2, pokyn majiteľa 14. 12.).
 *
 * Hore karty receptov s farebným písmenom (to isté písmeno je pri surovinách a v nákupe); ťuk na kartu ukáže len
 * suroviny toho receptu. Pod nimi suroviny po oddeleniach, každá raz, vpravo presné množstvo z receptov (550 g + 200 g
 * = 750 g, rôzne jednotky vedľa seba, bez prepočtu na balenia) a pod názvom, z ktorého receptu je koľko. Ťuk na
 * surovinu ju rozbalí: recepty s porciami a množstvom, súčet, „Mám doma“ a „Aj pre mňa“. Množstvo z receptu sa ručne
 * nemení (mení ho počet porcií receptu); kto chce viac, pridá si vlastnú položku.
 * Výpočet množstiev je v amounts.ts (rovnaký pre zoznam, nákup aj odhad ceny), štýly v list-recipes.css.
 */
import { Fragment, useMemo, useState } from "react";
import { splitDish } from "@/lib/dishName";
import { category, storeRouteOrder } from "@/lib/categories";
import { t, tn } from "@/i18n";
import { E, I, SwipeRow } from "@/mockup/ui";
import { art as recipeArt } from "@/features/recipes/mk";
import type { Recipe } from "@/features/recipes/types";
import { recipeAmount, type RecipePart } from "./amounts";
import type { Item } from "./api";
import type { Estimator } from "./estimate";
import { fmtQty } from "./ListParts";
import { ItemAmt, ItemSub, extraByPart, productParts } from "./ItemLine";
import { RecipeMark, type TripRecipe } from "./recipeMarks";
import { recipeNeed } from "./recipeNote";
import type { RecipeSection } from "./recipeSections";

/** Koľko receptu sa varí: porcie, pri koláči výťažok zo stránky („1 cheesecake“), pri pečive kusy. */
export function planLabel(r: Recipe | undefined, portions: number) {
  const y = r?.book?.yield;
  if (y && r.book?.scale === "whole") return portions === r.portions ? y.replace(/\s*\(.*$/, "") : t("kb.times", { n: portions / r.portions });
  if (y && r.book?.scale === "piece") return tn("kb.pcs", portions);
  return tn("rc.portions", portions);
}

/** Surovina v paneli: položka, jej recepty s množstvami a spolu. */
type Line = { it: Item; per: RecipePart[]; total: string };

/** Staršia položka (bez needs): recepty podľa sekcií, potreba z poznámky, spolu = množstvo na kúpu. */
function lineOf(it: Item, secs: RecipeSection<Item>[]): Line {
  const a = recipeAmount(it);
  if (a) return { it, per: a.per, total: a.total };
  const need = recipeNeed(it.note).replace(t("rc.needed", { qty: "" }).trim(), "").trim();
  return { it, per: secs.filter((s) => s.rows.some((r) => r.it.id === it.id)).map((s) => ({ key: s.key, name: s.name, text: need })), total: fmtQty(it.quantity, it.unit) };
}

export function RecipePanel({
  sections,
  marks,
  findRecipe,
  estimator,
  storeKey,
  showEstimate,
  rowPrices,
  showHome,
  gl,
  flash,
  isNew,
  isLeaving,
  onRecipeMenu,
  onHome,
  onBuyHome,
  ownOf,
  onMore,
}: {
  sections: RecipeSection<Item>[];
  /** Značky receptov podľa názvu (listRecipeMarks) – rovnaké ako v nákupe. */
  marks: Map<string, TripRecipe>;
  findRecipe: (id: string) => Recipe | undefined;
  estimator: Estimator;
  storeKey: string | null;
  /** Odhad ceny zapnutý (cena v rozbalení). */
  showEstimate: boolean;
  /** Cena aj pri riadku (Nastavenia → Ceny pri položkách). */
  rowPrices: boolean;
  /** „Doma máte“ pod surovinami (Nastavenia). */
  showHome: boolean;
  gl: string;
  flash: string | null;
  isNew: (it: Item) => boolean;
  isLeaving: (it: Item) => boolean;
  onRecipeMenu: (key: string) => void;
  onHome: (it: Item) => void;
  /** „Kúpiť“ v päte Máte doma: surovina sa vráti do nákupu. */
  onBuyHome: (k: string, name: string) => void;
  /** Vlastné položky toho istého výrobku (Moje položky) a ich množstvo spolu („1 ks“, „200 g“). */
  ownOf: (it: Item) => { text: string | null; items: Item[]; by?: string };
  onMore: (it: Item) => void;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const selSec = sel ? (sections.find((s) => s.key === sel) ?? null) : null;
  // vybraný recept medzitým zmizol (odstránený zo zoznamu) → späť na všetky
  const cur = selSec ? sel : null;

  // každá surovina raz (aj keď je pre viac receptov), po oddeleniach v poradí ako v obchode
  const lines = useMemo(() => {
    const seen = new Map<string, Line>();
    for (const s of sections) for (const r of s.rows) if (!seen.has(r.it.id)) seen.set(r.it.id, lineOf(r.it, sections));
    return [...seen.values()];
  }, [sections]);
  const shown = cur ? lines.filter((l) => l.per.some((p) => p.key === cur)) : lines;
  const cats = [...new Set(shown.map((l) => l.it.category_id))].sort((a, b) => storeRouteOrder(a) - storeRouteOrder(b));

  const mk = (name: string) => {
    if (marks.size < 2) return null;
    const r = marks.get(name);
    return r ? <RecipeMark r={r} /> : null;
  };
  // máte doma: každá surovina raz (kľúč k), s receptmi, pre ktoré ju máte
  const homeAll = useMemo(() => {
    const m = new Map<string, { k: string; n: string; recipes: string[] }>();
    for (const s of cur ? sections.filter((x) => x.key === cur) : sections)
      for (const h of s.home) {
        const x = m.get(h.k) ?? { k: h.k, n: h.n, recipes: [] };
        x.recipes.push(s.name);
        m.set(h.k, x);
      }
    return [...m.values()].sort((a, b) => a.n.localeCompare(b.n, "sk"));
  }, [sections, cur]);
  const [homeOpen, setHomeOpen] = useState(false);

  const row = (l: Line) => {
    const it = l.it;
    const mine = cur ? (l.per.find((p) => p.key === cur) ?? null) : null;
    const others = cur ? l.per.filter((p) => p.key !== cur) : l.per;
    const { text: own, items: ownItems, by: ownBy } = ownOf(it);
    // Cena v riadku: surovina + navyše toho istého výrobku (len keď majú cenu obe, inak by súčet klamal).
    const es = rowPrices && showEstimate ? [it, ...ownItems].map((x) => estimator.est(x, storeKey)) : [];
    const price = es.length && es.every(Boolean) ? es.reduce((a, x) => a + x!.v, 0) : null;
    const e0 = rowPrices && showEstimate ? estimator.est(it, storeKey) : null;
    const multi = marks.size > 1;
    // Druhý riadok: pri viacerých zdrojoch recepty s množstvami; pri jednom recepte v zozname výrobok z bločku.
    const src = cur
      ? others.map((p) => ({ key: p.key, node: <>{mk(p.name)}<b>{p.text || p.name}</b></> }))
      : others.length > 1
        ? others.map((p) => ({ key: p.key, node: <>{mk(p.name)}<b>{p.text || "—"}</b></> }))
        : multi && others[0]
          ? [{ key: others[0].key, node: <>{mk(others[0].name)}{splitDish(others[0].name, 0).main}</> }]
          : [];
    const amount = mine ? mine.text || l.total : l.total;
    return (
      <SwipeRow
        key={it.id}
        atMin
        onDelete={() => onHome(it)}
        delAs={{ icon: "house", label: t("li.swHome") }}
        onTap={() => onMore(it)}
        cls={flash === it.id ? "flash" : ""}
        enter={isNew(it)}
        leaving={isLeaving(it)}
      >
        <div className="row rp-row">
          <span className="th">
            <E k={estimator.emoji(it.name, it.category_id)} />
          </span>
          <div className="tx">
            <b>{it.name}</b>
            <ItemSub parts={[...(cur && others.length ? [{ key: "oth", node: t("li.others"), tone: "ter" as const }] : []), ...src, extraByPart(own, ownBy)]} quiet={productParts(e0, storeKey)} />
          </div>
          <ItemAmt main={amount} extra={own} price={price} />
        </div>
      </SwipeRow>
    );
  };
  const many = sections.length > 1;
  return (
    <section className="rgrp rp" aria-label={t("li.forRecipes")}>
      <div className="rp-head">
        <b>{t("li.forRecipes")}</b>
        <small>
          {tn("rk.ingredients", lines.length)} · {t("li.exactFromRecipes")}
        </small>
      </div>
      <div className={`rp-cards${many ? "" : " one"}`}>
        {sections.map((s) => {
          const r = findRecipe(s.key);
          const a = recipeArt(r ?? { id: s.key, name: s.name, mine: false });
          const on = cur === s.key;
          const meta = [s.plan ? planLabel(r, s.plan.portions) : null, s.rows.length ? null : t("li.allHome")].filter(Boolean).join(" · ");
          return (
            <div key={s.key} className={`rp-cw${many ? " has-m" : ""}`}>
            <button
              type="button"
              className={`rp-card${on ? " on" : ""}${cur && !on ? " dim" : ""}`}
              // jeden recept nemá čo filtrovať – karta otvorí jeho možnosti
              onClick={() => (many ? setSel(on ? null : s.key) : onRecipeMenu(s.key))}
              aria-pressed={many ? on : undefined}
              aria-label={many ? t("li.onlyRecipe", { name: s.name }) : t("li.recipeOptions", { name: s.name })}
            >
              <span className={`rp-th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>
                {!a.pic && <E k={a.e} />}
                <span className="rp-thm">{mk(s.name)}</span>
              </span>
              <span className="rp-ct">
                {/* na karte jedlo bez prílohy/spresnenia v zátvorke – celý názov je v recepte a v čítačke */}
                <b>{splitDish(s.name, 0).main}</b>
                {meta ? <small>{meta}</small> : null}
              </span>
              {!many && (
                <span className="rsec-mb" aria-hidden="true">
                  <I n="dots-three" w="bold" />
                </span>
              )}
            </button>
            {/* Menu receptu je vždy na karte (pri jednom aj viacerých receptoch) – predtým len cez filter. */}
            {many && (
              <button type="button" className="rp-cm" onClick={() => onRecipeMenu(s.key)} aria-label={t("li.recipeOptions", { name: s.name })}>
                <I n="dots-three" w="bold" />
              </button>
            )}
            </div>
          );
        })}
      </div>
      {cur && selSec && (
        <div className="rp-fil">
          {mk(selSec.name)}
          <button type="button" className="rp-fn" onClick={() => onRecipeMenu(selSec.key)} aria-label={t("li.recipeOptions", { name: selSec.name })}>
            <span className="ell">{selSec.name}</span>
            <I n="dots-three" w="bold" />
          </button>
          <button type="button" className="chip plain" onClick={() => setSel(null)}>
            {t("li.allRecipes")}
          </button>
        </div>
      )}
      {cats.length > 0 && (
        <div className={`lst rp-lst${gl}`}>
          {cats.map((c) => (
            <Fragment key={c}>
              <div className="rp-cat">{category(c).name}</div>
              {shown.filter((l) => l.it.category_id === c).map(row)}
            </Fragment>
          ))}
        </div>
      )}
      {showHome && homeAll.length > 0 && (
        // „Nekupuje sa – máte doma“ (bod 10): každá surovina raz, aj keď ju máte doma pre viac receptov. Zbalené ukáže
        // len mená v jednom riadku; rozbalené pri každej „Kúpiť“ – surovina sa vráti do nákupu (opak potiahnutia).
        <div className={`rp-home${homeOpen ? " open" : ""}`}>
          <button type="button" className="rp-hb" aria-expanded={homeOpen} onClick={() => setHomeOpen((o) => !o)}>
            <I n="house" w="fill" />
            <span className="rp-ht">
              <b>{t("li.homeHead", { n: homeAll.length })}</b>
              {!homeOpen && <small>{homeAll.map((h) => h.n).join(", ")}</small>}
            </span>
            <I n={homeOpen ? "caret-up" : "caret-down"} w="bold" />
          </button>
          {homeOpen && (
            <div className="rp-hl">
              {homeAll.map((h) => (
                <div key={h.k} className="rp-hr">
                  <span className="rp-hn">
                    {h.n}
                    {many ? <span className="rp-hm">{h.recipes.map(mk)}</span> : null}
                  </span>
                  <button type="button" className="chip sm rp-buy" onClick={() => onBuyHome(h.k, h.n)}>
                    <I n="plus" w="bold" />
                    {t("li.homeBuy")}
                  </button>
                </div>
              ))}
              <p className="rp-hnote">{t("li.homeNote")}</p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

