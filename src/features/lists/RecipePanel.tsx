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
import { category, storeRouteOrder } from "@/lib/categories";
import { t, tn } from "@/i18n";
import { E, I, SwipeRow } from "@/mockup/ui";
import { eur } from "@/mockup/kit";
import { art as recipeArt } from "@/features/recipes/mk";
import type { Recipe } from "@/features/recipes/types";
import { formatAmount } from "@/features/recipes/logic";
import { recipeAmount, type RecipePart } from "./amounts";
import { qtyLabel, unitFamily } from "./qty";
import type { Item } from "./api";
import type { Estimator } from "./estimate";
import { EstWhy, fmtQty } from "./ListParts";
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
  onDelete,
  onHome,
  onForMe,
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
  /** Potiahnutie doľava: pri vybranom recepte odoberie len jeho potrebu, inak celú surovinu. */
  onDelete: (it: Item, recipeKey: string | null) => void;
  onHome: (it: Item) => void;
  /** „Aj pre mňa“: vlastná položka navyše (1 ks, alebo v gramoch/ml receptu – tie sa v nákupe sčítajú). */
  onForMe: (it: Item, quantity: number, unit: string | null) => void;
  /** Koľko z toho istého výrobku je v Mojich položkách („1 ks“, „500 g“), null = nič. */
  ownOf: (it: Item) => string | null;
  onMore: (it: Item) => void;
}) {
  const [sel, setSel] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  /** Surovina, pri ktorej sa vyberá „pre mňa navyše: 1 ks / 500 g“. */
  const [pick, setPick] = useState<string | null>(null);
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
    const r = marks.get(name);
    return r ? <RecipeMark r={r} /> : null;
  };
  const planOf = (key: string) => sections.find((s) => s.key === key)?.plan ?? null;
  const home = (cur ? sections.filter((s) => s.key === cur) : sections).filter((s) => s.home.length);

  const row = (l: Line) => {
    const it = l.it;
    const mine = cur ? (l.per.find((p) => p.key === cur) ?? null) : null;
    const others = cur ? l.per.filter((p) => p.key !== cur) : l.per;
    const e = showEstimate ? estimator.est(it, storeKey) : null;
    const isOpen = opened === it.id;
    // pod názvom: jeden recept = značka a názov; viac = značky s množstvami; pri vybranom recepte „ďalšie: …“
    const src =
      !cur && others.length === 1 ? (
        <span className="rp-one">
          {mk(others[0]!.name)}
          <span className="ell">{others[0]!.name}</span>
        </span>
      ) : others.length ? (
        <span className="rp-many">
          {cur ? <span className="rp-oth">{t("li.others")}</span> : null}
          {others.map((p) => (
            <span key={p.key} className="rp-pt">
              {mk(p.name)}
              {p.text ? <b>{p.text}</b> : null}
            </span>
          ))}
        </span>
      ) : null;
    const amount = mine ? mine.text || l.total : l.total;
    const own = ownOf(it);
    // „Aj pre mňa“ v jednotke receptu (500 g k 500 g = 1 kg v nákupe), alebo kus – ten ostane v nákupe zvlášť
    const wt = (recipeAmount(it)?.parts ?? []).find((p) => p.qty > 0 && ["g", "ml"].includes(unitFamily(p.unit))) ?? null;
    const wtLabel = wt ? formatAmount(wt.qty, wt.unit) : "";
    const forMe = (q: number, u: string | null) => {
      setPick(null);
      onForMe(it, q, u);
    };
    const under = mine && l.per.length > 1 ? t("li.together", { amount: l.total }) : rowPrices && e ? `~${eur(e.v)}` : null;
    return (
      <Fragment key={it.id}>
        <SwipeRow atMin onDelete={() => onDelete(it, cur)} onTap={() => setOpened(isOpen ? null : it.id)} cls={`${flash === it.id ? "flash" : ""}${isOpen ? " rp-on" : ""}`} enter={isNew(it)} leaving={isLeaving(it)}>
          <div className="row rp-row" aria-expanded={isOpen}>
            <span className="th">
              <E k={estimator.emoji(it.name, it.category_id)} />
            </span>
            <div className="tx">
              <b>{it.name}</b>
              {src ? <span className="sub rp-src">{src}</span> : null}
              {own ? (
                <span className="sub rp-src">
                  <span className="rp-pt rp-me">
                    <I n="pencil-simple" w="bold" />
                    {t("li.forYou", { qty: own })}
                  </span>
                </span>
              ) : null}
            </div>
            <span className="rp-amt">
              <b>{amount}</b>
              {under ? <small>{under}</small> : null}
            </span>
          </div>
        </SwipeRow>
        {isOpen && (
          <div className="rp-x">
            <ul className="rp-xl">
              {l.per.map((p) => {
                const plan = planOf(p.key);
                return (
                  <li key={p.key} className={cur && p.key !== cur ? "dim" : undefined}>
                    {mk(p.name)}
                    <span className="rp-xn">
                      <b>{p.name}</b>
                      {plan ? <small>{planLabel(findRecipe(p.key), plan.portions)}</small> : null}
                    </span>
                    <b className="rp-xa">{p.text || "—"}</b>
                  </li>
                );
              })}
              {l.per.length > 1 && (
                <li className="rp-xt">
                  <span>{t("li.forRecipesTotal")}</span>
                  <b className="rp-xa">{l.total}</b>
                </li>
              )}
            </ul>
            {e && (
              <div className="rp-xp">
                <span className="k">{t("li.estK")}</span>
                <b>~{eur(e.v)}</b>
                <EstWhy e={e} />
              </div>
            )}
            {pick === it.id ? (
              <div className="rp-xb rp-fm" role="group" aria-label={t("li.forMeAsk")}>
                <span className="rp-fml">{t("li.forMeAsk")}</span>
                <button type="button" className="chip" onClick={() => forMe(1, null)} aria-label={t("li.forMeAddAria", { qty: qtyLabel(1, null) })}>
                  +&nbsp;{qtyLabel(1, null)}
                </button>
                <button type="button" className="chip" onClick={() => forMe(wt!.qty, wt!.unit)} aria-label={t("li.forMeAddAria", { qty: wtLabel })}>
                  +&nbsp;{wtLabel}
                </button>
                <button type="button" className="chip plain rp-xm" onClick={() => setPick(null)} aria-label={t("li.forMeClose")}>
                  <I n="x" w="bold" />
                </button>
              </div>
            ) : (
            <div className="rp-xb">
              {itemHasNeeds(it) && (
                <button type="button" className="chip plain" onClick={() => onHome(it)}>
                  <I n="house" w="fill" />
                  {t("li.haveHome")}
                </button>
              )}
              <button type="button" className="chip plain" onClick={() => (wt ? setPick(it.id) : forMe(1, null))}>
                <I n="plus" w="bold" />
                {t("li.forMeToo")}
              </button>
              <button type="button" className="chip plain rp-xm" onClick={() => onMore(it)} aria-label={t("li.moreAbout", { name: it.name })}>
                <I n="dots-three" w="bold" />
              </button>
            </div>
            )}
          </div>
        )}
      </Fragment>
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
            <button
              type="button"
              key={s.key}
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
                <b>{s.name}</b>
                {meta ? <small>{meta}</small> : null}
              </span>
              {!many && (
                <span className="rsec-mb" aria-hidden="true">
                  <I n="dots-three" w="bold" />
                </span>
              )}
            </button>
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
      {showHome && home.length > 0 && (
        <p className="rsec-home">
          <I n="house" w="fill" />
          <span>
            <b>{t("li.homeLabel")}</b>{" "}
            {home.map((s, i) => (
              <Fragment key={s.key}>
                {i > 0 ? " · " : null}
                <span className="rp-hm">
                  {many ? mk(s.name) : null}
                  {s.home.join(", ")}
                </span>
              </Fragment>
            ))}
          </span>
        </p>
      )}
    </section>
  );
}

const itemHasNeeds = (it: Item) => !!recipeAmount(it);
