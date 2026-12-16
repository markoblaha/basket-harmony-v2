/**
 * Recepty jednej kategórie / rýchleho výberu / zdroja – z mockupu (cookbook.jsx RecipeCollection):
 * triedenie Z toho, čo mám / Najrýchlejšie / Najlacnejšie.
 * Bod 13 (pokyn majiteľa 16. 12., návrh 13C s nadpisom 13A): pod veľkým nadpisom pole „Hľadať v kategórii“ a vedľa
 * neho filter (RecipeFilter.tsx), pod tým bubliny zoradenia a podkategórie – pri posune sa celé prilepí hore.
 */
import { useMemo, useState } from "react";
import { useIncremental } from "@/components/useIncremental";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useBack, useScreenTitle } from "@/components/navStack";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { t, tn, type Key } from "@/i18n";
import { E, I, Back, MkHeader, Seg } from "@/mockup/ui";
import { eur } from "@/mockup/kit";
import { Skeleton } from "@/components/ui";
import { useFavorites, useRecipes } from "./api";
import { CHEAP, RCATS, RCOLS, RCard, SUBCATS, isCheap, knownCost, useRecipeFacts } from "./mk";
import type { Recipe } from "./types";
import { interpretQuery, matchesTerms } from "./logic";
import { NO_FILTER, RecipeFilterSheet, filterCount, matchesRFilter, type RFilter } from "./RecipeFilter";

type Sort = "rec" | "fast" | "cheap";

