/**
 * Obrazovka zoznamu – prenesená z mockupu 1:1 (prototyp/src/lists.jsx ListScreen): hlavička so Späť,
 * ľuďmi a ⋯, veľký názov s obchodom a dňom, karta „Odhad nákupu“ s tlačidlom Nakupovať, položky
 * (potiahnutie +1/−1, ťuk na množstvo = − / +, ťuk na riadok = detail), skupiny receptov, „V košíku“
 * a dole pole na pridávanie. Nákup, žiadosti a sledovanie rieši ShoppingPage.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
import { useNavigate } from "react-router";
import { useBack, useScreenTitle } from "@/components/navStack";
import { useToast } from "@/components/toast";
import { errorMessage } from "@/lib/errors";
import { t, tn } from "@/i18n";
import { useSetting } from "@/lib/settings";
import { useTheme } from "@/theme/ThemeProvider";
import { DishTitle, E, I, IB, Back, useScrolled } from "@/mockup/ui";
import { useListTitle } from "./useListTitle";
import { shortDish } from "@/lib/dishName";
import { HelpBtn } from "@/features/help/Help";
import { Avatars, Btn, eur0, relDay, storeName } from "@/mockup/kit";
import { openVoice } from "@/features/voice/open";
import type { RecipePlan } from "@/features/recipes/api";
import { itemNeeds, recipeRemoval, restoreEntry, toListEntry } from "@/features/recipes/logic";
import { recipeRows, type HomeFn } from "@/features/recipes/mk";
import { useItemHome, usePlanRecipes, useRecipes, type HomeItem } from "@/features/recipes/api";
import { useListPlans } from "@/features/recipes/useListEntries";
import { useDeleteItem, useUpdateItem, type Item, type ShoppingList } from "./api";
import { estLabel, listTotals, useEstimator } from "./estimate";
import { StoreCompareTip } from "./StoreCompare";
import { Composer, ItemRow, ItemSheet, PriceLine, useRestoreItem } from "./ListParts";
import { ListMenuSheet } from "./ListMenuSheet";
import { noteExtras, recipeNeed } from "./recipeNote";
import { listSections, shopGroups, shopKeyOf } from "./recipeSections";
import { recipeTrip } from "./recipeTrip";
import { RecipeInListSheet } from "./RecipeInList";
import { RecipePanel } from "./RecipePanel";
import { listRecipeMarks } from "./recipeMarks";
import { recipeAmount, recipeAmountOf } from "./amounts";
import { qtyLabel } from "./qty";
import type { AddOutcome, FailedAdd } from "./useSmartAdd";

type SmartAdd = (input: {
  name: string;
  quantity?: number | null;
  unit?: string | null;
  note?: string | null;
  categoryId?: string | null;
  quiet?: boolean;
  instant?: boolean;
}) => Promise<AddOutcome>;

export function ListView({
  list,
  items,
  householdId,
  me,
  names,
  people,
  storeKey,
  recipePlans,
  active,
  someoneElse,
  iAmShopping,
  shopperName,
  startPending,
  onShop,
  onWatch,
  elsewhere,
  requestsTop,
  itemsState,
  itemsError,
  smartAdd,
  landed,
  otherLists,
  failed,
  onRetry,
  onDiscard,
}: {
  list: ShoppingList;
  items: Item[];
  householdId: string;
  me: string;
  names?: Map<string, string>;
  people: { id: string; name: string }[];
  storeKey: string | null;
  recipePlans: RecipePlan[];
  active: boolean;
  someoneElse: boolean;
  iAmShopping: boolean;
  shopperName: string | null;
  startPending: boolean;
  onShop: () => void;
  onWatch: () => void;
  elsewhere: { id: string; name: string } | null;
  requestsTop: ReactNode;
  itemsState: "loading" | "error" | "ok";
  itemsError: ReactNode;
  smartAdd: SmartAdd;
  landed: { id: string; n: number } | null;
  otherLists: ShoppingList[];
  failed: FailedAdd[];
  onRetry: (f: FailedAdd) => void;
  onDiscard: (f: FailedAdd) => void;
}) {
  const navigate = useNavigate();
  // Späť tam, odkiaľ bol zoznam otvorený (Domov aj Nákupy); recept otvorený zo zoznamu ukáže „‹ názov zoznamu“.
  const back = useBack(t("nav.lists"));
  // Rovnaký názov ako karta na Domove a v Nákupoch (zoznam z receptu s 2+ receptami = „Nákup na recepty“).
  const listName = useListTitle(householdId);
  const title = listName(list);
  useScreenTitle(shortDish(title));
  const toast = useToast();
  const scrolled = useScrolled();
  const g = useTheme().style === "glass";
  const gl = g ? " glass2" : "";
  const estimator = useEstimator(householdId);
  const [showEstimate] = useSetting("estimate");
  const [rowPrices] = useSetting("rowPrices");
  const [showHome] = useSetting("homeSection");
  const update = useUpdateItem(list.id);
  const remove = useDeleteItem(list.id);
  const restore = useRestoreItem();
  const fail = useCallback((err: unknown) => toast.show(errorMessage(err), "error"), [toast]);

  // Ťuk na množstvo ukáže − / + na 6 s (mockup).
  const [sel, setSel] = useState<string | null>(null);
  useEffect(() => {
    if (!sel) return;
    const tm = setTimeout(() => setSel(null), 6000);
    return () => clearTimeout(tm);
  }, [sel, items]);
  const [sheet, setSheet] = useState<{ id: string; open: boolean } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Pole pri písaní sa drží nad klávesnicou; spodný okraj zoznamu podľa výšky doku.
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    document.body.classList.toggle("kb-typing", typing);
    return () => document.body.classList.remove("kb-typing");
  }, [typing]);
  const dockRef = useRef<HTMLDivElement>(null);
  const [dockH, setDockH] = useState(170);
  useEffect(() => {
    const el = dockRef.current?.querySelector(".dock") as HTMLElement | null;
    if (!el || typeof ResizeObserver === "undefined") return;
    // okno pridávania (celá obrazovka) výšku doku nemení – zoznam pod ním neposkočí
    const ro = new ResizeObserver(() => !el.classList.contains("addwin") && setDockH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Riadok, do ktorého dopadlo pridanie, krátko zasvieti.
  const [flash, setFlash] = useState<string | null>(null);
  const lastLanded = useRef<string | null>(null);
  useEffect(() => {
    if (!landed) return;
    lastLanded.current = landed.id;
    setFlash(landed.id);
    const tm = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(tm);
  }, [landed]);
  // Po zatvorení okna písania naposledy pridaná položka v zozname ešte raz zasvieti (11A) – inak človek nevidí, kam dopadla.
  const wasTyping = useRef(false);
  useEffect(() => {
    const was = wasTyping.current;
    wasTyping.current = typing;
    if (!was || typing || !lastLanded.current) return;
    const id = lastLanded.current;
    lastLanded.current = null;
    setFlash(id);
    const tm = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(tm);
  }, [typing]);

  // Pridanie bublinou „Často kupuješ“ alebo písaním (bod 11, pokyn majiteľa 16. 12.): pri zozname s receptami sa
  // obrazovka posunie tak, že hlavička „Položky navyše“ je hore pod lištou (nové položky sú na jej začiatku). Keď už
  // hore je, ďalšie pridania obrazovkou nehýbu – len zasvieti pridaný riadok. Pod sekciu sa pridá voľné miesto, aby
  // sa dala posunúť až hore aj na konci zoznamu.
  const ownRef = useRef<HTMLElement>(null);
  const [ownPad, setOwnPad] = useState(false);
  useEffect(() => {
    const el = ownRef.current;
    if (!landed || typing || !el) return;
    const nav = document.querySelector(".bhm .nb")?.getBoundingClientRect().bottom ?? 0;
    const top = el.getBoundingClientRect().top;
    if (top >= nav - 6 && top < nav + 60) return;
    setOwnPad(true);
    requestAnimationFrame(() => el.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }));
  }, [landed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Odškrtnuté položky sa odstránia až po chvíli – dovtedy sa dá Vrátiť.
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const pendingDel = useRef<{ ids: string[]; tm: ReturnType<typeof setTimeout> } | null>(null);
  const flushDel = useCallback(() => {
    const p = pendingDel.current;
    if (!p) return;
    clearTimeout(p.tm);
    pendingDel.current = null;
    for (const id of p.ids) remove.mutate(id, { onError: fail });
  }, [remove, fail]);
  useEffect(() => () => flushDel(), [flushDel]);

  const open = items.filter((i) => i.status === "OPEN");
  // Na vykreslenie: aj práve zmiznuté položky (riadok sa ešte plynulo zbalí), nové položky sa rozbalia.
  const { rows: shownOpen, leaving } = useWithLeaving(open);
  const seen = useRef<Set<string> | null>(null);
  if (seen.current === null && itemsState === "ok") seen.current = new Set(items.map(rowKey));
  useEffect(() => {
    if (seen.current) for (const i of items) seen.current.add(rowKey(i));
  });
  const done = items.filter((i) => i.status !== "OPEN" && !hidden.has(i.id)).sort((a, b) => (b.purchased_at ?? "").localeCompare(a.purchased_at ?? ""));

  // Zoznam po receptoch: vlastné položky (najnovšie hore) a pod nadpisom každého receptu jeho suroviny s tým, koľko
  // chce ten recept; výrobok pre viac receptov je pod každým z nich („aj na: …“). Pozri recipeSections.ts.
  const { own: loose, sections } = useMemo(() => {
    const r = listSections(shownOpen, recipePlans);
    return { own: [...r.own].sort((a, b) => b.created_at.localeCompare(a.created_at)), sections: r.sections };
  }, [shownOpen, recipePlans]);
  // každá surovina z receptov raz (aj keď je pre viac receptov)
  // Nadpis: „Nákup na 2 recepty“ a pod ním „+ položky navyše“, keď sú v zozname aj vlastné položky (pokyn 15. 12.).
  const trip = recipeTrip(list.name, recipePlans.map((p) => p.recipe_name), loose.length > 0);
  const recipeLines = useMemo(() => [...new Map(sections.flatMap((x) => x.rows.map((r) => [r.it.id, r.it] as const))).values()], [sections]);
  // Značky receptov (písmeno a farba) – rovnaké v zozname aj v nákupe, zo všetkých položiek aj plánov.
  const marks = useMemo(() => new Map(listRecipeMarks(items, recipePlans.map((p) => p.recipe_name)).map((r) => [r.name, r])), [items, recipePlans]);
  const [recipeSheet, setRecipeSheet] = useState<string | null>(null);
  const recipeSec = recipeSheet ? (sections.find((x) => x.key === recipeSheet) ?? null) : null;

  // Odhad po výrobkoch (bod 8, odporúčanie 8B – majiteľ ho nekomentoval): rovnaké počty ako v nákupe (vlastné
  // „Vajcia“ + vajcia z receptov = jeden výrobok). Výrobok má cenu, len keď ju majú všetky jeho položky; inak je
  // medzi „bez ceny“ menom. Žiadne rozpätie „od – do“: suma je len za to, čo appka naozaj pozná.
  const estG = useMemo(() => {
    const gs = shopGroups(open).map((g) => {
      const es = g.items.map((i) => estimator.est(i, storeKey));
      return { key: g.key, name: g.name, v: es.every(Boolean) ? es.reduce((a, e) => a + e!.v, 0) : null };
    });
    const priced = gs.filter((g) => g.v != null);
    return { gs, n: gs.length, priced: priced.length, v: priced.reduce((a, g) => a + g.v!, 0), missing: gs.filter((g) => g.v == null).map((g) => g.name) };
  }, [open, estimator, storeKey]);
  const tot = listTotals(open, estimator.est, storeKey);
  const cartTot = showEstimate && !open.length && done.length ? listTotals(done, estimator.est, storeKey) : null;
  // Veľké číslo len suma („~12 €“); koľko položiek má cenu, je v riadku pod ním („5 z 19 položiek s cenou“) –
  // „~12 € za 5 z 19“ sa na úzkom telefóne vedľa tlačidla Nakupovať nezmestilo.
  const mainTot = showEstimate && tot.priced ? tot : cartTot?.priced ? cartTot : null;
  const estMain: { text: string; zero?: boolean } | null = mainTot
    ? { text: `~${eur0(mainTot === tot ? estG.v : mainTot.v)}` }
    : !open.length && !done.length
      ? { text: eur0(0), zero: true }
      : null;
  const estWord = !open.length ? t("li.allInCartT") : showEstimate ? t("li.noPriceYet") : tn("li.items", open.length);
  const labelOf = (it: Item) => it.name;
  const byOf = (it: Item) => (it.added_by && it.added_by !== me ? { id: it.added_by, name: names?.get(it.added_by) ?? "?" } : undefined);
  const kindsOf = (it: Item) => estimator.resolve(it.name)?.kinds ?? 1;

  const setQty = (it: Item, quantity: number) => update.mutate({ id: it.id, patch: { quantity } }, { onError: fail });
  const del = (it: Item) => {
    remove.mutate(it.id, { onError: fail });
    toast.show(t("li.deleted", { name: it.name }), "info", { undo: () => void restore(it) });
  };
  // Surovina z receptov: zmazanie celej suroviny vráti „Vrátiť“ aj s potrebami receptov (nie ako vlastnú položku);
  // pri vybranom recepte sa odoberie len jeho potreba – položka pre iné recepty ostane s menším množstvom.
  const replan = usePlanRecipes(householdId);
  const recipeBook = useRecipes(householdId);
  const listPlans = useListPlans(householdId, list.id);
  const delRecipeItem = (it: Item) => {
    remove.mutate(it.id, { onError: fail });
    toast.show(t("li.deleted", { name: it.name }), "info", {
      undo: () => replan.mutate({ listId: list.id, newList: null, items: [restoreEntry(it)], recipes: [] }, { onError: fail }),
    });
  };
  const delIn = (it: Item, key: string | null) => {
    const sec = key ? sections.find((x) => x.key === key) : null;
    if (!sec) return itemNeeds(it) ? delRecipeItem(it) : del(it);
    const r = recipeRemoval([it], { key: sec.key, name: sec.name }, listPlans, recipeBook.find, new Set([it.id]));
    if (!r.updates.length) return itemNeeds(it) ? delRecipeItem(it) : del(it);
    replan.mutate(
      { listId: list.id, newList: null, items: r.updates, recipes: [] },
      {
        onSuccess: () =>
          toast.show(t("li.needDropped", { item: it.name, recipe: sec.name }), "info", {
            undo: () => replan.mutate({ listId: list.id, newList: null, items: r.undo, recipes: [] }, { onError: fail }),
          }),
        onError: fail,
      },
    );
  };
  // „Mám doma“: surovina sa nekúpi pre žiadny svoj recept a ukáže sa v „Doma máte“ (jedným krokom v databáze).
  const itemHome = useItemHome(householdId, list.id);
  const setHome = (it: Item) =>
    itemHome.mutate(
      { set: it.id },
      {
        onSuccess: (removed) =>
          toast.show(t("li.homeSet", { name: it.name }), "info", { undo: () => removed && itemHome.mutate({ unset: removed }, { onError: fail }) }),
        onError: fail,
      },
    );
  // „Kúpiť“ v „Máte doma“: surovina sa vráti do nákupu pre každý recept, pri ktorom je doma (unset_item_home – rovnako
  // ako Vrátiť po „Mám doma“); riadok potrieb sa zostaví z receptu a jeho porcií.
  const [busyHome, setBusyHome] = useState<string | null>(null);
  const buyHome = async (k: string, name: string) => {
    setBusyHome(k);
    try {
      const noHome: HomeFn = Object.assign(() => false, { pantry: [] as readonly string[] });
      for (const sec of sections) {
        const r = sec.plan?.home?.some((h) => h.k === k) ? recipeBook.find(sec.key) : undefined;
        const row = r && sec.plan ? recipeRows(r, sec.plan.portions, recipeBook.find, estimator, noHome).find((x) => x.key === k) : undefined;
        if (row) await itemHome.mutateAsync({ unset: { ...toListEntry(row), k } as HomeItem });
      }
      toast.show(t("li.homeBought", { name }), "success");
    } catch (e) {
      fail(e);
    } finally {
      setBusyHome(null);
    }
  };
  // „Aj pre mňa“: vlastná položka navyše (1 ks); množstvo z receptov sa nemení.
  // Položky navyše po výrobkoch (rovnaký kľúč ako nákup): pri surovine receptu „✎ 1 ks navyše“
  const ownBy = useMemo(() => {
    const m = new Map<string, { text: string | null; items: Item[]; by?: string }>();
    for (const g of shopGroups(loose)) {
      const items = g.items.filter((x) => !x.note && !x.needs && !x.recipe_keys?.length);
      // Navyše pridal iný člen domácnosti → pri surovine aj jeho meno („1 ks navyše · Lucia“)
      const other = items.length && items.every((x) => x.added_by && x.added_by !== me) ? items[0]!.added_by! : null;
      m.set(g.key, { text: g.own[0] ?? null, items, by: other ? (names?.get(other) ?? t("household.fallbackName")) : undefined });
    }
    return m;
  }, [loose, me, names]);
  // „Aj pre mňa“ NASTAVÍ množstvo pre teba (jedno, v jednej jednotke) – nie pridá navrch. Bez vlastnej položky ju
  // pridá (add_item), inak upraví prvú a prípadné staršie duplikáty odoberie; Vrátiť vráti pôvodný stav.
  const forMe = (it: Item, mine: Item[], quantity: number, unit: string | null) => {
    const [first, ...rest] = mine;
    if (!first) {
      void smartAdd({ name: it.name, quantity, unit, categoryId: it.category_id });
      return;
    }
    const before = { quantity: first.quantity, unit: first.unit };
    update.mutate({ id: first.id, patch: { quantity, unit } }, { onError: fail });
    for (const r of rest) remove.mutate(r.id, { onError: fail });
    toast.show(t("li.forMeSet", { name: it.name, qty: qtyLabel(quantity, unit) }), "success", {
      undo: () => {
        update.mutate({ id: first.id, patch: before }, { onError: fail });
        for (const r of rest) void smartAdd({ name: r.name, quantity: r.quantity, unit: r.unit, quiet: true });
      },
    });
  };

  const clearDone = () => {
    flushDel();
    const ids = done.map((i) => i.id);
    setHidden((h) => new Set([...h, ...ids]));
    pendingDel.current = { ids, tm: setTimeout(flushDel, 5200) };
    toast.show(t("li.doneCleared"), "info", {
      undo: () => {
        if (pendingDel.current) clearTimeout(pendingDel.current.tm);
        pendingDel.current = null;
        setHidden((h) => new Set([...h].filter((x) => !ids.includes(x))));
      },
    });
  };

  // Položka navyše výrobku, ktorý chcú aj recepty: „na recepty už 600 ml“ (návrh 14C, pokyn majiteľa 16. 12.)
  const recipeAmtByKey = useMemo(() => {
    const own = new Set(loose.map((x) => x.id));
    const by = new Map<string, Item[]>();
    for (const it of open) if (!own.has(it.id) && recipeAmount(it)) by.set(shopKeyOf(it), [...(by.get(shopKeyOf(it)) ?? []), it]);
    return new Map([...by].map(([k, its]) => [k, recipeAmountOf(its)?.total ?? null]));
  }, [open, loose]);
  const ownNote = (it: Item) => {
    const a = recipeAmtByKey.get(shopKeyOf(it));
    return a ? <span className="rhave">{t("li.recipesAlready", { amount: a })}</span> : recipeNeed(it.note) || null;
  };
  // win = kópia riadku v okne pridávania (pri písaní); zasvieti a dôjde sa k nej len tam, kde ju práve vidno
  const row = (it: Item, note: ReactNode, win = false) => (
    <ItemRow
      key={rowKey(it)}
      it={it}
      label={labelOf(it)}
      em={estimator.emoji(it.name, it.category_id)}
      e={showEstimate && rowPrices ? estimator.est(it, storeKey) : null}
      kinds={kindsOf(it)}
      listStore={storeKey}
      note={note}
      by={byOf(it)}
      sel={sel === it.id}
      setSel={setSel}
      flash={flash === it.id && win === typing}
      onQty={(q) => setQty(it, q)}
      onDelete={() => del(it)}
      onOpen={() => setSheet({ id: it.id, open: true })}
      enter={!!seen.current && !seen.current.has(rowKey(it))}
      leaving={leaving.has(rowKey(it))}
      hidePrice={!rowPrices}
    />
  );

  // Pridanie, ktoré sa nepodarilo: riadok navrchu so „Skúsiť znova“ a zahodením. V okne pridávania tlačidlá
  // nezatvárajú klávesnicu (data-keep, kurzor ostáva v poli).
  const keepFocus = (e: SyntheticEvent) => e.preventDefault();
  const failRow = (f: FailedAdd) => (
    <div className="row fail" key={f.key} data-keep>
      <span className="th">
        <E k={estimator.emoji(f.name, f.categoryId)} />
      </span>
      <div className="tx">
        <b>
          {f.name}
          {f.quantity && f.quantity !== 1 ? ` · ${qtyLabel(f.quantity, f.unit)}` : ""}
        </b>
        <span className="sub">
          <span className="err">{t("li.addFailed")}</span>
        </span>
      </div>
      <button type="button" className="qty retry" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => onRetry(f)}>
        {t("common.retry")}
      </button>
      <button type="button" className="fx" onPointerDown={keepFocus} onMouseDown={keepFocus} onClick={() => onDiscard(f)} aria-label={t("li.discardAria", { name: f.name })}>
        <I n="x" w="bold" />
      </button>
    </div>
  );
  const failLst = failed.length > 0 && <div className={`lst fail-lst${gl}`}>{failed.map(failRow)}</div>;

  // Zoznam v okne pridávania: rovnaké riadky (najnovšie hore) a skupiny receptov, bez „V košíku“.
  const winList = (
    <>
      {failLst}
      {loose.length > 0 && recipeLines.length > 0 && (
        <div className="rsec-head win-own">
          <span className="rsec-th own-th">
            <I n="basket" w="bold" />
          </span>
          <span className="own-t">
            <b>{t("li.ownItems")}</b>
            <small>
              <span>{t("li.outsideRecipes", { items: tn("li.items", loose.length) })}</span>
            </small>
          </span>
        </div>
      )}
      {loose.length > 0 && <div className={`lst${gl}`}>{loose.map((it) => row(it, ownNote(it), true))}</div>}
      {recipeLines.length > 0 && (
        <>
          <div className="group plain">
            <span className="gl">{t("li.forRecipes")}</span>
          </div>
          <div className={`lst${gl}`}>
            {recipeLines.map((it) => (
              <div className="row" key={rowKey(it)}>
                <span className="th">
                  <E k={estimator.emoji(it.name, it.category_id)} />
                </span>
                <div className="tx">
                  <b>{it.name}</b>
                </div>
                <span className="rp-amt">
                  <b>{recipeAmount(it)?.total ?? qtyLabel(it.quantity, it.unit)}</b>
                </span>
              </div>
            ))}
          </div>
        </>
      )}
      {!open.length && !failed.length && <p className="aw-empty">{t("li.empty")}</p>}
    </>
  );
  const summary = tn("li.items", open.length) + (showEstimate && tot.priced ? ` · ${estLabel(tot)}` : "");

  const day = list.planned_for ? relDay(list.planned_for) : t("trip.noDay");
  const sn = storeName(storeKey);
  const meta = [sn && sn !== list.name ? sn : null, day].filter(Boolean).join(" · ") + (list.is_private ? ` · ${t("li.onlyMe")}` : "");
  const sheetItem = sheet ? (items.find((i) => i.id === sheet.id) ?? null) : null;
  const avatars = list.is_private ? people.filter((p) => p.id === me) : people;

  // Hlavná akcia karty odhadu cez celú šírku (pokyn majiteľa 15. 12.): sledovať cudzí nákup, pokračovať vo svojom,
  // inak Nakupovať. Prázdny zoznam (alebo všetko v košíku) tlačidlo nemá – nebolo by čo nakúpiť.
  const shopAct = someoneElse ? (
    <Btn cls="pri full" onClick={onWatch}>
      <span className="live" />
      {t("ls.watch")}
    </Btn>
  ) : iAmShopping || open.length ? (
    <Btn cls={`pri full${g ? " a" : ""}`} onClick={onShop} disabled={startPending}>
      <I n={iAmShopping ? "play" : "basket"} />
      {iAmShopping ? t("shop.continue") : t("li.shop")}
    </Btn>
  ) : null;
  // Koľko položiek odhad nezahŕňa (appka ich cenu nepozná) – veľké číslo inak vyzerá ako cena celého nákupu.
  const unpriced = mainTot === tot ? estG.n - estG.priced : mainTot ? mainTot.n - mainTot.priced : 0;
  // Rozpätie len pri úplnom odhade: keď časť položiek nemá cenu, „7 – 11 €“ by pôsobilo presnejšie, než je.
  // Vtedy namiesto neho poctivo „za 5 z 9 položiek“ a pod tým, čo v sume chýba.
  return (
    <>
      <div className="bhm bhm-top">
        <div className={`sc${scrolled ? " scrolled" : ""}`}>
          <header className="nb">
            <Back label={back.label} onClick={back.go} />
            {/* Bez zmenšeného názvu pri posúvaní (pokyn majiteľa 14. 12.): medzi Späť a ikony sa dlhý názov nezmestí;
                prázdny stĺpec drží ikony vpravo. */}
            <span aria-hidden="true" />
            <div className="nbr">
              <Avatars people={avatars.slice(0, 3)} sm />
              <HelpBtn screen="list" />
              <IB n="dots-three" label={t("li.options")} onClick={() => setMenuOpen(true)} />
            </div>
          </header>
        </div>
      </div>
      <div className="bhm bhm-list" onClick={() => sel && setSel(null)}>
        <div className="body" style={{ paddingBottom: dockH + 24 }}>
          <div className="lhead">
            <div className="grow">
              {trip.generic ? (
                <h1 className="lt">
                  {trip.title}
                  {trip.extra && <span className="lt-x">{t("shop.extraItems")}</span>}
                </h1>
              ) : (
                <DishTitle name={title} />
              )}
              <div className="meta">{meta}</div>
            </div>
          </div>
          {iAmShopping && (
            <div className="callout">
              <span className="live" />
              <span>{t("ls.editingBanner")}</span>
            </div>
          )}
          {someoneElse && (
            <div className="callout">
              <span className="live" />
              <span>{t("ls.requestBanner", { name: shopperName ?? "" })}</span>
            </div>
          )}
          {requestsTop}
          <div className={`card est${gl}`}>
            <div className="est-hd">
              <span className="k">{t("li.estimate")}</span>
              {showEstimate && open.length > 0 && <span className="est-n">{tn("li.items", estG.n)}</span>}
            </div>
            {/* Nikdy samotná pomlčka (pôsobí ako chyba): odhad, pri všetkom v košíku odhad celého nákupu, pri
                prázdnom zozname 0 €, inak slovami, prečo číslo chýba. */}
            <div className="est-v">
              {estMain ? <span className={`price${estMain.zero ? " zero" : ""}`}>{estMain.text}</span> : <span className="estnone">{estWord}</span>}
              {mainTot && unpriced > 0 && <span className="est-r">{t("li.estKnown")}</span>}
            </div>
            {/* Pruh z dielikov: 1 dielik = 1 výrobok, plný = cenu poznáme (len pri otvorenom zozname do 40 výrobkov). */}
            {mainTot === tot && unpriced > 0 && estG.n <= 40 && (
              <div className="est-seg" aria-hidden="true">
                {estG.gs.map((g) => (
                  <i key={g.key} className={g.v != null ? "on" : undefined} />
                ))}
              </div>
            )}
            {(mainTot || (!open.length && estMain)) && (
              <div className="est-m">
                {!open.length && estMain && <span>{done.length ? t("li.allInCart") : t("li.nothingYet")}</span>}
                {mainTot &&
                  (unpriced > 0 ? (
                    mainTot === tot ? (
                      <>
                        <span className="est-cov">{t("li.priceKnownOf", { priced: estG.priced, n: estG.n })}</span>
                        <span className="est-miss">
                          <b>{t("li.noPriceFor")}</b> {estG.missing.slice(0, 6).join(", ")}
                          {estG.missing.length > 6 ? ` ${t("hub.more", { n: estG.missing.length - 6 })}` : ""}
                        </span>
                      </>
                    ) : (
                      <span className="est-miss">{tn("li.unpricedOut", unpriced)}</span>
                    )
                  ) : (
                    <span>{t("li.allPriced")}</span>
                  ))}
              </div>
            )}
            {shopAct && <div className="est-act">{shopAct}</div>}
            {/* Nakupuješ aj v inom zozname (napr. dva zoznamy v jednom obchode) – cesta späť k nemu. */}
            {elsewhere && !iAmShopping && (
              <button type="button" className="est-also" onClick={() => navigate(`/lists/${elsewhere.id}`)} aria-label={t("li.alsoOpen", { name: listName(elsewhere) })}>
                <span className="live" />
                <span className="grow">
                  {t("li.alsoShopping")} <b>{listName(elsewhere)}</b>
                </span>
                <I n="caret-right" w="bold" />
              </button>
            )}
          </div>
          {showEstimate && !iAmShopping && <StoreCompareTip items={open} estimator={estimator} storeKey={storeKey} gl={gl} />}

          {itemsState === "loading" ? null : itemsState === "error" ? (
            itemsError
          ) : (
            <>
              {!open.length && !done.length && !failed.length && (
                <div className="empty">
                  <E k="basket" s={64} />
                  <b>{t("li.empty")}</b>
                  <p>{t("li.emptyText")}</p>
                </div>
              )}
              {failLst}
              {/* Návrh 2 (pokyn majiteľa 14. 12.): panel „Na recepty“ (karty receptov, suroviny po oddeleniach s presným
                  množstvom) a pod ním „Moje položky“ – tak, ako ich človek napísal. Bez receptov je zoznam len karta položiek. */}
              {sections.length > 0 && (
                <RecipePanel
                  sections={sections}
                  marks={marks}
                  findRecipe={recipeBook.find}
                  estimator={estimator}
                  storeKey={storeKey}
                  showEstimate={showEstimate}
                  rowPrices={rowPrices}
                  showHome={showHome}
                  gl={gl}
                  flash={flash}
                  isNew={(it) => !!seen.current && !seen.current.has(rowKey(it))}
                  isLeaving={(it) => leaving.has(rowKey(it))}
                  onRecipeMenu={setRecipeSheet}
                  onDelete={delIn}
                  onHome={setHome}
                  onForMe={forMe}
                  ownOf={(it) => ownBy.get(shopKeyOf(it)) ?? { text: null, items: [] }}
                  onMore={(it) => setSheet({ id: it.id, open: true })}
                  onBuyHome={buyHome}
                  busyHome={busyHome}
                />
              )}
              {loose.length > 0 &&
                (sections.length > 0 ? (
                  <section
                    ref={ownRef}
                    className="rgrp own"
                    aria-label={t("li.ownItems")}
                    style={ownPad ? { minHeight: `calc(100dvh - ${dockH}px - var(--sat, 0px) - 84px)` } : undefined}
                  >
                    <div className="rsec-head">
                      <span className="rsec-th own-th">
                        <I n="basket" w="bold" />
                      </span>
                      <span className="own-t">
                        <b>{t("li.ownItems")}</b>
                        <small>
                          <span>{t("li.outsideRecipes", { items: tn("li.items", loose.length) })}</span>
                        </small>
                      </span>
                    </div>
                    <div className={`lst${gl}`}>{loose.map((it) => row(it, ownNote(it)))}</div>
                  </section>
                ) : (
                  <div className={`lst${gl}`}>{loose.map((it) => row(it, recipeNeed(it.note) || null))}</div>
                ))}
              {done.length > 0 && (
                <>
                  <div className="group plain">
                    <I n="check-circle" />
                    <span className="gl">{t("li.inCart")}</span>
                    {!active && (
                      <button type="button" className="tag lnk" onClick={clearDone}>
                        {t("li.clearDone")}
                      </button>
                    )}
                  </div>
                  <div className={`lst done-lst${gl}`}>
                    {done.map((it) => (
                      <div className="row done" key={it.id}>
                        <span className="th">
                          <E k={estimator.emoji(it.name, it.category_id)} />
                        </span>
                        <div className="tx">
                          <b>{it.name}</b>
                          {it.status === "UNAVAILABLE" ? (
                            <span className="sub">
                              <span className="note">{t("li.unavailable")}</span>
                            </span>
                          ) : (
                            <PriceLine e={showEstimate ? estimator.est(it, storeKey) : null} kinds={kindsOf(it)} listStore={storeKey} />
                          )}
                        </div>
                        {(!active || iAmShopping) && (
                          <button
                            type="button"
                            className="qty"
                            onClick={() => update.mutate({ id: it.id, patch: { status: "OPEN" } }, { onError: fail })}
                            aria-label={t("li.putBack")}
                          >
                            <I n="arrow-counter-clockwise" w="bold" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      <div className="bhm bhm-dock" ref={dockRef}>
        <Composer
          key={list.id}
          listId={list.id}
          householdId={householdId}
          items={items}
          estimator={estimator}
          listStore={storeKey}
          glass={g}
          requestMode={someoneElse}
          typing={typing}
          onTyping={setTyping}
          onAdd={(x) => smartAdd(x)}
          onVoice={() => openVoice(list.id)}
          title={title}
          summary={summary}
          list={winList}
        />
      </div>

      <ItemSheet
        open={!!sheet?.open && !!sheetItem}
        item={sheetItem}
        label={sheetItem?.name ?? ""}
        note={sheetItem ? sheetNote(sheetItem, sections.some((x) => x.rows.some((y) => y.it.id === sheetItem.id))) : null}
        recipeMarks={marks}
        householdId={householdId}
        estimator={estimator}
        listStore={storeKey}
        otherLists={otherLists}
        addedBy={sheetItem?.added_by && sheetItem.added_by !== me ? names?.get(sheetItem.added_by) : undefined}
        onClose={() => {
          setSheet((s) => (s ? { ...s, open: false } : s));
          setTimeout(() => setSheet((s) => (s && !s.open ? null : s)), 300);
        }}
      />
      <ListMenuSheet list={menuOpen ? list : null} onClose={() => setMenuOpen(false)} onDeleted={back.go} onClearDone={clearDone} />
      <RecipeInListSheet section={recipeSec} items={items} listId={list.id} householdId={householdId} onClose={() => setRecipeSheet(null)} />
    </>
  );
}

/**
 * Vlastná poznámka v detaile položky: pri surovine z receptov len to, čo k nej človek pripísal (rozpis po receptoch
 * je v detaile zvlášť), pri staršej surovine z receptu potreba, inak celá poznámka.
 */
function sheetNote(it: Item, inRecipe: boolean) {
  if (itemNeeds(it)) return noteExtras(it.note) || null;
  return inRecipe ? recipeNeed(it.note) || null : it.note;
}

/** Stály kľúč riadku: dočasná položka (bez signálu) a tá istá zo servera majú rovnaké ID požiadavky – riadok sa neprekreslí. */
const rowKey = (it: Item) => it.client_op_id ?? it.id;

/**
 * Položky, ktoré zo zoznamu práve zmizli (zmazané tu aj inde), ostanú ešte chvíľu na svojom mieste, aby sa riadok
 * mohol plynulo zbaliť (SwipeRow leaving) – inak by zmizol naraz a ostatné by poskočili. Rozdiel sa počíta už pri
 * vykresľovaní, takže riadok nezanikne ani na jeden snímok (zmazanie potiahnutím pokračuje v tom istom riadku).
 */
function useWithLeaving(list: Item[], ms = 360): { rows: Item[]; leaving: Set<string> } {
  type Ghost = { it: Item; idx: number; at: number };
  const sig = list.map(rowKey).join("|");
  const last = useRef(list);
  const [st, setSt] = useState<{ sig: string; ghosts: Map<string, Ghost> }>({ sig, ghosts: new Map() });
  let ghosts = st.ghosts;
  if (st.sig !== sig) {
    const now = new Set(list.map(rowKey));
    ghosts = new Map(ghosts);
    for (const k of now) ghosts.delete(k);
    last.current.forEach((it, idx) => {
      const k = rowKey(it);
      if (!now.has(k) && !ghosts.has(k)) ghosts.set(k, { it, idx, at: Date.now() });
    });
    setSt({ sig, ghosts });
  }
  useEffect(() => {
    last.current = list;
  });
  useEffect(() => {
    if (!st.ghosts.size) return;
    const tm = setTimeout(
      () =>
        setSt((s) => {
          const g = new Map([...s.ghosts].filter(([, v]) => Date.now() - v.at < ms - 20));
          return { ...s, ghosts: g };
        }),
      ms,
    );
    return () => clearTimeout(tm);
  }, [st.ghosts, ms]);
  const rows = [...list];
  for (const g of [...ghosts.values()].sort((a, b) => a.idx - b.idx)) rows.splice(Math.min(g.idx, rows.length), 0, g.it);
  return { rows, leaving: new Set(ghosts.keys()) };
}
