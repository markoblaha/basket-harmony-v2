/**
 * Nákup v obchode a sledovanie nákupu iného člena – prenesené z mockupu 1:1 (prototyp/src/shop.jsx Shop, Follow).
 * Koniec nákupu je samostatná obrazovka FinishScreen (návrh D „Taška“). Pravidlá (kto smie nakupovať, žiadosti, koniec
 * nákupu) sú v databáze; tu sa len volajú (features/lists/api.ts).
 */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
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
  useDecideRequest,
  useEndShopping,
  useUpdateItem,
  type AdditionRequest,
  type Item,
  type Session,
  type ShoppingList,
} from "./api";
import type { Estimator } from "./estimate";
import { PriceLine, fmtQty } from "./ListParts";
import type { AddOutcome } from "./useSmartAdd";
import { recipeNeed } from "./recipeNote";
import { ShopBar, type JustAdded } from "./ShopBar";
import { useRecipePlans } from "@/features/recipes/api";
import { RecipeMark, recipesOfNote, tripRecipes } from "./recipeMarks";
import { shopGroups, shopKeyOf, type ShopGroup } from "./recipeSections";
import { FinishScreen } from "./FinishScreen";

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

const qtyOf = (it: Item) => (it.quantity && it.quantity > 0 ? Number(it.quantity) : 1);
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
  const trip = useMemo(() => tripRecipes(items.map((i) => i.note), planKey ? planKey.split("\n") : []), [items, planKey]);
  const tripByName = useMemo(() => new Map(trip.map((r) => [r.name, r])), [trip]);
  const marksOf = (note: string | null) => {
    const rs = recipesOfNote(note).flatMap((n) => tripByName.get(n) ?? []);
    return rs.length ? (
      <span className="rmks">
        {rs.map((r) => (
          <RecipeMark key={r.name} r={r} />
        ))}
      </span>
    ) : null;
  };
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
  const [showDone, setShowDone] = useState(false);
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
  const cats = useMemo(() => [...new Set(all.map((i) => i.category_id))].sort((a, b) => storeRouteOrder(a) - storeRouteOrder(b)), [all]);
  const curCat = cats.find((c) => open.some((i) => i.category_id === c));
  // Rovnaký výrobok je v nákupe jeden riadok (vlastné „Maslo“ aj „Maslo“ z receptov): súčet na kúpu, pod ním rozpis po
  // receptoch; odškrtnutie odškrtne všetky jeho položky. Počty v hlavičke a pri oddeleniach sú výrobky, nie položky.
  const openGroups = useMemo(() => shopGroups(open, fmtQty), [open]);
  const allKeys = useMemo(() => new Set(all.map(shopKeyOf)), [all]);
  const openKeys = useMemo(() => new Set(open.map(shopKeyOf)), [open]);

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
  const [pend, setPend] = useState<Record<string, "on" | "out">>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>[]>>({});
  const pendRef = useRef(pend);
  pendRef.current = pend;
  // kľúč výrobku → jeho položky v čase ťuknutia (odškrtnú sa všetky naraz)
  const pendIds = useRef<Record<string, string[]>>({});
  const buy = (key: string) => {
    for (const id of pendIds.current[key] ?? []) update.mutate({ id, patch: { status: "PURCHASED" } }, { onError: fail });
    delete pendIds.current[key];
  };
  const commit = (key: string) => {
    (timers.current[key] ?? []).forEach(clearTimeout);
    delete timers.current[key];
    buy(key);
    setPend((x) => {
      const y = { ...x };
      delete y[key];
      return y;
    });
  };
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
      setTimeout(() => setPend((x) => (x[key] ? { ...x, [key]: "out" } : x)), reduce ? 250 : last ? 300 : 750),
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
                  <div className={`group${c === curCat ? " cur" : ""}`}>
                    <E k={CATS[c]?.e ?? "basket"} />
                    <span className="gl">{c === curCat ? t("sp.now", { name: cname }) : cname}</span>
                    <span className="cnt">
                      {total - grs.length} / {total}
                    </span>
                  </div>
                  <div className={`lst big${gl}`}>
                    {grs.map((grp) => {
                      const it = grp.items[0]!;
                      const many = grp.items.length > 1;
                      const ests = grp.items.map((x) => estimator.est(x, storeKey));
                      const e = ests.every(Boolean) ? { ...ests[0]!, v: ests.reduce((a, x) => a + x!.v, 0), lo: ests.reduce((a, x) => a + x!.lo, 0), hi: ests.reduce((a, x) => a + x!.hi, 0) } : null;
                      // rozpis po receptoch („Pizza: 1 lyžica“); staršia položka bez receptov len potrebu ako doteraz
                      const recipeParts = grp.parts.filter((x) => x.label);
                      const note = recipeParts.length ? null : (grp.parts.map((x) => x.text).join(" · ") || recipeNeed(it.note) || null);
                      return (
                        <div
                          key={grp.key}
                          className={`row tap${pend[grp.key] ? " ck" : ""}${pend[grp.key] === "out" ? " ckout" : ""}`}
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
                            <span className="sub">
                              <span className="shq">{grp.amount}</span> ·{" "}
                              <PriceLine e={e} kinds={many ? 1 : (estimator.resolve(it.name)?.kinds ?? 1)} listStore={storeKey} note={note} marks={recipeParts.length ? null : marksOf(it.note)} by={many ? undefined : byOf(it)} bare />
                            </span>
                            {recipeParts.length > 0 && (
                              <span className="shp">
                                {grp.parts.map((x, i) => (
                                  <span key={i}>
                                    {x.label ? `${x.label}: ` : null}
                                    <b>{x.text || "—"}</b>
                                  </span>
                                ))}
                              </span>
                            )}
                          </div>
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
                    {tn("li.items", done.length)} · ~{eur(doneV)}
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
                  <span className="gl">{t("sp.inCart", { n: done.length })}</span>
                  <I n={showDone ? "caret-up" : "caret-down"} w="bold" />
                </button>
                {showDone && (
                  <div className={`lst${gl}`}>
                    {done.map((it) => (
                      <div key={it.id} className="row done tap" onClick={() => unbuy(it)} role="button" aria-label={t("sp.backFromCart", { name: it.name })}>
                        <CkIcon em={estimator.emoji(it.name, it.category_id)} on />
                        <div className="tx">
                          <b>{it.name}</b>
                          <span className="sub">{fmtQty(qtyOf(it), it.unit)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        <div className="dock solo">
          <Btn cls={`${open.length ? "soft" : "pri"} full big${g ? (open.length ? " gl" : " a") : ""}`} onClick={openFinish} disabled={!done.length}>
            {open.length ? (done.length ? t("sp.finishLeft", { n: open.length }) : t("sp.tickFirst")) : t("sp.finish")}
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
  const fin = inTrip.length > 0 && done.length === inTrip.length;
  const doneV = done.reduce((a, i) => a + (estimator.est(i, storeKey)?.v ?? 0), 0);
  const sorted = [...inTrip].sort((a, b) =>
    a.status === b.status ? (b.purchased_at ?? "").localeCompare(a.purchased_at ?? "") : a.status === "OPEN" ? -1 : 1,
  );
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
                    {fin ? t("sp.done") : t("sp.since", { ago: ago(session.started_at) })} · <span className="nw">{t("sp.ofN", { done: done.length, n: inTrip.length })}</span>
                  </div>
                </div>
                <div className="ra">
                  <div className={g ? "num" : "sv"}>{eur(doneV)}</div>
                  <div className={g ? "t2" : "s"}>{t("sp.inCartK")}</div>
                </div>
              </div>
              {!fin && (
                <div className={g ? "bar" : "prog"}>
                  <i style={{ width: `${inTrip.length ? (done.length / inTrip.length) * 100 : 0}%` }} />
                </div>
              )}
            </div>
            <p className="hint c">{t("sp.live")}</p>
            <div className={`lst${g ? " glass2" : ""}`}>
              {sorted.map((it) => {
                const fresh = it.purchased_at && Date.now() - new Date(it.purchased_at).getTime() < 4000;
                return (
                  <div key={it.id} className={`row${it.status === "PURCHASED" ? " done" : ""}${fresh ? " flash" : ""}`}>
                    <span className="th">
                      <E k={estimator.emoji(it.name, it.category_id)} />
                    </span>
                    <div className="tx">
                      <b>{it.name}</b>
                      <span className="sub">
                        {fmtQty(qtyOf(it), it.unit)}
                        {it.status === "PURCHASED" && it.purchased_at ? ` · ${t("sp.inCartAgo", { ago: ago(it.purchased_at) })}` : it.added_by === me ? ` · ${t("sp.byYou")}` : ""}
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
