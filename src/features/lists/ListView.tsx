/**
 * Obrazovka zoznamu – prenesená z mockupu 1:1 (prototyp/src/lists.jsx ListScreen): hlavička so Späť,
 * ľuďmi a ⋯, veľký názov s obchodom a dňom, karta „Odhad nákupu“ s tlačidlom Nakupovať, položky
 * (potiahnutie +1/−1, ťuk na množstvo = − / +, ťuk na riadok = detail), skupiny receptov, „V košíku“
 * a dole pole na pridávanie. Nákup, žiadosti a sledovanie rieši ShoppingPage.
 */
import { Fragment, useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type SyntheticEvent } from "react";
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
import { Avatars, Btn, eur, eur0, relDay, storeName } from "@/mockup/kit";
import { art as recipeArtOf } from "@/features/recipes/mk";
import { openVoice } from "@/features/voice/open";
import type { RecipePlan } from "@/features/recipes/api";
import { isForRecipe } from "@/features/recipes/logic";
import { useDeleteItem, useUpdateItem, type Item, type ShoppingList } from "./api";
import { estLabel, listTotals, useEstimator } from "./estimate";
import { StoreCompareTip } from "./StoreCompare";
import { Composer, ItemRow, ItemSheet, PriceLine, useRestoreItem } from "./ListParts";
import { ListMenuSheet } from "./ListMenuSheet";
import { recipeNeed } from "./recipeNote";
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

  // Suroviny receptov: prepojenie s receptom (staršie položky poznámka „na Guláš“, rc.forRecipe) → skupina s receptom.
  const groupOf = useMemo(() => {
    const m = new Map<string, { label: string; plan: RecipePlan; note: string | null }>();
    for (const it of shownOpen) {
      if (!it.note) continue;
      const hit = recipePlans.filter((p) => isForRecipe(it, p.recipe_key, p.recipe_name));
      if (!hit.length) continue;
      const label = hit.map((p) => p.recipe_name).join(", ");
      const tag = t("rc.forRecipe", { names: label });
      const rest = it.note.includes(tag) ? it.note.replace(tag, "").replace(/^\s*·\s*|\s*·\s*$/g, "").trim() : it.note;
      m.set(it.id, { label, plan: hit[0]!, note: recipeNeed(rest) || null });
    }
    return m;
  }, [shownOpen, recipePlans]);
  const loose = shownOpen.filter((i) => !groupOf.has(i.id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const groups = new Map<string, { plan: RecipePlan; items: Item[] }>();
  for (const it of shownOpen) {
    const g = groupOf.get(it.id);
    if (!g) continue;
    const x = groups.get(g.label) ?? { plan: g.plan, items: [] };
    x.items.push(it);
    groups.set(g.label, x);
  }

  const tot = listTotals(open, estimator.est, storeKey);
  const cartTot = showEstimate && !open.length && done.length ? listTotals(done, estimator.est, storeKey) : null;
  const estMain: { text: string; zero?: boolean } | null =
    showEstimate && tot.priced
      ? { text: estLabel(tot) }
      : cartTot?.priced
        ? { text: estLabel(cartTot) }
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
  const row = (it: Item, note: string | null, win = false) => (
    <ItemRow
      key={rowKey(it)}
      it={it}
      label={labelOf(it)}
      em={estimator.emoji(it.name, it.category_id)}
      e={showEstimate ? estimator.est(it, storeKey) : null}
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
      {loose.length > 0 && <div className={`lst${gl}`}>{loose.map((it) => row(it, recipeNeed(it.note) || null, true))}</div>}
      {[...groups.entries()].map(([label, { items: gi }]) => (
        <Fragment key={label}>
          <div className="group plain">
            <span className="gl">{label}</span>
          </div>
          <div className={`lst${gl}`}>{gi.map((it) => row(it, groupOf.get(it.id)?.note ?? null, true))}</div>
        </Fragment>
      ))}
      {!open.length && !failed.length && <p className="aw-empty">{t("li.empty")}</p>}
    </>
  );
  const summary = tn("li.items", open.length) + (showEstimate && tot.priced ? ` · ${estLabel(tot)}` : "");

  const day = list.planned_for ? relDay(list.planned_for) : t("trip.noDay");
  const sn = storeName(storeKey);
  const meta = [sn && sn !== list.name ? sn : null, day].filter(Boolean).join(" · ") + (list.is_private ? ` · ${t("li.onlyMe")}` : "");
  const sheetItem = sheet ? (items.find((i) => i.id === sheet.id) ?? null) : null;
  const avatars = list.is_private ? people.filter((p) => p.id === me) : people;

  // Tlačidlo nákupu v karte odhadu.
  const shopBtn = (
    <>
      {someoneElse ? (
              <Btn cls="pri sm" onClick={onWatch}>
                <span className="live" />
                {t("ls.watchShort")}
              </Btn>
            ) : elsewhere ? (
              <Btn cls="soft sm" onClick={() => navigate(`/lists/${elsewhere.id}`)} label={t("ls.finishFirst", { name: listName(elsewhere) })}>
                <I n="basket" />
                {t("ls.otherTrip")}
              </Btn>
            ) : (
              <Btn cls={`pri sm${g ? " a" : ""}`} onClick={onShop} disabled={startPending || (!iAmShopping && !open.length)}>
                <I n="basket" />
                {iAmShopping ? t("ls.continueShort") : t("li.shop")}
              </Btn>
            )}
    </>
  );
  return (
    <>
      <div className="bhm bhm-top">
        <div className={`sc${scrolled ? " scrolled" : ""}`}>
          <header className="nb">
            <Back label={back.label} onClick={back.go} />
            <span className="nbt">{shortDish(title)}</span>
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
              <DishTitle name={title} />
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
            <div className="grow estc">
              <div className="k">{t("li.estimate")}</div>
              {/* Nikdy samotná pomlčka (pôsobí ako chyba): odhad, pri všetkom v košíku odhad celého nákupu, pri
                  prázdnom zozname 0 €, inak slovami, prečo číslo chýba. */}
              {estMain ? <div className={`price nw${estMain.zero ? " zero" : ""}`}>{estMain.text}</div> : <div className="estnone">{estWord}</div>}
              <div className="estm">
                {!open.length && estMain && <span className="nw sm">{done.length ? t("li.allInCart") : t("li.nothingYet")}</span>}
                {showEstimate && tot.priced ? <span className="nw">{t("li.range", { range: Math.floor(tot.lo) === Math.ceil(tot.hi) ? eur0(tot.v) : `${Math.floor(tot.lo)} – ${Math.ceil(tot.hi)} €` })}</span> : null}
                {showEstimate && tot.priced > 0 && <span className="nw sm">{tot.priced === tot.n ? t("li.allPriced") : t("li.priced", { priced: tot.priced, n: tot.n })}</span>}
              </div>
            </div>
            {shopBtn}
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
              {loose.length > 0 && <div className={`lst${gl}`}>{loose.map((it) => row(it, recipeNeed(it.note) || null))}</div>}
              {[...groups.entries()].map(([label, { plan, items: gi }]) => {
                const art = recipeArtOf({ id: plan.recipe_key, name: plan.recipe_name });
                const gs = gi.reduce((a, i) => a + (estimator.est(i, storeKey)?.v ?? 0), 0);
                return (
                  <Fragment key={label}>
                    <button type="button" className="group" onClick={() => navigate(`/recipes/r/${encodeURIComponent(plan.recipe_key)}`)}>
                      {g && art.pic ? <span className={`gth pic-${art.pic}`} /> : <E k={art.e} />}
                      <span className="gl">{label}</span>
                      {showEstimate && gs > 0 && <span className="tag">~{eur(gs)}</span>}
                    </button>
                    <div className={`lst${gl}`}>{gi.map((it) => row(it, groupOf.get(it.id)?.note ?? null))}</div>
                  </Fragment>
                );
              })}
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
        note={sheetItem ? (groupOf.has(sheetItem.id) ? (groupOf.get(sheetItem.id)?.note ?? null) : sheetItem.note) : null}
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
    </>
  );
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
