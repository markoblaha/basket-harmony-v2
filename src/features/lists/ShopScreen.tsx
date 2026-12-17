/**
 * Nákup v obchode a sledovanie nákupu iného člena – prenesené z mockupu 1:1 (prototyp/src/shop.jsx Shop, Follow).
 * Koniec nákupu je samostatná obrazovka FinishScreen (návrh D „Taška“). Pravidlá (kto smie nakupovať, žiadosti, koniec
 * nákupu) sú v databáze; tu sa len volajú (features/lists/api.ts).
 */
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/toast";
import { useUserId } from "@/features/auth/AuthProvider";
import { category, storeRouteOrder } from "@/lib/categories";
import { errorMessage } from "@/lib/errors";
import { t, tn } from "@/i18n";
import { useTheme } from "@/theme/ThemeProvider";
import { E, I, IB } from "@/mockup/ui";
import { HelpBtn } from "@/features/help/Help";
import { CATS } from "@/mockup/catalog";
import { Av, Btn, StoreTile, eur, storeName } from "@/mockup/kit";
import {
  useAnswerPack,
  useDecideRequest,
  useEndShopping,
  usePackAnswers,
  useUpdateItem,
  type AdditionRequest,
  type Item,
  type Session,
  type ShoppingList,
} from "./api";
import { itemHint, type Estimator } from "./estimate";
import { PriceLine, fmtQty } from "./ListParts";
import type { AddOutcome } from "./useSmartAdd";
import { noteExtras } from "./recipeNote";
import { ShopBar, type JustAdded } from "./ShopBar";
import { useRecipePlans } from "@/features/recipes/api";
import { useSetting } from "@/lib/settings";
import { RecipeMark, listRecipeMarks } from "./recipeMarks";
import { shopGroups, shopKeyOf, type ShopGroup } from "./recipeSections";
import { FinishScreen } from "./FinishScreen";
import { packCandidates, packLabel, type PackUnit } from "./packAsk";
import { PackQuestion, usePackPlan } from "./PackQuestion";

export function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return t("sp.agoNow");
  if (m < 60) return t("sp.agoMin", { n: m });
  return t("sp.agoH", { n: Math.round(m / 60) });
}

/** Obrazovka počas nákupu ostane zapnutá (ak to prehliadač vie). */
function useWake() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let lock: { release: () => Promise<void>; addEventListener?: (e: string, f: () => void) => void } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<NonNullable<typeof lock>> } };
    const get = () =>
      nav.wakeLock
        ?.request("screen")
        .then((l) => {
          lock = l;
          setOn(true);
          l.addEventListener?.("release", () => setOn(false));
        })
        .catch(() => setOn(false));
    void get();
    const again = () => document.visibilityState === "visible" && void get();
    document.addEventListener("visibilitychange", again);
    return () => {
      document.removeEventListener("visibilitychange", again);
      void lock?.release().catch(() => undefined);
    };
  }, []);
  return on;
}

/** Ikona produktu, v ktorej sa pri odškrtnutí nakreslí fajka. */
function CkIcon({ em, on }: { em: string; on: boolean }) {
  return (
    <span className={`th ckth${on ? " on" : ""}`}>
      <E k={em} />
      <span className="ckov" aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="M6 12.5l4 4 8-9" />
        </svg>
      </span>
    </span>
  );
}

const SEEN_REQ = new Set<string>();