export function CollectionPage() {
  const { kind = "cat", id = "all" } = useParams();
  const { household } = useHousehold();
  const navigate = useNavigate();
  const recipes = useRecipes(household.id);
  const favs = useFavorites(household.id).data ?? new Set<string>();
  const { facts } = useRecipeFacts(household.id, recipes.all, recipes.find);
  const [sort, setSort] = useState<Sort>("rec");
  const [q, setQ] = useState("");
  const [flt, setFlt] = useState<RFilter>(NO_FILTER);
  const [fOpen, setFOpen] = useState(false);
  const terms = useMemo(() => interpretQuery(q).terms, [q]);
  // Vybraná podkategória je v adrese (?sub=cheesecaky), aby sa po návrate z receptu obnovila.
  const [params, setParams] = useSearchParams();
  const subSel = params.get("sub");
  const setSubSel = (s: string | null) => setParams(s ? { sub: s } : {}, { replace: true });

  const { title, sub, list, subs, inCat } = useMemo(() => {
    let title = "";
    let sub = "";
    let list: Recipe[] = [];
    if (kind === "cat") {
      const c = RCATS.find((x) => x.id === id) ?? RCATS[RCATS.length - 1]!;
      title = t(`rk.cat.${c.id}` as Key);
      list = recipes.all.filter(c.test);
    } else if (kind === "col") {
      const c = RCOLS.find((x) => x.id === id) ?? RCOLS[0]!;
      title = t(`rk.col.${c.id}` as Key);
      // „Lacné“: z už spočítaných cien (zvyšok pribudne, keď sa dopočítajú vo voľnom čase).
      list = c.test ? recipes.all.filter(c.test) : recipes.all.filter((r) => isCheap(facts.peek(r.id)));
      if (c.id === "lacne") sub = t("rk.cheapSub", { price: eur(CHEAP) });
    } else {
      title = id;
      list = recipes.mine.filter((r) => (r.source || t("rk.srcMine")) === id);
    }
    // Podkategórie kategórie, ktoré majú aspoň jeden recept – filtre nad zoznamom.
    const subs = kind === "cat" ? (SUBCATS[id] ?? []).map((s) => ({ s, n: list.filter((r) => r.sub === s).length })).filter((x) => x.n > 0) : [];
    if (subSel && subs.some((x) => x.s === subSel)) list = list.filter((r) => r.sub === subSel);
    const inCat = list.length;
    // hľadanie a filter: „vo všetkých receptoch“ = celá kniha a moje recepty
    const base = flt.all ? recipes.all : list;
    list = base.filter((r) => matchesTerms(r, terms) && matchesRFilter(r, flt));
    return { title, sub, list, subs, inCat };
  }, [kind, id, recipes, facts, subSel, terms, flt]);
  const f = (r: Recipe) => facts.get(r.id);
  // Triedi sa podľa už spočítaných údajov (peek) – výpočet celej knihy naraz by obrazovku na sekundy zamrazil;
  // zvyšok sa dopočíta vo voľnom čase a poradie sa raz spresní.
  const sorted = useMemo(() => {
    const p = (r: Recipe) => facts.peek(r.id);
    const ratio = (r: Recipe) => {
      const x = p(r);
      return x ? x.have / Math.max(1, x.all) : 0;
    };
    return [...list].sort(
      sort === "fast" ? (a, b) => a.minutes - b.minutes : sort === "cheap" ? (a, b) => (knownCost(p(a)) ?? 99) - (knownCost(p(b)) ?? 99) : (a, b) => ratio(b) - ratio(a),
    );
  }, [list, sort, facts]);
  const { shown, sentinel } = useIncremental(sorted, `col/${kind}/${id}/${subSel ?? ""}/${sort}/${q}/${JSON.stringify(flt)}`);
  // Mriežka a podkategórie sa ukážu, až keď sú recepty načítané a (pri triedení podľa surovín či ceny) dopočítané –
  // inak sa najprv ukáže „0 receptov“, potom sa vloží riadok podkategórií a karty sa ešte raz preusporiadajú pod prstom
  // (CLS 0,71 na Polievkach, audit PERFORMANCE-006). Triedenie podľa času údaje nepotrebuje.
  const ready = !recipes.isPending && (sort === "fast" || facts.done);
  // Riadok podkategórií je tam od začiatku (pevný zoznam kategórie, bez počtov), aby obsah pod ním neskočil.
  const back = useBack(t("recipes.title"));
  useScreenTitle(title);
  const chips: { s: string; n?: number }[] = ready ? subs : kind === "cat" ? (SUBCATS[id] ?? []).map((s) => ({ s })) : [];

  return (
    <div className="stack">
      <MkHeader title={title} back={<Back label={back.label} onClick={back.go} />}>
        <p className="meta">
          {recipes.isPending ? "\u00a0" : tn("rk.recipes", inCat)}
          {sub && !recipes.isPending ? ` · ${sub}` : ""}
        </p>
      </MkHeader>
      <div className="bhm rc-stick">
        <div className="body">
        <div className="rc-sf">
          <label className="search rc-sq">
            <I n="magnifying-glass" w="bold" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={kind === "cat" ? t("rk.searchIn", { name: title }) : t("rf.searchHere")}
              aria-label={kind === "cat" ? t("rk.searchIn", { name: title }) : t("rf.searchHere")}
              enterKeyHint="search"
              onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
            />
            {q && (
              <button type="button" className="rc-qx" onClick={() => setQ("")} aria-label={t("rf.clearQ")}>
                <I n="x" w="bold" />
              </button>
            )}
          </label>
          <button type="button" className={`ib rc-fb${filterCount(flt) ? " on" : ""}`} onClick={() => setFOpen(true)} aria-label={t("rf.open", { n: filterCount(flt) })}>
            <I n="sliders-horizontal" w="bold" />
            {filterCount(flt) > 0 && <span className="rc-fn">{filterCount(flt)}</span>}
          </button>
        </div>
        {(q || filterCount(flt) > 0) && <p className="meta sm rc-found">{flt.all ? t("rf.foundAll", { n: list.length }) : tn("rk.recipes", list.length)}</p>}
        </div>
      </div>
      <div className="bhm rc-opts">
        <div className="body">
        <Seg<Sort>
          items={[
            ["rec", t("rk.sortHave")],
            ["fast", t("rk.sortFast")],
            ["cheap", t("rk.sortCheap")],
          ]}
          value={sort}
          onChange={setSort}
        />
        {chips.length > 1 && (
          <div className="chips">
            <button type="button" className={`chip${subSel ? "" : " on"}`} aria-pressed={!subSel} disabled={!ready} onClick={() => setSubSel(null)}>
              {t("rk.subAll")}
            </button>
            {chips.map(({ s, n }) => (
              <button type="button" key={s} className={`chip${subSel === s ? " on" : ""}`} aria-pressed={subSel === s} disabled={!ready} onClick={() => setSubSel(subSel === s ? null : s)}>
                {t(`rk.sub.${s}` as Key)}
                {n !== undefined && <span className="cn">{n}</span>}
              </button>
            ))}
          </div>
        )}
        </div>
      </div>
      <RecipeFilterSheet open={fOpen} onClose={() => setFOpen(false)} value={flt} onChange={setFlt} catName={kind === "cat" ? title : null} count={list.length} />
      <div className="bhm bhm-list">
        <div className="body">
          {!ready ? (
            <Skeleton kind="cards" />
          ) : sorted.length ? (
            <div className="rgrid2">
              {shown.map((r) => (
                <RCard
                  key={r.id}
                  r={r}
                  fav={favs.has(r.id)}
                  fact={f(r)}
                  onOpen={() => navigate(`/recipes/r/${encodeURIComponent(r.id)}`, { state: { ids: sorted.map((x) => x.id) } })}
                />
              ))}
              {sentinel}
            </div>
          ) : (
            <div className="empty">
              <E k="cooking" s={64} />
              <b>{t("rk.emptyCol")}</b>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
