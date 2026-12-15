/**
 * Nákup v obchode a sledovanie nákupu iného člena – prenesené z mockupu 1:1 (prototyp/src/shop.jsx Shop, Follow).
 * Koniec nákupu je samostatná obrazovka FinishScreen (návrh D „Taška“). Pravidlá (kto smie nakupovať, žiadosti, koniec
 * nákupu) sú v databáze; tu sa len volajú (features/lists/api.ts).
 */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useToast } from "@/components/toast";
import { useUserId } from "@/features/auth/AuthProvider";
import { category } from "@/lib/categories";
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
import { Avatar, fmtQty } from "./ListParts";
import { ItemAmt, ItemSub, extraByPart, productParts, type SubPart } from "./ItemLine";
import type { AddOutcome } from "./useSmartAdd";
import { noteExtras } from "./recipeNote";
import { ShopBar, type JustAdded } from "./ShopBar";
import { useRecipePlans } from "@/features/recipes/api";
import { useSetting } from "@/lib/settings";
import { RecipeMark, listRecipeMarks } from "./recipeMarks";
import { buyParts, shopGroups, shopKeyOf, type ShopGroup } from "./recipeSections";
import { FinishScreen } from "./FinishScreen";
import { packCandidates, packLabel, type PackUnit } from "./packAsk";
import { PackQuestion, usePackPlan } from "./PackQuestion";
import { splitDish } from "@/lib/dishName";
import { routeSort } from "./route";
import { useStoreRoute } from "./useStoreRoute";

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
    // značky len pri 2 a viac receptoch – pri jednom by len opakovali názov zoznamu (tlmené, návrh 15. 12.)
    const r = trip.length > 1 ? tripByName.get(name) : undefined;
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
  // Poradie oddelení: naučená trasa z tvojich nákupov (po 3 nákupoch), inak bežný supermarket (bod 2).
  const learned = useStoreRoute(householdId, storeKey).data ?? null;
  const cats = useMemo(() => routeSort([...new Set(all.map((i) => i.category_id))], learned), [all, learned]);
  const curCat = cats.find((c) => open.some((i) => i.category_id === c));
  // Rovnaký výrobok je v nákupe jeden riadok (vlastné „Maslo“ aj „Maslo“ z receptov): súčet na kúpu, pod ním rozpis po
  // receptoch; odškrtnutie odškrtne všetky jeho položky. Počty v hlavičke a pri oddeleniach sú výrobky, nie položky.
  const doneGroups = useMemo(() => shopGroups(done), [done]);
  const allKeys = useMemo(() => new Set(all.map(shopKeyOf)), [all]);
  const openKeys = useMemo(() => new Set(open.map(shopKeyOf)), [open]);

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

  // Odškrtnutie (návrh 15. 12., bod 16 – „ako kedysi“): fajka v ikone a preškrtnutý názov; riadok ostáva na svojom
  // mieste, nič neskáče. Druhý ťuk ho vráti. Keď je hotové celé oddelenie, po chvíli sa zbalí do jedného tichého riadku
  // (hotové oddelenia za sebou spolu), ťuk ho rozbalí. Sekcia „V košíku“ dole už nie je.
  const isDone = (grp: ShopGroup<Item>) => grp.items.every((x) => x.status === "PURCHASED");
  // práve odškrtnuté: animácia fajky a čiary, oddelenie sa ešte nezbalí
  const [fresh, setFresh] = useState<Record<string, true>>({});
  const freshT = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  useEffect(() => () => Object.values(freshT.current).forEach(clearTimeout), []);
  const [openCats, setOpenCats] = useState<Set<string>>(new Set());
  const unbuy = (it: Item) => update.mutate({ id: it.id, patch: { status: "OPEN" } }, { onError: fail });
  const toggle = (grp: ShopGroup<Item>) => {
    const key = grp.key;
    const openIts = grp.items.filter((x) => x.status === "OPEN");
    clearTimeout(freshT.current[key]);
    if (!openIts.length) {
      grp.items.forEach(unbuy);
      setFresh(({ [key]: _, ...x }) => x);
      return;
    }
    try {
      navigator.vibrate?.(12);
    } catch {
      /* bez vibrácie */
    }
    for (const x of openIts) update.mutate({ id: x.id, patch: { status: "PURCHASED" } }, { onError: fail });
    setFresh((x) => ({ ...x, [key]: true }));
    freshT.current[key] = setTimeout(() => setFresh(({ [key]: _, ...x }) => x), 1400);
    if (asking(key)) setQ(key);
  };
  // Peniaze v lište: zvyšok len z položiek s cenou, počet bez ceny zvlášť (nič si nedomýšľa).
  const restEs = useMemo(() => allGroups.filter((x) => !isDone(x)).map((x) => x.items.filter((i) => i.status === "OPEN").map((i) => estimator.est(i, storeKey))), [allGroups, estimator, storeKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const restV = restEs.some((es) => es.some(Boolean)) ? restEs.reduce((a, es) => a + es.reduce((b, e) => b + (e?.v ?? 0), 0), 0) : null;
  const restNoPrice = restEs.filter((es) => es.some((e) => !e)).length;
  // Trasa v lište: oddelenia v poradí, koľko výrobkov a koľko z nich v košíku.
  const route = useMemo(
    () => cats.map((c) => { const grs = allGroups.filter((x) => x.cat === c); return { cat: c, name: category(c).name, n: grs.length, done: grs.filter(isDone).length }; }),
    [cats, allGroups], // eslint-disable-line react-hooks/exhaustive-deps
  );
  // Filter receptu z čipov v lište: suroviny iných receptov a vlastné položky sa stíšia (nič sa neskryje).
  const [focus, setFocus] = useState<string | null>(null);
  const inRecipe = (grp: ShopGroup<Item>, name: string) => (grp.recipe?.per ?? []).some((p) => p.name === name) || grp.older.some((o) => o.recipes.includes(name));

  // Oddelenia v poradí trasy; hotové (a nerozbalené) za sebou sa spoja do jedného riadku.
  const catRuns = useMemo(() => {
    const runs: { done: boolean; cats: string[]; n: number }[] = [];
    for (const c of cats) {
      const grs = allGroups.filter((x) => x.cat === c);
      const done = grs.every(isDone) && !openCats.has(c) && !grs.some((x) => fresh[x.key]);
      const last = runs[runs.length - 1];
      if (last && last.done && done) {
        last.cats.push(c);
        last.n += grs.length;
      } else runs.push({ done, cats: [c], n: grs.length });
    }
    return runs;
  }, [cats, allGroups, openCats, fresh]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Riadok nákupu – ten istý tvar ako v zozname (ItemLine): názov, pôvod a výrobok pod ním, vpravo koľko kúpiť. */
  const shopRow = (grp: ShopGroup<Item>) => {
    const it = grp.items[0]!;
    const many = grp.items.length > 1;
    const done = isDone(grp);
    const per = grp.recipe?.per ?? [];
    // navyše od iného člena domácnosti → aj jeho meno
    const ownIts = grp.items.filter((x) => !x.note && !x.needs && !x.recipe_keys?.length);
    const ownBy = ownIts.length && ownIts.every((x) => x.added_by && x.added_by !== me) ? who(ownIts[0]!.added_by) : null;
    const sources = per.length + grp.older.length;
    // Pôvod: pri viacerých receptoch značka + množstvo pre každý; pri jednom recepte v nákupe s viacerými receptami
    // značka a názov; inak nič (množstvo vpravo hovorí všetko).
    const src: SubPart[] =
      sources >= 2
        ? [
            ...per.map((p) => ({ key: `r${p.key}`, node: <>{mk(p.name)}<b>{p.text}</b></> })),
            ...grp.older.map((x, i) => ({ key: `o${i}`, node: <>{x.recipes.map(mk)}{x.need ? <b>{x.need}</b> : null}</> })),
          ]
        : sources === 1 && trip.length >= 2
          ? [{ key: "r1", node: <>{per[0] ? mk(per[0].name) : grp.older[0]?.recipes.map(mk)}{splitDish(per[0]?.name ?? grp.older[0]?.recipes[0] ?? "", 0).main}</> }]
          : [];
    const es = rowPrices ? grp.items.map((x) => estimator.est(x, storeKey)) : [];
    const e0 = es[0] ?? null;
    const price = rowPrices && es.length && es.every(Boolean) ? sumEst(es) : null;
    // hlavné množstvo = recepty (alebo všetko pri vlastnej položke), navyše oranžovo zvlášť
    const own = sources ? grp.own[0] ?? null : null;
    const main = own ? (buyParts(grp.recipe, []).join(" + ") || grp.recipe?.total || grp.amount) : grp.amount;
    const ans = packOn && done ? answerOf(grp.key) : null;
    return (
      <div
        key={grp.key}
        className={`row tap${fresh[grp.key] ? " ck" : done ? " il-ck" : ""}${focus && !inRecipe(grp, focus) ? " dim" : ""}`}
        onClick={() => toggle(grp)}
        onContextMenu={(ev) => {
          ev.preventDefault();
          if (!done) setMenu(grp.key);
        }}
        role="checkbox"
        aria-checked={done}
        aria-label={`${grp.name}, ${grp.amount}`}
      >
        <CkIcon em={estimator.emoji(it.name, it.category_id)} on={done || !!fresh[grp.key]} />
        <div className="tx">
          <b>
            <span className="stk">{grp.name}</span>
          </b>
          <ItemSub
            parts={[
              ...src,
              extraByPart(own, ownBy),
              ...(sources ? [] : [!many && noteExtras(it.note) ? { key: "note", node: noteExtras(it.note), tone: "note" as const } : null]),
              !sources && !many && byOf(it) ? { key: "by", node: <Avatar by={byOf(it)!} /> } : null,
              asking(grp.key) && !done ? { key: "pk", node: <><I n="scales" w="bold" />{t("pk.markText")}</>, tone: "acc" as const } : null,
            ]}
            quiet={[
              ...productParts(e0, storeKey, it.unit === "ks" || !it.unit ? (it.quantity ?? 1) : 1, 0),
              ans ? { key: "pk", node: t("pk.answered", { size: packLabel(ans.size_value, ans.size_unit) }) } : null,
            ]}
          />
        </div>
        <ItemAmt main={main} extra={own} price={price} />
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
      <div className={`scr shop${finishing ? " sd-on" : ""}${qAsk ? " pq-on" : ""}`}>
        {g && (
          <div className="bgl">
            <div className="bgb pic-trh_p" />
            <div className="veil" />
          </div>
        )}
        <div className="sc" onClick={() => menu && setMenu(null)}>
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
              restNoPrice={restNoPrice}
              route={route}
              focus={focus}
              onFocus={setFocus}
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
            {learned && (
              <p className="route-note">
                <I n="path" w="bold" />
                {t("sp.routeLearned", { n: learned.trips })}
                {storeKey ? ` · ${storeName(storeKey)}` : ""}
              </p>
            )}
            {catRuns.map((run) =>
              run.done ? (
                // Hotové oddelenia za sebou = jeden tichý riadok („✓ Ovocie · Pečivo · 5“); ťuk ich rozbalí (preškrtnuté).
                <button
                  key={`d-${run.cats[0]}`}
                  type="button"
                  className="group plain cat-done"
                  onClick={() => setOpenCats((x) => new Set([...x, ...run.cats]))}
                  aria-label={t("sp.catsDoneAria", { names: run.cats.map((c) => category(c).name).join(", ") })}
                >
                  <I n="check-circle" w="fill" />
                  <span className="gl ell">{run.cats.map((c) => category(c).name).join(" · ")}</span>
                  <span className="cnt">{run.n}</span>
                  <I n="caret-down" w="bold" />
                </button>
              ) : (
                run.cats.map((c) => {
                  const grs = allGroups.filter((x) => x.cat === c);
                  const left = grs.filter((x) => !isDone(x)).length;
                  const cname = category(c).name;
                  return (
                    <Fragment key={c}>
                      <div className={`group${c === curCat ? " cur" : ""}`}>
                        <E k={CATS[c]?.e ?? "basket"} />
                        <span className="gl">{c === curCat ? t("sp.now", { name: cname }) : cname}</span>
                        <span className="cnt">{left ? `${grs.length - left} / ${grs.length}` : <I n="check" w="bold" />}</span>
                      </div>
                      <div className={`lst big${gl}`}>{grs.map(shopRow)}</div>
                    </Fragment>
                  );
                })
              ),
            )}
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
            // späť k nákupu: všetky oddelenia rozbalené, aby sa omylom odškrtnutá položka dala hneď vrátiť
            setOpenCats(new Set(cats));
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