export function ShopScreen({
  list,
  items,
  session,
  names,
  householdId,
  storeKey,
  estimator,
  pending,
  onClosed,
  onEdit,
  enter,
}: {
  list: ShoppingList;
  items: Item[];
  session: Session;
  names?: Map<string, string>;
  householdId: string;
  storeKey: string | null;
  estimator: Estimator;
  pending: AdditionRequest[];
  onClosed: () => void;
  /** Ukáže zoznam na úpravu (doplniť, zmeniť, vrátiť z košíka) – nákup beží ďalej. */
  onEdit: () => void;
  /** Nákup sa začal na otvorenom zozname – okno vyjde zdola (pri príchode z inej obrazovky sa neanimuje). */
  enter?: boolean;
}) {
  const g = useTheme().style === "glass";
  const me = useUserId();
  // Kto položku pridal – značka len pri cudzej položke (ako v zozname).
  const byOf = (it: Item) => (it.added_by && it.added_by !== me ? { id: it.added_by, name: names?.get(it.added_by) ?? "?" } : undefined);
  // Recepty nákupu so značkami: z poznámok surovín („na Guláš“) a z plánov receptov tohto zoznamu. V lište sa vysunú
  // ťuknutím; tá istá značka je pri potrebe suroviny. Hore je obchod; bez neho vlastný názov zoznamu, a keď sa zoznam
  // volá podľa receptu, len „Nákup“ (recept je v riadku receptov).
  const plans = useRecipePlans(householdId);
  const planKey = (plans.data ?? []).filter((p) => p.list_id === list.id && p.status === "PENDING").map((p) => p.recipe_name).join("\n");
  const trip = useMemo(() => listRecipeMarks(items, planKey ? planKey.split("\n") : []), [items, planKey]);
  const tripByName = useMemo(() => new Map(trip.map((r) => [r.name, r])), [trip]);
  const mk = (name: string) => {
    const r = tripByName.get(name);
    return r ? <RecipeMark key={name} r={r} /> : null;
  };
  const [rowPrices] = useSetting("rowPrices");
  const tripLabel = storeName(storeKey) ?? (trip.some((r) => r.name === list.name.trim()) ? t("sp.trip") : list.name);
  const gl = g ? " glass2" : "";
  const toast = useToast();
  const wake = useWake();
  const update = useUpdateItem(list.id);
  const decide = useDecideRequest(list.id);
  const end = useEndShopping(list.id);
  const fail = (err: unknown) => toast.show(errorMessage(err), "error");
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  const [menu, setMenu] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(true);
  // Koncová obrazovka: celebrate = všetko kúpené (taška), inak ručné ukončenie s nekúpenými.
  const [finishing, setFinishing] = useState<{ celebrate: boolean } | null>(null);
  const openFinish = () => setFinishing({ celebrate: open.length === 0 });

  // Položky tohto nákupu: otvorené + kúpené / nemali od začiatku nákupu.
  const since = new Date(session.started_at).getTime();
  const inTrip = items.filter((i) => i.status === "OPEN" || new Date(i.purchased_at ?? 0).getTime() >= since);
  const na = inTrip.filter((i) => i.status === "UNAVAILABLE");
  const all = inTrip.filter((i) => i.status !== "UNAVAILABLE");
  const open = all.filter((i) => i.status === "OPEN");
  const done = all.filter((i) => i.status === "PURCHASED").sort((a, b) => (b.purchased_at ?? "").localeCompare(a.purchased_at ?? ""));
  const doneV = done.reduce((a, i) => a + (estimator.est(i, storeKey)?.v ?? 0), 0);
  // veľká karta nákupu: koľko ešte (odhad toho, čo zostáva) a koľko výrobkov nemá cenu
  const restV = open.reduce((a, i) => a + (estimator.est(i, storeKey)?.v ?? 0), 0);
  const cats = useMemo(() => [...new Set(all.map((i) => i.category_id))].sort((a, b) => storeRouteOrder(a) - storeRouteOrder(b)), [all]);
  const curCat = cats.find((c) => open.some((i) => i.category_id === c));
  // Rovnaký výrobok je v nákupe jeden riadok (vlastné „Maslo“ aj „Maslo“ z receptov): súčet na kúpu, pod ním rozpis po
  // receptoch; odškrtnutie odškrtne všetky jeho položky. Počty v hlavičke a pri oddeleniach sú výrobky, nie položky.
  const openGroups = useMemo(() => shopGroups(open), [open]);
  const doneGroups = useMemo(() => shopGroups(done), [done]);
  const allKeys = useMemo(() => new Set(all.map(shopKeyOf)), [all]);
  const openKeys = useMemo(() => new Set(open.map(shopKeyOf)), [open]);
  const noPriceN = openGroups.filter((g) => g.items.every((i) => !estimator.est(i, storeKey))).length;

  // Bod 3 (16. 12.): veľká karta sa po posune zoznamu alebo odškrtnutí zmenší; ťuk na malú ju zväčší a po 5 s
  // (alebo ďalšom posune či odškrtnutí) sa sama zmenší.
  const [mini, setMini] = useState(false);
  const miniTm = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shrink = useCallback(() => {
    if (miniTm.current) clearTimeout(miniTm.current);
    miniTm.current = null;
    setMini(true);
  }, []);
  // zväčšenie karty posunie obsah (prehliadač drží pozíciu) – tento posun nie je scroll používateľa
  const quiet = useRef(0);
  const expand = () => {
    quiet.current = Date.now() + 700;
    setMini(false);
    if (miniTm.current) clearTimeout(miniTm.current);
    miniTm.current = setTimeout(shrink, 5000);
  };
  useEffect(() => () => void (miniTm.current && clearTimeout(miniTm.current)), []);
  const scEl = useRef<HTMLDivElement>(null);
  const lastY = useRef(0);
  useEffect(() => {
    const el = scEl.current;
    if (!el) return;
    lastY.current = el.scrollTop;
    const on = () => {
      if (Date.now() < quiet.current) {
        lastY.current = el.scrollTop;
        return;
      }
      if (Math.abs(el.scrollTop - lastY.current) > 16) {
        lastY.current = el.scrollTop;
        shrink();
      }
    };
    el.addEventListener("scroll", on, { passive: true });
    return () => el.removeEventListener("scroll", on);
  }, [shrink]);

  // Spresňovanie balení (nastavenie, fáza 2): pri pár veciach bez známej veľkosti balenia sa po odškrtnutí opýta,
  // koľko je v balení. Výber otázok je na celý nákup (usePackPlan), odpovede sú v databáze pri položke.
  const [packOn] = useSetting("packAsk");
  const allGroups = useMemo(() => shopGroups(all), [all]);
  const plan = usePackPlan(session.id, packOn && !!estimator.catalog, () =>
    packCandidates(allGroups, (it) => estimator.est(it, storeKey), estimator.resolve, (it) => itemHint(it, estimator.resolve(it.name)?.label)),
  );
  const answers = usePackAnswers(list.id, packOn);
  const answerPack = useAnswerPack(list.id);
  const askOf = (key: string) => plan.asks.find((a) => a.key === key);
  const answerOf = (key: string) => {
    const ids = new Set(allGroups.find((x) => x.key === key)?.items.map((i) => i.id) ?? []);
    return (answers.data ?? []).find((a) => a.item_id && ids.has(a.item_id)) ?? null;
  };
  // ešte sa opýta: je vo výbere, bez odpovede a nepreskočené
  const asking = (key: string) => !!askOf(key) && !answerOf(key) && !plan.skipped.has(key);
  const [q, setQ] = useState<string | null>(null);
  const qAsk = q ? askOf(q) : undefined;
  const answer = (key: string, value: number, unit: PackUnit) => {
    const grp = allGroups.find((x) => x.key === key);
    const it = grp?.items[0];
    if (!grp || !it) return setQ(null);
    answerPack.mutate(
      { itemId: it.id, value, unit },
      {
        onSuccess: () => {
          setQ(null);
          toast.show(t("pk.saved", { name: grp.name, size: packLabel(value, unit) }), "success", {
            undo: () => answerPack.mutate({ itemId: it.id, value: null, unit: null }, { onError: fail }),
          });
        },
        onError: fail,
      },
    );
  };

  // Práve vložená položka (najnovšia v košíku) – lišta ju na chvíľu ukáže s cenou. Pri prvom zobrazení nič.
  const prevDone = useRef<number | null>(null);
  const [justAdded, setJustAdded] = useState<JustAdded | null>(null);
  useEffect(() => {
    if (prevDone.current !== null && done.length > prevDone.current && done[0]) {
      const it = done[0];
      setJustAdded({ key: `${it.id}-${it.purchased_at}`, name: it.name, price: estimator.est(it, storeKey)?.v ?? null });
    }
    prevDone.current = done.length;
  }, [done, estimator, storeKey]);

  // Odškrtnutie s animáciou: fajka → prečiarknutie → riadok sa zbalí → položka ide do košíka.
  // Druhé ťuknutie počas animácie ju zruší; pri odchode sa rozbehnuté odškrtnutia dokončia.
  const [pend, setPend] = useState<Record<string, "on" | "out" | "gone">>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>[]>>({});
  const pendRef = useRef(pend);
  pendRef.current = pend;
  // kľúč výrobku → jeho položky v čase ťuknutia (odškrtnú sa všetky naraz)
  const pendIds = useRef<Record<string, string[]>>({});
  const buy = (key: string) => {
    const onError = (err: unknown) => {
      fail(err);
      // nákup sa nezapísal – riadok sa vráti na miesto
      unfold(key);
      setPend((x) => {
        const y = { ...x };
        delete y[key];
        return y;
      });
    };
    for (const id of pendIds.current[key] ?? []) update.mutate({ id, patch: { status: "PURCHASED" } }, { onError });
    delete pendIds.current[key];
  };

  // Plynulé zmiznutie odškrtnutej položky (pokyn majiteľa 17. 12.): riadok sa zbalí zo svojej skutočnej výšky na nulu
  // a riadky pod ním sa posunú plynulo nahor – obrazovka neposkočí. Ak to bola posledná položka oddelenia, zbalí sa
  // spolu s ňou aj nadpis oddelenia a jeho karta. Krivka je priamo (var(--ease-out) je neplatná – pozri STAV-PROJEKTU).
  const q$ = (sel: string) => scEl.current?.querySelector<HTMLElement>(sel) ?? null;
  const calmMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const fold = (el: HTMLElement | null, ms: number) => {
    if (!el) return;
    const cs = getComputedStyle(el);
    const h = el.offsetHeight;
    if (!h) return;
    // Medzera rodiča (flex/grid „gap“) ostáva aj okolo prvku s nulovou výškou a zmizla by naraz až s ním (oddelenie
    // = nadpis + karta = 2 × 16 px skok). Záporný okraj ju počas zbalenia plynulo „zje“.
    const gap = el.parentElement ? parseFloat(getComputedStyle(el.parentElement).rowGap) || 0 : 0;
    const endTop = gap && !el.nextElementSibling && el.previousElementSibling ? `${-gap}px` : "0px";
    const endBottom = gap && el.nextElementSibling ? `${-gap}px` : "0px";
    el.style.overflow = "hidden";
    el.style.pointerEvents = "none";
    el.animate(
      [
        { height: `${h}px`, minHeight: "0px", marginTop: cs.marginTop, marginBottom: cs.marginBottom, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, opacity: 1 },
        { height: "0px", minHeight: "0px", marginTop: endTop, marginBottom: endBottom, paddingTop: "0px", paddingBottom: "0px", opacity: 0 },
      ],
      { duration: ms, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "forwards" },
    );
  };
  const unfold = (key: string) => {
    const row = q$(`[data-gk="${CSS.escape(key)}"]`);
    const cat = key.split("|")[0] ?? "";
    for (const el of [row, q$(`[data-cat-h="${CSS.escape(cat)}"]`), q$(`[data-cat-l="${CSS.escape(cat)}"]`)]) {
      if (!el) continue;
      for (const a of el.getAnimations()) a.cancel();
      el.style.overflow = "";
      el.style.pointerEvents = "";
    }
  };
  const foldOut = (key: string) => {
    const ms = calmMotion() ? 120 : 360;
    const cat = openGroups.find((x) => x.key === key)?.cat;
    const rest = openGroups.filter((x) => x.cat === cat && x.key !== key && !pendRef.current[x.key]);
    // posledná položka oddelenia: zbalí sa celé oddelenie (nadpis aj karta), inak len riadok
    if (cat && !rest.length && !openGroups.some((x) => x.cat === cat && x.key !== key && pendRef.current[x.key] === "on")) {
      fold(q$(`[data-cat-h="${CSS.escape(cat)}"]`), ms);
      fold(q$(`[data-cat-l="${CSS.escape(cat)}"]`), ms);
    } else fold(q$(`[data-gk="${CSS.escape(key)}"]`), ms);
  };
  // Riadok, ktorý sa do zoznamu vráti (z košíka alebo ho pridal niekto iný), sa plynulo rozbalí.
  const seenRows = useRef<Set<string> | null>(null);
  useLayoutEffect(() => {
    const root = scEl.current;
    if (!root) return;
    // riadky aj nadpisy oddelení (oddelenie, ktoré znova pribudne, sa rozbalí celé)
    const rows = [...root.querySelectorAll<HTMLElement>("[data-gk], [data-cat-h]")];
    const id = (r: HTMLElement) => r.dataset.gk ?? `h:${r.dataset.catH}`;
    if (seenRows.current === null) {
      seenRows.current = new Set(rows.map(id));
      return;
    }
    for (const r of rows) {
      const k = id(r);
      if (seenRows.current.has(k)) continue;
      seenRows.current.add(k);
      if (calmMotion()) continue;
      const h = r.offsetHeight;
      r.animate([{ height: "0px", minHeight: "0px", opacity: 0 }, { height: `${h}px`, minHeight: "0px", opacity: 1 }], { duration: 340, easing: "cubic-bezier(.2, .8, .2, 1)" });
    }
    // kľúče riadkov, ktoré odišli, sa zabudnú – pri návrate sa rozbalia znova
    const now = new Set(rows.map(id));
    for (const k of seenRows.current) if (!now.has(k)) seenRows.current.delete(k);
  });
  const commit = (key: string) => {
    (timers.current[key] ?? []).forEach(clearTimeout);
    delete timers.current[key];
    buy(key);
    if (asking(key)) setQ(key);
    // riadok ostáva zbalený, kým ho údaje neodstránia (inak by na snímku znova vyskočil)
    setPend((x) => (x[key] ? { ...x, [key]: "gone" } : x));
  };
  // zbalené („gone“) riadky, ktoré už v zozname nie sú, sa zo stavu odstránia
  useEffect(() => {
    const keys = new Set(openGroups.map((x) => x.key));
    if (Object.entries(pend).some(([k, v]) => v === "gone" && !keys.has(k)))
      setPend((x) => Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== "gone" || keys.has(k))));
  }, [openGroups, pend]);
  useEffect(
    () => () => {
      for (const key of Object.keys(pendRef.current)) {
        (timers.current[key] ?? []).forEach(clearTimeout);
        buy(key);
      }
    },
    [], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const unbuy = (it: Item) => update.mutate({ id: it.id, patch: { status: "OPEN" } }, { onError: fail });
  const toggle = (grp: ShopGroup<Item>) => {
    const key = grp.key;
    if (pend[key] === "out" || pend[key] === "gone") return; // už sa zbaľuje
    if (pend[key]) {
      (timers.current[key] ?? []).forEach(clearTimeout);
      delete timers.current[key];
      delete pendIds.current[key];
      setPend((x) => {
        const y = { ...x };
        delete y[key];
        return y;
      });
      return;
    }
    pendIds.current[key] = grp.items.map((x) => x.id);
    shrink();
    try {
      navigator.vibrate?.(12);
    } catch {
      /* bez vibrácie */
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Posledná položka: kratšie čakanie – hneď príde koniec nákupu (UX-012, celý koniec ~1,5 s namiesto ~3,5 s).
    // Omyl sa dá vrátiť cez „Späť k nákupu“ a odškrtnutie položky v zozname.
    const last = !openGroups.some((x) => x.key !== key && !pend[x.key]);
    setPend((x) => ({ ...x, [key]: "on" }));
    timers.current[key] = [
      setTimeout(() => {
        foldOut(key);
        setPend((x) => (x[key] ? { ...x, [key]: "out" } : x));
      }, reduce ? 250 : last ? 300 : 750),
      setTimeout(() => commit(key), reduce ? 300 : last ? 420 : 1120),
    ];
  };

  // Po poslednej položke sa samo ukáže „Nákup dokončený?“
  const prevOpen = useRef(open.length);
  useEffect(() => {
    const was = prevOpen.current;
    prevOpen.current = open.length;
    if (was > 0 && open.length === 0 && done.length) {
      const id = setTimeout(() => setFinishing({ celebrate: true }), 80);
      return () => clearTimeout(id);
    }
  }, [open.length, done.length]);

  const close = () => {
    if (done.length) return openFinish();
    end.mutate(session.id, { onSuccess: onClosed, onError: fail });
  };

  const who = (id: string | null) => (id ? (names?.get(id) ?? t("household.fallbackName")) : t("household.fallbackName"));
  const accept = (r: AdditionRequest, yes: boolean) =>
    decide.mutate(
      { id: r.id, accept: yes },
      {
        onSuccess: (o) =>
          toast.show(o === "EXPIRED" ? t("sp.reqGone") : yes ? t("sp.reqAdded", { name: who(r.requested_by) }) : t("sp.reqRejected", { name: who(r.requested_by) }), o === "EXPIRED" ? "info" : "success"),
        onError: fail,
      },
    );

  const n = allKeys.size;
  return (
    <div className={`bhm bhm-full${enter ? " bhm-enter" : ""}`}>
      <div className={`scr shop${finishing ? " sd-on" : ""}`}>
        {g && (
          <div className="bgl">
            <div className="bgb pic-trh_p" />
            <div className="veil" />
          </div>
        )}
        <div className="sc" ref={scEl} onClick={() => menu && setMenu(null)}>
          <header className="nb shopnb sbn">
            <ShopBar
              storeKey={storeKey}
              storeLabel={tripLabel}
              recipes={trip}
              startedAt={session.started_at}
              done={n - openKeys.size}
              total={n}
              cart={doneV}
              rest={restV}
              noPrice={noPriceN}
              mini={mini}
              onExpand={expand}
              added={justAdded}
              wake={wake}
              help={<HelpBtn screen="m-shop" />}
              onEdit={onEdit}
              onClose={close}
            />
          </header>
          <div className="body">
            {pending.map((r) => {
              const fresh = !SEEN_REQ.has(r.id);
              SEEN_REQ.add(r.id);
              const e = estimator.est({ name: r.name, quantity: r.quantity, unit: r.unit }, storeKey);
              return (
                <div key={r.id} className={`card req${gl}${fresh ? " new" : ""}`} role={fresh ? "alert" : undefined}>
                  <span className="req-av">
                    <Av id={r.requested_by ?? "?"} name={who(r.requested_by)} s={40} />
                  </span>
                  <div className="grow">
                    {fresh && (
                      <span className="reqnew">
                        <i />
                        {t("sp.newReq")}
                      </span>
                    )}
                    <div className="t1">
                      {who(r.requested_by)}: {r.name.toLowerCase()}
                    </div>
                    <div className="meta">
                      {fmtQty(r.quantity, r.unit)}
                      {e ? ` · ~${eur(e.v)}` : ""}
                      {r.note ? ` · ${r.note}` : ""}
                    </div>
                  </div>
                  <Btn cls={`pri sm${g ? " a" : ""}`} disabled={decide.isPending} onClick={() => accept(r, true)}>
                    {t("sp.add")}
                  </Btn>
                  <IB n="x" label={t("sp.reject")} cls="flat sm" onClick={() => accept(r, false)} />
                </div>
              );
            })}
            {cats.map((c) => {
              const grs = openGroups.filter((x) => x.cat === c);
              if (!grs.length) return null;
              const total = [...allKeys].filter((k) => k.startsWith(`${c}|`)).length;
              const cname = category(c).name;
              return (
                <Fragment key={c}>
                  <div className={`group${c === curCat ? " cur" : ""}`} data-cat-h={c}>
                    <E k={CATS[c]?.e ?? "basket"} />
                    <span className="gl">{c === curCat ? t("sp.now", { name: cname }) : cname}</span>
                    <span className="cnt">
                      {total - grs.length} / {total}
                    </span>
                  </div>
                  <div className={`lst big${gl}`} data-cat-l={c}>
                    {grs.map((grp) => {
                      const it = grp.items[0]!;
                      const many = grp.items.length > 1;
                      // Vpravo jedno množstvo na kúpu (rovnaké jednotky sčítané: „3 ks“, inak „500 g + 1 ks“). Pod názvom
                      // rozpis raz: z ktorého receptu je koľko a „2 ks pre teba“; bez receptov poznámka a kto pridal.
                      const per = grp.recipe?.per ?? [];
                      const fromRecipes = per.length > 0 || grp.older.length > 0;
                      const e = rowPrices ? sumEst(grp.items.map((x) => estimator.est(x, storeKey))) : null;
                      const src = !fromRecipes ? null : per.length === 1 && !grp.own.length && !grp.older.length ? (
                        <span className="rp-one">
                          {mk(per[0]!.name)}
                          <span className="ell">{per[0]!.name}</span>
                        </span>
                      ) : (
                        <span className="rp-many">
                          {per.map((p) => (
                            <span key={p.key} className="rp-pt">
                              {mk(p.name)}
                              <b>{p.text}</b>
                            </span>
                          ))}
                          {grp.older.map((x, i) => (
                            <span key={`o${i}`} className="rp-pt">
                              {x.recipes.map(mk)}
                              {x.need ? <b>{x.need}</b> : null}
                            </span>
                          ))}
                          {grp.own.map((x, i) => (
                            <span key={`m${i}`} className="rp-pt rp-me">
                              <I n="pencil-simple" w="bold" />
                              {t("li.forYou", { qty: x })}
                            </span>
                          ))}
                        </span>
                      );
                      return (
                        <div
                          key={grp.key}
                          data-gk={grp.key}
                          className={`row tap${pend[grp.key] ? " ck" : ""}${pend[grp.key] === "out" || pend[grp.key] === "gone" ? " ckout" : ""}`}
                          onClick={() => toggle(grp)}
                          onContextMenu={(ev) => {
                            ev.preventDefault();
                            setMenu(grp.key);
                          }}
                          role="checkbox"
                          aria-checked={!!pend[grp.key]}
                          aria-label={`${grp.name}, ${grp.amount}`}
                        >
                          <CkIcon em={estimator.emoji(it.name, it.category_id)} on={!!pend[grp.key]} />
                          <div className="tx">
                            <b>
                              <span className="stk">{grp.name}</span>
                            </b>
                            {src ? (
                              <span className="sub rp-src">{src}</span>
                            ) : (
                              <PriceLine e={null} kinds={1} listStore={storeKey} note={many ? null : noteExtras(it.note) || null} by={many ? undefined : byOf(it)} hidePrice />
                            )}
                          </div>
                          <span className="rp-amt shamt">
                            {grp.amountParts.map((a, i) => (
                              <b key={i} className={i ? "shamt-x" : undefined}>
                                {i ? `+\u00a0${a}` : a}
                              </b>
                            ))}
                            {e ? <small>~{eur(e)}</small> : null}
                            {asking(grp.key) ? (
                              <small className="pq-mark" role="img" aria-label={t("pk.markAria")} title={t("pk.markAria")}>
                                {askOf(grp.key)!.unit}?
                              </small>
                            ) : null}
                          </span>
                          <button
                            type="button"
                            className="more"
                            aria-label={t("sp.more")}
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setMenu(menu === grp.key ? null : grp.key);
                            }}
                          >
                            <I n="dots-three-vertical" w="bold" />
                          </button>
                          {menu === grp.key && (
                            <div className="rmenu" onClick={(ev) => ev.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => {
                                  for (const x of grp.items) update.mutate({ id: x.id, patch: { status: "UNAVAILABLE" } }, { onError: fail });
                                  setMenu(null);
                                  toast.show(t("sp.naToast", { name: grp.name }), "info", {
                                    undo: () => grp.items.forEach((x) => update.mutate({ id: x.id, patch: { status: "OPEN" } }, { onError: fail })),
                                  });
                                }}
                              >
                                <I n="prohibit" />
                                {t("sp.na")}
                              </button>
                              <button type="button" onClick={() => setMenu(null)}>
                                <I n="x" w="bold" />
                                {t("sp.cancel")}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Fragment>
              );
            })}
            {!open.length && (
              <div className={`card alldone${gl}`}>
                <span className="sd-ok" aria-hidden="true">
                  <I n="check" w="bold" />
                </span>
                <div>
                  <div className="ttl">{t("sp.allDone")}</div>
                  <div className="meta">
                    {tn("li.items", doneGroups.length)} · ~{eur(doneV)}
                  </div>
                </div>
              </div>
            )}
            {na.length > 0 && (
              <>
                <div className="group plain">
                  <I n="prohibit" />
                  <span className="gl">{t("sp.na")}</span>
                </div>
                <div className={`lst${gl}`}>
                  {na.map((it) => (
                    <div key={it.id} className="row done">
                      <span className="th">
                        <E k={estimator.emoji(it.name, it.category_id)} />
                      </span>
                      <div className="tx">
                        <b>{it.name}</b>
                        <span className="sub">{t("sp.naKeep")}</span>
                      </div>
                      <button type="button" className="qty" onClick={() => update.mutate({ id: it.id, patch: { status: "OPEN" } }, { onError: fail })} aria-label={t("sp.undoNa")}>
                        <I n="arrow-counter-clockwise" w="bold" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
            {done.length > 0 && (
              <>
                <button type="button" className="group plain tgl-g" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
                  <I n="check-circle" />
                  <span className="gl">{t("sp.inCart", { n: doneGroups.length })}</span>
                  <I n={showDone ? "caret-up" : "caret-down"} w="bold" />
                </button>
                {showDone && <p className="cart-hint">{t("sp.cartHint")}</p>}
                {showDone && (
                  <div className={`lst cart-lst${gl}`}>
                    {doneGroups.map((grp) => {
                      // rovnaký výrobok raz (ako pri nákupe): súčet, vrátenie vráti všetky jeho položky
                      const it = grp.items[0]!;
                      const key = grp.key;
                      const ans = packOn ? answerOf(key) : null;
                      return (
                        <div key={key} className="row done tap" onClick={() => grp.items.forEach(unbuy)} role="button" aria-label={t("sp.backFromCart", { name: it.name })}>
                          <CkIcon em={estimator.emoji(it.name, it.category_id)} on />
                          <div className="tx">
                            <b>{it.name}</b>
                            <span className="sub">
                              {grp.amount}
                              {ans ? ` · ${t("pk.answered", { size: packLabel(ans.size_value, ans.size_unit) })}` : ""}
                            </span>
                          </div>
                          {asking(key) && q !== key ? (
                            <button
                              type="button"
                              className="pq-mark btn-mark"
                              aria-label={t("pk.askAria", { name: it.name })}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                setQ(key);
                              }}
                            >
                              {askOf(key)!.unit}?
                            </button>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <div className="dock solo">
          {qAsk && q && asking(q) ? (
            <PackQuestion
              ask={qAsk}
              emoji={estimator.emoji(qAsk.name, qAsk.key.split("|")[0])}
              index={plan.asks.indexOf(qAsk) + 1}
              total={plan.asks.length}
              busy={answerPack.isPending}
              onAnswer={(v, u) => answer(q, v, u)}
              onSkip={() => {
                plan.skip(q);
                setQ(null);
              }}
            />
          ) : null}
          <Btn cls={`${open.length ? "soft" : "pri"} full big${g ? (open.length ? " gl" : " a") : ""}`} onClick={openFinish} disabled={!done.length}>
            {/* výrobky, nie položky – rovnako ako „Zostáva“ v lište */}
            {open.length ? (done.length ? t("sp.finishLeft", { n: openKeys.size }) : t("sp.tickFirst")) : t("sp.finish")}
          </Btn>
        </div>
      </div>
      {finishing && (
        <FinishScreen
          celebrate={finishing.celebrate}
          onBack={() => {
            // späť k nákupu: košík rozbalený, aby sa omylom odškrtnutá položka dala hneď vrátiť
            setShowDone(true);
            setFinishing(null);
          }}
          onEdit={onEdit}
          list={list}
          session={session}
          householdId={householdId}
          storeLabel={tripLabel}
          bought={done}
          left={open}
          na={na}
          n={n}
          doneV={doneV}
          pending={pending}
          who={who}
          estimator={estimator}
          trip={trip}
        />
      )}
    </div>
  );
}

/** Sledovanie nákupu iného člena: čo je už v košíku (naživo) a „Poprosiť o…“. */
export function FollowScreen({
  list,
  items,
  session,
  names,
  me,
  storeKey,
  estimator,
  onBack,
  onAsk,
  enter,
}: {
  list: ShoppingList;
  items: Item[];
  session: Session;
  names?: Map<string, string>;
  me: string;
  storeKey: string | null;
  estimator: Estimator;
  onBack: () => void;
  onAsk: (input: { name: string; quantity: number | null; unit: string | null; quiet?: boolean }) => Promise<AddOutcome>;
  enter?: boolean;
}) {
  const g = useTheme().style === "glass";
  const toast = useToast();
  const [txt, setTxt] = useState("");
  const shopper = names?.get(session.shopper_id) ?? t("household.fallbackName");
  const since = new Date(session.started_at).getTime();
  const inTrip = items.filter((i) => i.status === "OPEN" || (i.status === "PURCHASED" && new Date(i.purchased_at ?? 0).getTime() >= since));
  const done = inTrip.filter((i) => i.status === "PURCHASED");
  const doneV = done.reduce((a, i) => a + (estimator.est(i, storeKey)?.v ?? 0), 0);
  // rovnako ako u nakupujúceho: jeden riadok na výrobok so súčtom, počty vo výrobkoch
  const openG = shopGroups(inTrip.filter((i) => i.status === "OPEN"));
  const doneG = shopGroups([...done].sort((a, b) => (b.purchased_at ?? "").localeCompare(a.purchased_at ?? ""))).filter((x) => !openG.some((o) => o.key === x.key));
  const sorted = [...openG, ...doneG];
  const nAll = sorted.length;
  const fin = nAll > 0 && openG.length === 0;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = txt.trim();
    if (!v) return;
    setTxt("");
    const r = estimator.resolve(v);
    const o = await onAsk({ name: r?.label ?? v.charAt(0).toUpperCase() + v.slice(1), quantity: null, unit: null, quiet: true });
    if (o === "FAILED") setTxt(v);
    else toast.show(t("sp.asked"), "success");
  };
  return (
    <div className={`bhm bhm-full${enter ? " bhm-enter" : ""}`}>
      <div className="scr follow">
        {g && (
          <div className="bgl">
            <div className="bgb pic-trh_p" />
            <div className="veil" />
          </div>
        )}
        <div className="sc">
          <header className="nb">
            <IB n="caret-left" label={t("sp.back")} onClick={onBack} />
            <span className="nbt sh">{t("sp.shopping", { name: shopper })}</span>
            <HelpBtn screen="m-follow" />
          </header>
          <div className="body">
            <div className={`card ${g ? "glass2" : "live"}`}>
              <div className="rowc">
                <StoreTile k={storeKey} n={list.name} s={48} />
                <div className="grow">
                  <div className={g ? "t1" : "t"}>{storeName(storeKey) ?? list.name}</div>
                  <div className={g ? "t2" : "s"}>
                    {fin ? t("sp.done") : t("sp.since", { ago: ago(session.started_at) })} · <span className="nw">{t("sp.ofN", { done: doneG.length, n: nAll })}</span>
                  </div>
                </div>
                <div className="ra">
                  <div className={g ? "num" : "sv"}>{eur(doneV)}</div>
                  <div className={g ? "t2" : "s"}>{t("sp.inCartK")}</div>
                </div>
              </div>
              {!fin && (
                <div className={g ? "bar" : "prog"}>
                  <i style={{ width: `${nAll ? (doneG.length / nAll) * 100 : 0}%` }} />
                </div>
              )}
            </div>
            <p className="hint c">{t("sp.live")}</p>
            <div className={`lst${g ? " glass2" : ""}`}>
              {sorted.map((grp) => {
                const it = grp.items[0]!;
                const fresh = it.purchased_at && Date.now() - new Date(it.purchased_at).getTime() < 4000;
                return (
                  <div key={grp.key} className={`row${it.status === "PURCHASED" ? " done" : ""}${fresh ? " flash" : ""}`}>
                    <span className="th">
                      <E k={estimator.emoji(it.name, it.category_id)} />
                    </span>
                    <div className="tx">
                      <b>{it.name}</b>
                      <span className="sub">
                        {grp.amount}
                        {it.status === "PURCHASED" && it.purchased_at ? ` · ${t("sp.inCartAgo", { ago: ago(it.purchased_at) })}` : grp.items.some((x) => x.added_by === me) ? ` · ${t("sp.byYou")}` : ""}
                      </span>
                    </div>
                    {it.status === "PURCHASED" ? (
                      <span className="fstat" role="img" aria-label={t("sp.inCartAria")}>
                        <I n="check" w="bold" />
                      </span>
                    ) : (
                      <span className="fstat no" role="img" aria-label={t("sp.notYet")} />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        {!fin && (
          <div className="dock">
            <form className={`field${g ? " glass2" : ""}`} onSubmit={(e) => void send(e)}>
              <input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder={t("sp.askPh")} autoComplete="off" aria-label={t("sp.askAria")} maxLength={120} />
              <button type="submit" className="m" aria-label={t("sp.send")}>
                <I n="paper-plane-right" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

/** Súčet odhadov riadku nákupu; keď niektorá položka nemá cenu, nič (čiastočný súčet by klamal). */
function sumEst(es: ({ v: number } | null)[]) {
  return es.length && es.every(Boolean) ? es.reduce((a, x) => a + x!.v, 0) : null;
}
