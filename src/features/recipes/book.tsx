/**
 * Recept z knihy v appke – prenesené z mockupu (prototyp/src/book.jsx): suroviny v skupinách s presným
 * množstvom, kroky s časom, ohňom a radami („Hotové je, keď“, „Pozor“, „Tip“),
 * alergény (odvodené zo surovín), náradie, skladovanie a zdroje, z ktorých recept vznikol. Fotky: Photos.tsx.
 */
import { Fragment, type ReactNode } from "react";
import { formatNumber, t, tn, type Key } from "@/i18n";
import { E, I } from "@/mockup/ui";
import type { Estimator } from "@/features/lists/estimate";
import { FOOD_EMOJI, FOODS } from "./foods";
import { bookCheck, recipeAllergens, stepAmounts, type CheckRow, type StepSeg } from "./kniha";
import { isFreeAmount, formatAmount, ingName, leadAmount, metric, prepItems, renderStep, roundQty, shopKey, scaleIngredients, scaleOrig, stepTimers, toGrams } from "./logic";
import { HomeTag, type IngRow } from "./mk";
import type { Ingredient, PrepHow, Recipe, Step } from "./types";

/** „2 h 30 min“ / „45 min“. */
export function duration(min: number) {
  if (min < 60) return t("rk.minutes", { min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? t("kb.hm", { h, m }) : t("kb.h", { h });
}

/** Množstvo s gramami pri lyžiciach a kusovej zelenine: „1 lyžica (7 g)“, „2 ks (240 g)“. */
export function bookAmount(ing: Ingredient) {
  // „podľa chuti“ len keď to recept sám uvádza – pri riadku „soľ“ sa nič nedopisuje.
  if (isFreeAmount(ing.unit) && ing.orig && !/chuti|potreb/i.test(ing.orig)) return "";
  const base = formatAmount(ing.qty, ing.unit);
  const food = FOODS[ing.food];
  const spoon = ing.unit === "lyzica" || ing.unit === "lyzicka";
  const piece = ing.unit === "ks" && !!food?.loose && !!food.g;
  if (!spoon && !piece) return base;
  const g = toGrams(ing.food, ing.qty, ing.unit);
  return g && g >= 1 ? `${base} (${formatNumber(roundQty(g, "g"))} g)` : base;
}

/** Pri riadku zo zdroja s lyžicou orientačné gramy („≈ 25 g“), aby bolo jasné, koľko to je; inak nič. */
export function spoonGrams(ing: Ingredient) {
  if (ing.unit !== "lyzica" && ing.unit !== "lyzicka") return "";
  const g = toGrams(ing.food, ing.qty, ing.unit);
  return g && g >= 1 ? t("kb.spoonGrams", { g: formatNumber(roundQty(g, "g")) }) : "";
}

/** Postup prípravy suroviny (podrecept) ako rozbaľovací blok – pri surovine, v postupe aj vo varení. */
export function PrepBox({ how, first }: { how: PrepHow; first?: boolean }) {
  return (
    <details className="bprep" onClick={(e) => e.stopPropagation()}>
      <summary>
        <I n="cooking-pot" />
        <span>{first ? t("kb.prepFirst", { name: how.title }) : t("kb.howTo")}</span>
        <I n="caret-down" cls="chev" />
      </summary>
      <div className="bprep-b">
        {how.ingredients?.length ? (
          <>
            <h4>{t("kb.prepIng")}</h4>
            <ul>
              {how.ingredients.map((x) => (
                <li key={x}>{metric(x)}</li>
              ))}
            </ul>
          </>
        ) : null}
        <h4>{t("kb.prepSteps")}</h4>
        <ol>
          {how.steps.map((x) => (
            <li key={x}>{metric(x)}</li>
          ))}
        </ol>
        {how.url ? (
          <a href={how.url} target="_blank" rel="noopener noreferrer">
            {t("kb.prepSource")}
          </a>
        ) : how.src ? (
          <p className="bprep-src">{t("kb.prepFrom", { src: how.src })}</p>
        ) : null}
      </div>
    </details>
  );
}

/** Suroviny, ktoré treba vopred pripraviť (majú postup prípravy). */
export const prepsOf = (r: Recipe) => r.ingredients.filter((x): x is Ingredient & { how: PrepHow } => !!x.how);

/** Suroviny v skupinách; ťuk prepne „mám doma“ (rovnako ako pri ostatných receptoch). */
export function BookIngredients({ r, portions, rows, est, onToggle }: { r: Recipe; portions: number; rows: IngRow[]; est: Estimator; onToggle: (row: IngRow) => void }) {
  // suroviny zápražky a pod. (robí sa doma) ako vlastná skupina – dajú sa odkliknúť „mám doma“, inak idú do nákupu
  const scaled = [...scaleIngredients(r, portions), ...prepItems(r.ingredients)];
  const groups = [...new Set(scaled.map((x) => x.group ?? ""))];
  return (
    <div className="bgroups">
      {groups.map((g) => (
        <div key={g} className="bgrp">
          {g && <div className="bgh part">{g}</div>}
          <div className="ings">
            {scaled
              .filter((x) => (x.group ?? "") === g)
              .map((ing, k) => {
                const food = FOODS[ing.food];
                const free = !!food?.free;
                // Riadok nákupu podľa rovnakého kľúča ako v nákupe (aj surovina mimo databázy potravín, napr. mangové pyré,
                // a samostatný výrobok ako cherry paradajky). Surovina z viacerých častí receptu má jeden riadok.
                const key = shopKey(ing);
                const row = free ? undefined : rows.find((x) => x.key === key);
                const home = !!row?.home;
                // Riadok zo zdroja sa ukáže presne (množstvo je jeho súčasťou), inak názov + množstvo zvlášť.
                const name = ing.orig ? scaleOrig(ing.orig, portions / r.portions) : metric(ing.label || ingName(ing));
                return (
                  <Fragment key={`${ing.food}${k}`}>
                  <div
                    className={`ing${home ? " home" : ""}${row?.pantry && !home ? " nohome" : ""}`}
                    onClick={() => row && onToggle(row)}
                    role={row ? "button" : undefined}
                    aria-pressed={row ? home : undefined}
                  >
                    <span className="th">
                      <E k={free ? "water" : (FOOD_EMOJI[ing.food] ?? est.emoji(food?.name ?? name, food?.cat))} />
                    </span>
                    <div className="tx">
                      <b>
                        {name}
                        {ing.optional && <span className="bopt">{t("kb.optional")}</span>}
                      </b>
                      <span className="sub">
                        {[ing.orig ? spoonGrams(ing) : bookAmount(ing), ing.note ? metric(ing.note) : ""].filter(Boolean).join(" · ")}
                        {row && <HomeTag x={row} first={!(ing.orig ? spoonGrams(ing) : bookAmount(ing)) && !ing.note} />}
                      </span>
                    </div>
                    {row ? (
                      <span className={`cbx${home ? " on" : ""}`} aria-hidden="true">
                        <I n="check" w="bold" />
                      </span>
                    ) : (
                      <span className="bfree">{t(food?.made ? "kb.made" : "kb.free")}</span>
                    )}
                  </div>
                  {/* návod na prípravu na celú šírku pod surovinou, nie stiesnený v stĺpci názvu */}
                  {ing.how && <PrepBox how={ing.how} />}
                  </Fragment>
                );
              })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Viac rád pri jednom kroku je v jednom texte, každá na novom riadku – appka ukáže každú v samostatnom políčku. */
export const boxLines = (s?: string) => (s ? s.split("\n").filter((x) => x.trim()).map(metric) : []);

/** „Hotové je, keď“, „Pozor“ a „Tip“ pri kroku (aj v režime varenia). */
export function StepBoxes({ st }: { st: Pick<Step, "done" | "warn" | "tip"> }) {
  return (
    <>
      {st.done && (
        <div className="sbx ok">
          <I n="check-circle" />
          <span>
            <b>{t("ck.doneWhen")}</b> {st.done}
          </span>
        </div>
      )}
      {boxLines(st.warn).map((x) => (
        <div key={x} className="sbx pz">
          <I n="warning" />
          <span>
            <b>{t("ck.warn")}</b> {x}
          </span>
        </div>
      ))}
      {boxLines(st.tip).map((x) => (
        <div key={x} className="sbx tip">
          <I n="lightbulb" />
          <span>
            <b>{t("ck.tip")}</b> {x}
          </span>
        </div>
      ))}
    </>
  );
}

export function StepChips({ st }: { st: Pick<Step, "text" | "timerMin" | "heat"> }) {
  // Každý čas úkonu v kroku zvlášť („1 h kysnúť“, „20 min dokysnúť“) – pokyn majiteľa 26. 11.
  const times = stepTimers(st.text, st.timerMin);
  if (!times.length && !st.heat) return null;
  return (
    <div className="schips">
      {times.map((x, k) => (
        <span key={k}>
          <I n="timer" />
          {x.label ? t("rk.timerFor", { time: duration(x.min), what: x.label }) : duration(x.min)}
        </span>
      ))}
      {st.heat && (
        <span>
          <I n="flame" />
          {st.heat}
        </span>
      )}
    </div>
  );
}

/** Kroky receptu z knihy s množstvami surovín priamo v texte (pri prvej zmienke suroviny), pre zvolené porcie. */
export function bookStepSegs(r: Recipe, portions: number): StepSeg[][] {
  const scaled = scaleIngredients(r, portions);
  const f = portions / r.portions;
  const amountOf = (ing: Ingredient) => {
    const lead = ing.orig ? leadAmount(scaleOrig(ing.orig, f)) : null;
    // „1 vanilkový cukor“ nemá v riadku jednotku – vtedy jednotka zo zoznamu surovín (balíček), nie „ks“.
    if (lead && !(/ ks$/.test(lead) && ing.unit && ing.unit !== "ks")) return lead;
    return ing.qty ? formatAmount(ing.qty, ing.unit) : null;
  };
  return stepAmounts(r.steps.map((st) => ({ ...st, text: renderStep(st.text, scaled) })), scaled, amountOf);
}

/** Množstvo s mernou jednotkou v texte kroku („300 ml“, „1 lyžicou“, „½ hrnčeka“) – nie teplota ani rozmer. */
const NUM = String.raw`\d+(?:[,.]\d+)?(?:\s*\/\s*\d+)?|[½¼¾⅓⅔]`;
const UNIT = String.raw`(?:g|kg|dkg|ml|l|dl|cl|ks|kus\p{L}*|lyžic\p{L}*|lyžíc|lyžičk\p{L}*|lyžičiek|PL|KL|ČL|hrnč\p{L}*|šálk\p{L}*|šálok|pohár\p{L}*|balíč\p{L}*|balen\p{L}*|štipk\p{L}*|štipiek|plátk\p{L}*|plátok|kock\p{L}*|kociek|strúč\p{L}*|hrst\p{L}*|hrsť|kvapk\p{L}*|zväz\p{L}*)`;
const QTY = String.raw`(?<![\p{L}\d])(?:${NUM})(?:\s*[–-]\s*(?:${NUM}))?\s*${UNIT}(?![\p{L}])`;
/** Množstvo v texte, za ktorým do dvoch slov nasleduje zvýraznená surovina („1 lyžicou krupicového | cukru“). */
const QTY_TAIL = new RegExp(String.raw`${QTY}(?:\s+\p{L}+){0,2}\s+$`, "u");
const QTY_NUM = new RegExp(String.raw`(?<![\p{L}\d,.])(?:${NUM})(?:\s*[–-]\s*(?:${NUM}))?\s+$`, "u");

/** Zvýrazní množstvá s jednotkou v obyčajnom texte. */
function qty(text: string) {
  const out: ReactNode[] = [];
  let pos = 0;
  for (const m of text.matchAll(new RegExp(QTY, "gu"))) {
    out.push(text.slice(pos, m.index), <span key={m.index} className="q">{m[0]}</span>);
    pos = m.index! + m[0].length;
  }
  out.push(text.slice(pos));
  return out;
}

/** Text kroku: surovina zo zoznamu jemne podfarbená spolu s množstvom („maslom (60 g)“, „300 ml smotany“). */
export function StepText({ segs }: { segs: StepSeg[] }) {
  return (
    <>
      {segs.map((x, k) => {
        let pre = x.mark ? x.text.slice(0, x.text.length - x.mark) : x.text;
        let ing = x.mark ? x.text.slice(x.text.length - x.mark) : "";
        const tail = ing && !x.amt ? pre.match(QTY_TAIL) : null;
        if (tail) { ing = tail[0] + ing; pre = pre.slice(0, pre.length - tail[0].length); }
        // Číslo tesne pred surovinou patrí k nej („2 vajíčka“, „2 | lyžice krupicového cukru“).
        const num = ing && !tail ? pre.match(QTY_NUM) : null;
        if (num) { ing = num[0] + ing; pre = pre.slice(0, pre.length - num[0].length); }
        const amt = x.amt && <span className="amt">({x.part ? t("kb.ofAmount", { a: x.amt }) : x.amt})</span>;
        return (
          <Fragment key={k}>
            {qty(pre)}
            {ing ? <span className="ingm">{qty(ing)}{amt && " "}{amt}</span> : amt && <> {amt}</>}
          </Fragment>
        );
      })}
    </>
  );
}

/** Text kroku s množstvami ako obyčajný text (zdieľanie). */
export const stepPlain = (segs: StepSeg[]) => segs.map((x) => x.text + (x.amt ? ` (${x.part ? t("kb.ofAmount", { a: x.amt }) : x.amt})` : "")).join("");

export function BookSteps({ r, portions }: { r: Recipe; portions: number }) {
  const segs = bookStepSegs(r, portions);
  const preps = prepsOf(r);
  return (
    <>
    {preps.map((x) => (
      <PrepBox key={x.how.title} how={x.how} first />
    ))}
    <ol className="bsteps">
      {r.steps.map((st, i) => (
        <Fragment key={i}>
          {/* Nadpis časti receptu („Krém“, „Poleva“) oddelí kroky, ktoré k nej patria. */}
          {st.group && st.group !== r.steps[i - 1]?.group && (
            <li className="bsec">
              <div className="bgh part">{st.group}</div>
            </li>
          )}
          <li>
            <span className="n">{i + 1}</span>
            <div className="grow">
              <p>
                <StepText segs={segs[i] ?? [{ text: st.text }]} />
              </p>
              <StepChips st={st} />
              <StepBoxes st={st} />
            </div>
          </li>
        </Fragment>
      ))}
    </ol>
    </>
  );
}

export function BookInfo({ r }: { r: Recipe }) {
  const b = r.book;
  if (!b) return null;
  const { allergens, check, unknown } = recipeAllergens(r);
  return (
    <div className="binfo grid">
      <div>
        <div className="bgh">{t("kb.allergens")}</div>
        {allergens.length ? (
          <div className="bal">
            {allergens.map((a) => (
              <span key={a}>{t(`kb.al.${a}` as Key)}</span>
            ))}
          </div>
        ) : (
          !unknown.length && <p>{t("kb.noAllergens")}</p>
        )}
        {unknown.length > 0 && <p>{t("kb.algUnknown", { names: unknown.map(metric).join(", ") })}</p>}
        {check.length > 0 && <p>{t("kb.checkPack", { names: check.join(", ") })}</p>}
      </div>
      {/* Náradie a skladovanie len keď ich zdroj uvádza – prázdny nadpis nie. */}
      {b.tools.length > 0 && (
        <div>
          <div className="bgh">{t("kb.tools")}</div>
          <p>{b.tools.join(" · ")}</p>
        </div>
      )}
      {b.store && (
        <div>
          <div className="bgh">{t("kb.store")}</div>
          <p>{b.store}</p>
        </div>
      )}
      {b.check && <BookCheckInfo r={r} />}
      <div>
        <div className="bgh">{tn(b.check ? "kb.compared" : "kb.sources", b.sources.length)}</div>
        <p>{b.check ? t("kb.comparedHint", { anchor: b.sources.find((s) => s.k === b.check!.anchor)?.name ?? "" }) : t("kb.sourcesHint")}</p>
        <div className="bsrc">
          {b.sources.map((s) => (
            <a key={s.k} href={s.url} target="_blank" rel="noopener noreferrer">
              <b>{s.k}</b>
              <span>
                {s.site} · {s.name}
              </span>
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Číslo do tabuľky porovnania: malé množstvá s desatinou, ostatné celé. */
const num = (v: number) => formatNumber(v, { maximumFractionDigits: v < 10 ? 1 : 0 });
const rowName = (x: CheckRow) => x.label ?? x.foods.map((f) => FOODS[f]?.name ?? f).join(" + ");

/** Ako recept vznikol (metóda „kotva“): zhoda, základný recept, naše množstvá oproti zdrojom a zmeny oproti základu. */
function BookCheckInfo({ r }: { r: Recipe }) {
  const res = bookCheck(r);
  const c = r.book?.check;
  if (!res || !c) return null;
  const anchor = r.book!.sources.find((s) => s.k === c.anchor);
  const rows = res.rows.filter((x) => x.ours != null);
  const unit = (x: CheckRow) => (c.base ? "g" : t(x.unit === "ks" ? "kb.unit.ks" : "kb.unit.g"));
  return (
    <div className="bchk">
      <div className="bgh">{t("kb.check")}</div>
      <p className="bchk-sum">
        <b>{t("kb.match", { pct: Math.round(res.score * 100) })}</b>
        <span>{t("kb.checkSum", { sources: res.sources, sites: res.sites })}</span>
      </p>
      {anchor && (
        <p>
          {t("kb.anchor", {
            name: anchor.name,
            site: anchor.site,
            votes: anchor.votes ? t("kb.votes", { rating: formatNumber(anchor.rating ?? 0, { maximumFractionDigits: 1 }), votes: formatNumber(anchor.votes) }) : "",
          })}
        </p>
      )}
      <p>
        {res.ok
          ? t("kb.verdictOk", { missing: res.missing.length, outside: res.outside, acts: `${res.actsMajor - res.actsMissing.length}/${res.actsMajor}` })
          : t("kb.verdictBad", { missing: res.missing.length, outside: res.outside })}
      </p>
      {res.groups.map((g) => {
        const a = r.book!.sources.find((s) => s.k === g.anchor);
        return a ? <p key={g.name}>{t("kb.groupAnchor", { group: g.name, name: a.name, site: a.site, sources: g.sources, sites: g.sites })}</p> : null;
      })}
      <p>
        {c.base
          ? t("kb.baseNote", { base: c.rows.find((x) => x.foods.split("+").includes(c.base!))?.label ?? FOODS[c.base]?.name ?? c.base })
          : t(c.whole ? "kb.wholeNote" : "kb.portionsNote", { portions: tn("rk.portions", r.portions) })}
      </p>
      <div className="bchk-tab" role="table" aria-label={t("kb.check")}>
        <div className="bchk-h" role="row">
          <span role="columnheader">{t("kb.colIng")}</span>
          <span role="columnheader">{t("kb.colOurs")}</span>
          <span role="columnheader">{t("kb.colUsual")}</span>
          <span role="columnheader">{t("kb.colIn")}</span>
        </div>
        {rows.map((x, i) => (
          <Fragment key={`${x.group ?? ""}:${x.foods.join("+")}`}>
            {x.group && x.group !== rows[i - 1]?.group && (
              <div className="bchk-g" role="row">
                <span role="cell">{x.group}</span>
              </div>
            )}
            <div className={`bchk-r${x.typical === false ? " out" : ""}`} role="row">
              <span role="cell">{rowName(x)}</span>
              <span role="cell">
                {x.ours ? `${num(x.ours)} ${unit(x)}` : t("rc.unit.toTaste")}
                {x.typical === false && <small>{t("kb.outside")}</small>}
              </span>
              <span role="cell">{x.lo != null && x.hi != null && x.quantified >= 4 ? `${num(x.lo)}–${num(x.hi)} ${unit(x)}` : "—"}</span>
              <span role="cell">{t("kb.inN", { n: x.count, all: x.all })}</span>
            </div>
          </Fragment>
        ))}
      </div>
      <p className="bchk-note">{t("kb.usualHint")}</p>
      {c.changes.length > 0 && (
        <>
          <div className="bgh">{t("kb.changes")}</div>
          <ul className="bchk-ch">
            {c.changes.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
