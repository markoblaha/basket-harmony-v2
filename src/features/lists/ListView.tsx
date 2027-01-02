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
import { itemNeeds, recipeRemoval, restoreEntry } from "@/features/recipes/logic";
import { useItemHome, usePlanRecipes, useRecipes } from "@/features/recipes/api";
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
import { recipeAmount } from "./amounts";
import { itemKey, qtyLabel, sameProduct } from "./qty";
import { generalMatch } from "./generalName";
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

  // Bod 11 (pokyn majiteľa 17. 12.): pridanie vlastnej položky (bublina, písanie) pri zozname s receptami plynulo
  // posunie obrazovku tak, že hlavička „Položky navyše“ je hore pod lištou a nová položka (navrchu sekcie) zasvieti.
  // Keď je už hlavička hore, obrazovka sa nehýbe. Sekcia je na konci zoznamu – aby sa dala posunúť hore, pridá sa pod
  // zoznam voľné miesto (len toľko, koľko chýba). Pri písaní je zoznam v okne a hlavička je v ňom navrchu.
  const ownRef = useRef<HTMLElement>(null);
  const [spacer, setSpacer] = useState(0);
  const looseIds = useRef<Set<string>>(new Set());
  const ownRaf = useRef(0);
  const ownTm = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** Posunie hlavičku „Položky navyše“ pod lištu, keď je splnené `ready` (sekcia/položka sa môže objaviť o pár snímok). */
  const toOwn = (ready: () => boolean) => {
    cancelAnimationFrame(ownRaf.current);
    ownTm.current.forEach(clearTimeout);
    ownTm.current = [];
    let tries = 0;
    const find = () => {
      const sec = ownRef.current;
      if (!sec || !ready()) {
        if (++tries < 120) ownRaf.current = requestAnimationFrame(find);
        return;
      }
      const bar = document.querySelector(".bhm-top")?.getBoundingClientRect().bottom ?? 0;
      const want = Math.round(window.scrollY + sec.getBoundingClientRect().top - bar - 10);
      if (Math.abs(want - window.scrollY) < 6) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const go = () => {
        window.scrollTo({ top: want, behavior: calm() ? "auto" : "smooth" });
        // obsah nad sekciou sa ešte môže zmeniť (prepočet odhadu, nová položka sa rozbaľuje) – po dobehnutí posunu sa
        // poloha dvakrát skontroluje a prípadná odchýlka sa jemne dorovná
        for (const ms of [650, 1300]) ownTm.current.push(setTimeout(() => {
          const sec2 = ownRef.current;
          if (!sec2 || Math.abs(window.scrollY - want) > 40) return; // medzitým posúval človek – nechať tak
          const bar2 = document.querySelector(".bhm-top")?.getBoundingClientRect().bottom ?? 0;
          const d = Math.round(sec2.getBoundingClientRect().top - bar2 - 10);
          if (Math.abs(d) >= 6) {
            const max2 = document.documentElement.scrollHeight - window.innerHeight;
            if (window.scrollY + d > max2) setSpacer((x) => x + window.scrollY + d - max2);
            requestAnimationFrame(() => window.scrollBy({ top: d, behavior: calm() ? "auto" : "smooth" }));
          }
        }, ms));
      };
      if (want > max) {
        setSpacer((x) => x + want - max);
        // posunúť až keď je voľné miesto naozaj vykreslené – inak prehliadač posun zastaví na starom konci stránky
        let wait = 0;
        const ready = () => {
          if (document.documentElement.scrollHeight - window.innerHeight >= want - 1 || ++wait > 30) go();
          else ownRaf.current = requestAnimationFrame(ready);
        };
        ownRaf.current = requestAnimationFrame(ready);
      } else go();
    };
    ownRaf.current = requestAnimationFrame(find);
  };
  useEffect(() => () => {
    cancelAnimationFrame(ownRaf.current);
    ownTm.current.forEach(clearTimeout);
  }, []);
  // Pridanie dopadlo (výsledok zo servera): ak je to vlastná položka, hlavička ide hore (ak tam už nie je).
  useEffect(() => {
    if (!landed) return;
    if (typing) {
      document.querySelector<HTMLElement>(".aw-body")?.scrollTo({ top: 0, behavior: calm() ? "auto" : "smooth" });
      return;
    }
    toOwn(() => looseIds.current.has(landed.id));
  }, [landed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Riadok, do ktorého dopadlo pridanie, krátko zasvieti.
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!landed) return;
    setFlash(landed.id);
    const tm = setTimeout(() => setFlash(null), 1600);
    return () => clearTimeout(tm);
  }, [landed]);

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
  looseIds.current = new Set(loose.map((i) => i.id));
  useEffect(() => {
    if (!loose.length || !sections.length) setSpacer(0);
  }, [loose.length, sections.length]);
  // každá surovina z receptov raz (aj keď je pre viac receptov)
  // Nadpis: „Nákup na 2 recepty“ a pod ním „+ položky navyše“, keď sú v zozname aj vlastné položky (pokyn 15. 12.).
  const trip = recipeTrip(list.name, recipePlans.map((p) => p.recipe_name), loose.length > 0);
  const recipeLines = useMemo(() => [...new Map(sections.flatMap((x) => x.rows.map((r) => [r.it.id, r.it] as const))).values()], [sections]);
  const sectionsRef = useRef(false);
  sectionsRef.current = sections.length > 0;
  const recipeLinesRef = useRef(recipeLines);
  recipeLinesRef.current = recipeLines;
  // Značky receptov (písmeno a farba) – rovnaké v zozname aj v nákupe, zo všetkých položiek aj plánov.
  const marks = useMemo(() => new Map(listRecipeMarks(items, recipePlans.map((p) => p.recipe_name)).map((r) => [r.name, r])), [items, recipePlans]);
  const [recipeSheet, setRecipeSheet] = useState<string | null>(null);
  const recipeSec = recipeSheet ? (sections.find((x) => x.key === recipeSheet) ?? null) : null;

  const tot = listTotals(open, estimator.est, storeKey);
  const cartTot = showEstimate && !open.length && done.length ? listTotals(done, estimator.est, storeKey) : null;
  // Veľké číslo len suma („~12 €“); koľko položiek má cenu, je v riadku pod ním („5 z 19 položiek s cenou“) –
  // „~12 € za 5 z 19“ sa na úzkom telefóne vedľa tlačidla Nakupovať nezmestilo.
  const mainTot = showEstimate && tot.priced ? tot : cartTot?.priced ? cartTot : null;
  const estMain: { text: string; zero?: boolean } | null = mainTot
    ? { text: `~${eur0(mainTot.v)}` }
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
  // „Aj pre mňa“: vlastná položka navyše (1 ks); množstvo z receptov sa nemení.
  // Moje položky po výrobkoch (rovnaký kľúč ako nákup): pri surovine receptu „✎ 1 ks pre teba“
  const ownBy = useMemo(() => {
    const m = new Map<string, { text: string | null; items: Item[] }>();
    for (const g of shopGroups(loose)) {
      const items = g.items.filter((x) => !x.note && !x.needs && !x.recipe_keys?.length);
      m.set(g.key, { text: g.own[0] ?? null, items });
    }
    return m;
  }, [loose]);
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

  // win = kópia riadku v okne pridávania (pri písaní); zasvieti a dôjde sa k nej len tam, kde ju práve vidno
  const row = (it: Item, note: string | null, win = false, noScroll = false) => (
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
      noScroll={noScroll}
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

  // Hlavička „Položky navyše“ (ikona košíka, 14A) – v zozname aj v okne písania.
  const ownHead = (
    <div className="rsec-head">
      <span className="rsec-th own-th">
        <I n="basket" />
      </span>
      <span className="own-t">
        <b>{t("li.ownItems")}</b>
        <small>
          <span>{t("li.outsideRecipes", { items: tn("li.items", loose.length) })}</span>
        </small>
      </span>
    </div>
  );

  // Zoznam v okne pridávania: rovnaké riadky (najnovšie hore) a skupiny receptov, bez „V košíku“.
  const winList = (
    <>
      {failLst}
      {loose.length > 0 && recipeLines.length > 0 && <div className="aw-own">{ownHead}</div>}
      {loose.length > 0 && <div className={`lst${gl}`}>{loose.map((it) => row(it, recipeNeed(it.note) || null, true))}</div>}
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
  // Všeobecný názov k surovine z receptu („šunka“ → „Bravčová šunka 200 g“): appka sa raz opýta a voľbu si pamätá,
  // kým je zoznam otvorený (body 12/14, 16. 12.). Pridanie čaká na odpoveď – bubliny a pole pokračujú ako pri bežnom pridaní.
  type AddIn = Parameters<typeof smartAdd>[0];
  const chosen = useRef(new Map<string, string | null>());
  const [gq, setGq] = useState<{ x: AddIn; rec: Item; done: (name: string | null) => void } | null>(null);
  // Vlastná položka (nie surovina z receptov): obrazovka sa začne posúvať hneď pri ťuku, nečaká na server.
  const addOwn = (x: AddIn): Promise<AddOutcome> => {
    if (!typing && sectionsRef.current && !recipeLinesRef.current.some((r) => sameProduct(r.name, x.name))) toOwn(() => true);
    return smartAdd(x);
  };
  const addAsking = (x: AddIn): Promise<AddOutcome> => {
    const k = itemKey(x.name);
    if (chosen.current.has(k)) {
      const to = chosen.current.get(k);
      return addOwn(to ? { ...x, name: to } : x);
    }
    const rec = generalMatch(x.name, recipeLines);
    if (!rec) return addOwn(x);
    return new Promise<AddOutcome>((resolve) => {
      setGq({
        x,
        rec,
        done: (to) => {
          chosen.current.set(k, to);
          setGq(null);
          void addOwn(to ? { ...x, name: to } : x).then(resolve);
        },
      });
    });
  };
  // nad radom bubliniek (v doku): nezakryje hlavičku „Položky navyše“, ku ktorej sa obrazovka posúva (bod 11),
  // a s klávesnicou sa posúva spolu s poľom na písanie
  const generalAsk = gq && (
    <div className="gq" role="alertdialog" aria-labelledby="gq-t" data-keep>
      <b id="gq-t">{t("li.gqTitle", { name: gq.x.name.charAt(0).toUpperCase() + gq.x.name.slice(1) })}</b>
      <p>
        {t("li.gqText", { name: gq.rec.name, qty: recipeAmount(gq.rec)?.total ?? qtyLabel(gq.rec.quantity, gq.rec.unit) })}
      </p>
      <div className="gq-b">
        <button type="button" className="btn pri sm" onMouseDown={keepFocus} onClick={() => gq.done(gq.rec.name)}>
          {t("li.gqSame")}
        </button>
        <button type="button" className="btn soft sm" onMouseDown={keepFocus} onClick={() => gq.done(null)}>
          {t("li.gqOther")}
        </button>
      </div>
    </div>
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
  const unpriced = mainTot ? mainTot.n - mainTot.priced : 0;
  const range = mainTot && Math.floor(mainTot.lo) !== Math.ceil(mainTot.hi) ? `${Math.floor(mainTot.lo)} – ${Math.ceil(mainTot.hi)} €` : null;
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
              <Avatars people={avatars} sm />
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
              {showEstimate && open.length > 0 && <span className="est-n">{tn("li.items", open.length)}</span>}
            </div>
            {/* Nikdy samotná pomlčka (pôsobí ako chyba): odhad, pri všetkom v košíku odhad celého nákupu, pri
                prázdnom zozname 0 €, inak slovami, prečo číslo chýba. */}
            <div className="est-v">
              {estMain ? <span className={`price${estMain.zero ? " zero" : ""}`}>{estMain.text}</span> : <span className="estnone">{estWord}</span>}
              {range && <span className="est-r">{t("li.range", { range })}</span>}
            </div>
            {(mainTot || (!open.length && estMain)) && (
              <div className="est-m">
                {!open.length && estMain && <span>{done.length ? t("li.allInCart") : t("li.nothingYet")}</span>}
                {mainTot &&
                  (unpriced > 0 ? (
                    <span className="est-miss">{tn("li.unpriced", unpriced)}</span>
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
                />
              )}
              {loose.length > 0 &&
                (sections.length > 0 ? (
                  <section className="rgrp own" aria-label={t("li.ownItems")} ref={ownRef}>
                    {ownHead}
                    <div className={`lst${gl}`}>{loose.map((it) => row(it, recipeNeed(it.note) || null, false, true))}</div>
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
          {spacer > 0 && <div className="own-spacer" style={{ height: spacer }} aria-hidden="true" />}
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
          onAdd={addAsking}
          onVoice={() => openVoice({ listId: list.id })}
          title={title}
          summary={summary}
          list={winList}
          ask={generalAsk || null}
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

const calm = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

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
