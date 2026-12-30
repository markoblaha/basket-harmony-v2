/**
 * Spoločné časti Výdavkov z mockupu (prototyp/src/money.jsx, receipt.jsx): obdobie Týždeň / mesiac / Rok,
 * prstenec kategórií, riadky kategórií, chýbajúce bločky, graf ceny v čase a mesačný rozpočet.
 * Všetky čísla počíta databáza (analytics_*), tu sa len zobrazia.
 */
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useListStats, useLists } from "@/features/lists/api";
import { MissingRow, useDropReceipts } from "@/features/lists/missing";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatNumber, t, tn } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { Sheet } from "@/mockup/Sheet";
import { CATS } from "@/mockup/catalog";
import { Btn, StoreTile, eur, eur0, listStoreKey } from "@/mockup/kit";
import { useSetBudget } from "./api";
import { FOOD_ROW, type MoneyRow } from "./areas";
import { categoryInfo } from "./bits";
import { computePeriod, customPeriod, monthName, shiftMonth, thisMonth, todayIso, type Period } from "./period";

/* ------------------------------------------------------------------ obdobie */
export type Per = "week" | "month" | "year";
export const addIso = (iso: string, d: number) => {
  const x = new Date(`${iso}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + d);
  return x.toISOString().slice(0, 10);
};
/** Obdobie posunuté o `off` dozadu (0 = aktuálne, −1 = predchádzajúce…). */
export function periodOf(per: Per, off = 0): Period {
  if (per === "week") {
    // kalendárny týždeň pondelok – nedeľa (rozhodnutie 12. 11. 2026); prebiehajúci týždeň končí dneškom
    const today = todayIso();
    const dow = (new Date(`${today}T12:00:00`).getDay() + 6) % 7;
    const from = addIso(today, -dow + 7 * off);
    const end = addIso(from, 6);
    const p = customPeriod(from, end < today ? end : today, "all");
    return { ...p, prevFrom: addIso(p.from, -7), prevTo: addIso(p.to, -7) };
  }
  if (per === "year") return computePeriod("year", `${Number(thisMonth().slice(0, 4)) + off}${thisMonth().slice(4)}`, "all", "year");
  return computePeriod("month", shiftMonth(thisMonth(), off), "all", "month");
}
const query = (per: Per, off: number) => {
  const q = new URLSearchParams();
  if (per !== "month") q.set("per", per);
  if (off) q.set("o", String(off));
  const s = q.toString();
  return s ? `?${s}` : "";
};
/**
 * Obdobie je v adrese (?per=week|month|year a ?o=−1 o koľko dozadu) – platí aj na detailoch a Späť ho zachová.
 * go(−1) = predchádzajúce obdobie, go(1) = späť k novšiemu (najďalej po aktuálne).
 */
export function usePer() {
  const [params, setParams] = useSearchParams();
  const v = params.get("per");
  const per: Per = v === "week" || v === "year" ? v : "month";
  const o = Number(params.get("o"));
  const off = Number.isInteger(o) && o < 0 ? o : 0;
  const show = (p: Per, to = 0) => {
    const next = new URLSearchParams(params);
    if (p === "month") next.delete("per");
    else next.set("per", p);
    if (to < 0) next.set("o", String(to));
    else next.delete("o");
    setParams(next, { replace: true });
  };
  return {
    per,
    off,
    set: (p: Per) => show(p, 0),
    go: (d: number) => show(per, Math.min(0, off + d)),
    show,
    period: periodOf(per, off),
    title: perTitle(per, off),
    prevTitle: prevTitle(per, off),
    qs: query(per, off),
  };
}
const dm = (iso: string) => formatDateTime(`${iso}T12:00:00`, { day: "numeric", month: "numeric" });
/** Názov obdobia: „November“, „December 2025“, „Týždeň“ / „26. 10. – 1. 11.“, „Rok 2025“. */
export function perTitle(per: Per, off = 0) {
  const p = periodOf(per, off);
  if (per === "week") return `${dm(p.from)} – ${dm(addIso(p.from, 6))}`;
  if (per === "year") return t("mn.yearN", { y: p.from.slice(0, 4) });
  const m = cap(monthName(Number(p.month.slice(5))));
  return p.month.slice(0, 4) === thisMonth().slice(0, 4) ? m : `${m} ${p.month.slice(0, 4)}`;
}
/** Názov obdobia, s ktorým sa porovnáva. */
export function prevTitle(per: Per, off = 0) {
  const p = periodOf(per, off);
  if (per === "month") return monthName(Number(p.prevFrom.slice(5, 7)));
  if (per === "year") return p.prevFrom.slice(0, 4);
  return off ? t("mn.weekBefore") : t("mn.prevWeek");
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/* ------------------------------------------------------------------ kategórie */
/** Odtiene, ktoré v prstenci a v riadkoch splývali so susedmi (ružová, oranžová, fialová, vínová). */
const COL: Record<string, string> = { baby: "#e0709f", fuel: "#d08a30", clothing: "#8d7ad0", alcohol: "#b34d6b" };
export function cat(id: string) {
  if (id === FOOD_ROW) return { id, name: t("mn.food"), e: "apple", col: "#3d9a5c" };
  const c = CATS[id];
  const info = categoryInfo(id);
  return { id, name: info.name, e: c?.e ?? "basket", col: COL[id] ?? c?.col ?? info.color };
}

export function Donut({ cats, center, sub, size = 132 }: { cats: { id: string; amount: number }[]; center: string; sub: string; size?: number }) {
  const top = cats.filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount);
  const sum = top.reduce((a, c) => a + c.amount, 0) || 1;
  let acc = 0;
  const stops = top.slice(0, 6).map((c) => {
    const a = acc;
    acc += (c.amount / sum) * 100;
    return `${cat(c.id).col} ${a.toFixed(2)}% ${acc.toFixed(2)}%`;
  });
  stops.push(`var(--card2) ${acc.toFixed(2)}% 100%`);
  return (
    <div className="donut" style={{ width: size, height: size, background: `conic-gradient(${stops.join(",")})` }}>
      <span>
        <b>{center}</b>
        <small>{sub}</small>
      </span>
    </div>
  );
}

/**
 * Kategórie v jednej karte s prstencom (head). „Jedlo a pitie“ sa ťuknutím rozbalí na potravinové kategórie,
 * každá z nich sa dá otvoriť; delta = veta „o 34 € viac ako v septembri“.
 */
export function CatRows({ rows, head, onOpen, delta, limit = 7, g, sel, all, onAll, food, onFood }: { rows: MoneyRow[]; head?: ReactNode; onOpen: (id: string) => void; delta: (now: number, prev: number) => string | null; limit?: number; g: boolean; /** Kategória zvýraznená v prstenci. */ sel?: string | null; all: boolean; onAll: (v: boolean) => void; food: boolean; onFood: (v: boolean) => void }) {
  const max = rows[0]?.amount ?? 1;
  return (
    <>
      <div className={`card cats${g ? " glass2" : ""}`}>
        {head}
        {(all ? rows : rows.slice(0, limit)).map((x) => {
          const c = cat(x.id);
          const d = delta(x.amount, x.prev);
          return (
            <Fragment key={x.id}>
              <button type="button" className={`cat${sel === x.id ? " sel" : ""}${x.parts ? ` gl-food${food ? " open" : ""}` : ""}`} aria-expanded={x.parts ? food : undefined} onClick={() => (x.parts ? onFood(!food) : onOpen(x.id))}>
                <span className="tile" style={{ "--tc": c.col } as React.CSSProperties}>
                  <E k={c.e} />
                </span>
                <div className="g1">
                  <div className="cr">
                    <span>{c.name}</span>
                    <em>{eur(x.amount)}</em>
                  </div>
                  <div className="ln">
                    <i style={{ width: `${Math.max(3, (x.amount / max) * 100)}%`, background: c.col }} />
                  </div>
                  {d && <div className="gl-dl">{d}</div>}
                </div>
                <I n="caret-right" w="bold" cls="chev" />
              </button>
              {x.parts && food && (
                <div className="gl-fs">
                  {x.parts.map((p) => (
                    <button type="button" key={p.id} onClick={() => onOpen(p.id)}>
                      <span>{cat(p.id).name}</span>
                      <em>{eur(p.amount)}</em>
                    </button>
                  ))}
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
      {rows.length > limit && (
        <button type="button" className="lnk c" onClick={() => onAll(!all)}>
          {all ? t("mn.lessCats") : t("mn.allCats", { n: rows.length })}
        </button>
      )}
    </>
  );
}

/* ------------------------------------------------------------------ chýbajúce bločky */
const MONTH_MS = 30 * 86_400_000;
export function MissingReceipts({ compact, g }: { compact?: boolean; g: boolean }) {
  const { household } = useHousehold();
  const navigate = useNavigate();
  const lists = useLists(household.id).data ?? [];
  const stats = useListStats(household.id).data;
  // Vo Výdavkoch je pásik zbalený do jedného riadku, aby neodtlačil prehľad; nákupy sa ukážu po ťuknutí.
  // Z Domova („Treba vybaviť“, ?chyba=1) sa rozbalí sám a posunie na obrazovku.
  const [params] = useSearchParams();
  const auto = !compact && params.get("chyba") === "1";
  const [open, setOpen] = useState(auto);
  const box = useRef<HTMLDivElement>(null);
  const now = Date.now();
  const ms = lists
    .filter((l) => l.completed_at && l.receipt_state === "LATER" && now - new Date(l.completed_at).getTime() <= MONTH_MS)
    .sort((a, b) => b.completed_at!.localeCompare(a.completed_at!));
  const has = ms.length > 0;
  useEffect(() => {
    if (!auto || !has) return;
    // Po prechode z Domova (animácia stránky ~0,4 s) posunúť kartu tesne pod hornú lištu s tlačidlami (~76 px + výrez).
    // Grafy nad kartou sa ešte dočítavajú a posúvajú ju nižšie → zarovnať znova, kým sa používateľ sám nedotkne obrazovky.
    let touched = false;
    const stop = () => (touched = true);
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("wheel", stop, { passive: true });
    const align = () => {
      const el = box.current;
      if (!el || touched) return;
      const probe = document.createElement("div");
      probe.style.cssText = "position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top,0px)";
      document.body.appendChild(probe);
      const sat = parseFloat(getComputedStyle(probe).paddingTop) || 0;
      probe.remove();
      const off = el.getBoundingClientRect().top - sat - 76;
      if (Math.abs(off) > 8) window.scrollTo({ top: Math.max(0, window.scrollY + off), behavior: "smooth" });
    };
    const ids = [450, 1300, 2200].map((ms) => window.setTimeout(align, ms));
    return () => {
      ids.forEach((i) => window.clearTimeout(i));
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("wheel", stop);
    };
  }, [auto, has]);
  if (!has) return null;
  const list = compact ? ms.slice(0, 1) : open ? ms : [];
  const { drop: dropMany } = useDropReceipts(household.id);
  return (
    <div ref={box} className={`card mrc${g ? " glass2" : ""}`} role="region" aria-label={t("mn.missingAria")}>
      {(() => {
        const head = (
          <>
            <span className="mrc-i">
              <I n="receipt" />
              <b>{ms.length}</b>
            </span>
            <div className="grow">
              <div className="t1">{tn("mn.missing", ms.length)}</div>
              <div className="meta sm">{t("mn.missingS")}</div>
            </div>
          </>
        );
        return compact ? (
          <div className="mrc-h">{head}</div>
        ) : (
          <button type="button" className="mrc-h an-mrct" aria-expanded={open} onClick={() => setOpen(!open)}>
            {head}
            <I n={open ? "caret-up" : "caret-down"} w="bold" cls="chev" />
          </button>
        );
      })()}
      {!compact && list.length > 0 && (
        <div className="lst mlst">
          {list.map((l) => (
            <MissingRow key={l.id} list={l} bought={stats?.get(l.id)?.bought ?? 0} onDrop={() => void dropMany([l.id])} />
          ))}
        </div>
      )}
      {compact &&
        list.map((l) => {
          const k = listStoreKey(l);
          const n = stats?.get(l.id)?.bought ?? 0;
          return (
            <div key={l.id} className="mrc-r">
              {k ? (
                <StoreTile k={k} s={36} />
              ) : (
                <span className="th ic">
                  <I n="basket" />
                </span>
              )}
              <button type="button" className="grow mrc-open" aria-label={t("mn.openTrip", { name: l.name })} onClick={() => navigate(`/history/${l.id}`)}>
                <b>{l.name}</b>
                <span className="sub">
                  {formatDateTime(l.completed_at!, { weekday: "short", day: "numeric", month: "numeric" }).replace(/ /g, "\u00a0")}
                  {n ? ` · ${tn("li.items", n).replace(/ /g, "\u00a0")}` : ""}
                </span>
              </button>
              <Btn cls="soft sm" onClick={() => navigate(`/scan?nakup=${l.id}`)}>
                <I n="camera" />
                {t("mn.photo")}
              </Btn>
            </div>
          );
        })}
      {compact && ms.length > 1 && <div className="meta sm">{t("mn.moreInMoney")}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ graf ceny */
const PAL = ["#3d7ccf", "#e09a2e", "#c0507a", "#2fa36b", "#8a6fd1", "#6b7280"];
export const storeColors = (h: { s: string }[]) => {
  const m: Record<string, string> = {};
  for (const x of h) if (!(x.s in m)) m[x.s] = PAL[Object.keys(m).length % PAL.length]!;
  return m;
};
const short = (d: string) => formatDateTime(new Date(`${d}T00:00`), { day: "numeric", month: "numeric" });
export function PriceChart({ h }: { h: { d: string; s: string; p: number }[] }) {
  if (!h.length) return null;
  const SC = storeColors(h);
  const W = 330, H = 150, L = 34, R = 10, T = 14, B = 26;
  const xs = h.map((x) => new Date(x.d).getTime());
  const x0 = Math.min(...xs), x1 = Math.max(...xs) + 1;
  const ps = h.map((x) => x.p);
  const lo = Math.min(...ps) * 0.85, hi = Math.max(...ps) * 1.08;
  const X = (v: number) => L + ((v - x0) / (x1 - x0 || 1)) * (W - L - R);
  const Y = (v: number) => T + (1 - (v - lo) / (hi - lo || 1)) * (H - T - B);
  const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.1];
  const path = h.map((x, i) => `${i ? "L" : "M"}${X(new Date(x.d).getTime()).toFixed(1)},${Y(x.p).toFixed(1)}`).join(" ");
  return (
    <svg className="pchart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t("mn.priceChart")}>
      {ticks.map((v, i) => (
        <g key={i}>
          <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} className="grid" />
          <text x={L - 6} y={Y(v) + 4} textAnchor="end" className="axl">
            {formatNumber(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </text>
        </g>
      ))}
      <path d={path} className="pl" fill="none" />
      {h.map((x, i) => (
        <circle key={i} cx={X(new Date(x.d).getTime())} cy={Y(x.p)} r={i === h.length - 1 ? 5.5 : 4} fill={SC[x.s]} className="pt" />
      ))}
      <text x={L} y={H - 6} className="axl">
        {short(h[0]!.d)}
      </text>
      <text x={W - R} y={H - 6} textAnchor="end" className="axl">
        {short(h[h.length - 1]!.d)}
      </text>
    </svg>
  );
}

/* ------------------------------------------------------------------ rozpočet */
export function BudgetSheet({ open, onClose, budget, spent }: { open: boolean; onClose: () => void; budget: number | null; spent: number }) {
  const { household } = useHousehold();
  const toast = useToast();
  const save = useSetBudget(household.id);
  const [v, setV] = useState(budget ?? 800);
  return (
    <Sheet open={open} onClose={onClose} label={t("mn.budgetTitle")}>
      <div className="sh-head">
        <h2>{t("mn.budgetTitle")}</h2>
      </div>
      <div className="sh-body">
        <div className="bigv">{eur0(v)}</div>
        <input type="range" min={300} max={2000} step={50} value={v} onChange={(e) => setV(+e.target.value)} aria-label={t("mn.budgetTitle")} />
        <div className="chips wrap c">
          {[600, 800, 1000, 1200].map((x) => (
            <button type="button" key={x} className={`chip plain${v === x ? " on" : ""}`} onClick={() => setV(x)}>
              {eur0(x)}
            </button>
          ))}
        </div>
        <p className="meta c">{t("mn.budgetSpent", { spent: eur(spent), pct: Math.round((spent / v) * 100) })}</p>
        <Btn
          cls="pri full"
          disabled={save.isPending}
          onClick={() =>
            save.mutate([{ categoryId: null, amount: v }], {
              onSuccess: () => {
                toast.show(t("mn.budgetSaved"), "success");
                onClose();
              },
              onError: (e) => toast.show(errorMessage(e), "error"),
            })
          }
        >
          {t("lm.save")}
        </Btn>
        {budget != null && (
          <button
            type="button"
            className="lnk c"
            onClick={() =>
              save.mutate([{ categoryId: null, amount: null }], {
                onSuccess: () => {
                  toast.show(t("mn.budgetRemoved"));
                  onClose();
                },
                onError: (e) => toast.show(errorMessage(e), "error"),
              })
            }
          >
            {t("mn.budgetNone")}
          </button>
        )}
      </div>
    </Sheet>
  );
}
