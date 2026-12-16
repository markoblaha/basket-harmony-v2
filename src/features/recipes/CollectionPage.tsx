/**
 * Recepty jednej kategórie / rýchleho výberu / zdroja – z mockupu (cookbook.jsx RecipeCollection).
 * Bod 13 (pokyn majiteľa 16. 12.): veľký nadpis, pod ním hľadanie v kategórii s tlačidlom filtra a podkategórie;
 * pás sa pri posúvaní prilepí hore. Zoradenie (Z toho, čo mám / Najrýchlejšie / Najlacnejšie) je vo filtri.
 */
import { useEffect, useMemo, useState } from "react";
import { useIncremental } from "@/components/useIncremental";
import { useNavigate, useParams, useSearchParams } from "react-router";
import { useBack, useScreenTitle } from "@/components/navStack";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { t, tn, type Key } from "@/i18n";
import { E, I, Back, MkHeader } from "@/mockup/ui";
import { Btn, eur } from "@/mockup/kit";
import { Skeleton } from "@/components/ui";
import { useFavorites, useRecipes } from "./api";
import { CHEAP, RCATS, RCOLS, RCard, SUBCATS, isCheap, useRecipeFacts } from "./mk";
import { interpretQuery, matchesFilters, matchesTerms, titleHits } from "./logic";
import { EMPTY, narrows, passes, sortRecipes, useRecipeFilter, type RFilter } from "./filter";
import { RecipeSearchBar } from "./RecipeFilter";
import type { Recipe } from "./types";

export function CollectionPage() {
  const { kind = "cat", id = "all" } = useParams();
  const { household } = useHousehold();
  const navigate = useNavigate();
  const recipes = useRecipes(household.id);
  const favs = useFavorites(household.id).data ?? new Set<string>();
  const { facts } = useRecipeFacts(household.id, recipes.all, recipes.find);
  const [rf, setRf] = useRecipeFilter();
  // Podkategória a hľadaný text sú v adrese (?sub=cheesecaky&q=…), aby sa po návrate z receptu obnovili.
  const [params, setParams] = useSearchParams();
  const subSel = params.get("sub");
  const qUrl = params.get("q") ?? "";
  const put = (sub: string | null, q: string) => {
    const p: Record<string, string> = {};
    if (sub) p.sub = sub;
    if (q) p.q = q;
    setParams(p, { replace: true });
  };
  const setSubSel = (s: string | null) => put(s, qUrl);
  const [q, setQ] = useState(qUrl);
  // Hľadá počas písania (krátko po poslednom písmene).
  useEffect(() => {
    if (q.trim() === qUrl) return;
    const tm = window.setTimeout(() => put(subSel, q.trim()), 250);
    return () => window.clearTimeout(tm);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const { title, sub, all, base, subs, terms } = useMemo(() => {
    let title = "";
    let sub = "";
    let all: Recipe[] = [];
    if (kind === "cat") {
      const c = RCATS.find((x) => x.id === id) ?? RCATS[RCATS.length - 1]!;
      title = t(`rk.cat.${c.id}` as Key);
      all = recipes.all.filter(c.test);
    } else if (kind === "col") {
      const c = RCOLS.find((x) => x.id === id) ?? RCOLS[0]!;
      title = t(`rk.col.${c.id}` as Key);
      // „Lacné“: z už spočítaných cien (zvyšok pribudne, keď sa dopočítajú vo voľnom čase).
      all = c.test ? recipes.all.filter(c.test) : recipes.all.filter((r) => isCheap(facts.peek(r.id)));
      if (c.id === "lacne") sub = t("rk.cheapSub", { price: eur(CHEAP) });
    } else {
      title = id;
      all = recipes.mine.filter((r) => (r.source || t("rk.srcMine")) === id);
    }
    // Podkategórie kategórie, ktoré majú aspoň jeden recept – filtre nad zoznamom.
    const subs = kind === "cat" ? (SUBCATS[id] ?? []).map((s) => ({ s, n: all.filter((r) => r.sub === s).length })).filter((x) => x.n > 0) : [];
    let base = subSel && subs.some((x) => x.s === subSel) ? all.filter((r) => r.sub === subSel) : all;
    // Hľadanie v kategórii: slová ako na hlavnej stránke („rýchle kuracie“ → filtre + slová), kategória je daná.
    const { terms, filters } = interpretQuery(qUrl);
    if (qUrl) base = base.filter((r) => matchesFilters(r, { ...filters, cat: null }) && matchesTerms(r, terms));
    return { title, sub, all, base, subs, terms };
  }, [kind, id, recipes, facts, subSel, qUrl]);
  const count = (f: RFilter) => base.filter((r) => passes(r, f)).length;
  // Triedi sa podľa už spočítaných údajov (peek) – výpočet celej knihy naraz by obrazovku na sekundy zamrazil;
  // zvyšok sa dopočíta vo voľnom čase a poradie sa raz spresní.
  const sorted = useMemo(
    () => sortRecipes(base.filter((r) => passes(r, rf)), rf.sort, (r) => facts.peek(r.id), qUrl ? (r) => titleHits(r, terms) : undefined),
    [base, rf, facts, qUrl, terms],
  );
  const { shown, sentinel } = useIncremental(sorted, `col/${kind}/${id}/${subSel ?? ""}/${qUrl}/${JSON.stringify(rf)}`);
  // Mriežka a podkategórie sa ukážu, až keď sú recepty načítané a (pri triedení podľa surovín či ceny) dopočítané –
  // inak sa najprv ukáže „0 receptov“, potom sa vloží riadok podkategórií a karty sa ešte raz preusporiadajú pod prstom
  // (CLS 0,71 na Polievkach, audit PERFORMANCE-006). Triedenie podľa času údaje nepotrebuje.
  const ready = !recipes.isPending && (rf.sort === "fast" || facts.done);
  // Riadok podkategórií je tam od začiatku (pevný zoznam kategórie, bez počtov), aby obsah pod ním neskočil.
  const back = useBack(t("recipes.title"));
  useScreenTitle(title);
  const chips: { s: string; n?: number }[] = ready ? subs : kind === "cat" ? (SUBCATS[id] ?? []).map((s) => ({ s })) : [];
  const filtered = !!qUrl || narrows(rf);

  return (
    <div className="stack">
      <MkHeader title={title} back={<Back label={back.label} onClick={back.go} />}>
        <p className="meta">
          {recipes.isPending ? "\u00a0" : filtered && ready ? t("rf.ofAll", { n: sorted.length, all: tn("rk.recipes", all.length) }) : tn("rk.recipes", all.length)}
          {sub && !recipes.isPending ? ` · ${sub}` : ""}
        </p>
      </MkHeader>
      <RecipeSearchBar q={q} onQ={setQ} placeholder={kind === "cat" && id !== "all" ? t("rf.searchIn", { name: title }) : t("rk.searchPh")} count={count}>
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
      </RecipeSearchBar>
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
                  fact={facts.get(r.id)}
                  onOpen={() => navigate(`/recipes/r/${encodeURIComponent(r.id)}`, { state: { ids: sorted.map((x) => x.id) } })}
                />
              ))}
              {sentinel}
            </div>
          ) : filtered ? (
            <div className="empty">
              <E k="cooking" s={64} />
              <b>{t("rf.emptyT")}</b>
              <p className="meta">{t("rf.emptyText")}</p>
              {narrows(rf) && (
                <Btn cls="soft" onClick={() => setRf({ ...EMPTY, sort: rf.sort })}>
                  <I n="x" w="bold" />
                  {t("rf.reset")}
                </Btn>
              )}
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
