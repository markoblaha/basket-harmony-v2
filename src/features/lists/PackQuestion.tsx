/**
 * Výber veľkosti balenia (fáza 2, 14. 12.): návrhy, „Predáva sa na kusy“, vlastná veľkosť (g / ml / ks)
 * a kontrola nezvyčajnej veľkosti („Naozaj 1 kg?“). Rovnaký výber je v otázke počas nákupu (PackQuestion)
 * aj v detaile položky (Spresniť veľkosť balenia). Výber, na čo sa pýtať, je v packAsk.ts.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { useToast } from "@/components/toast";
import { parseAmount } from "@/features/receipts/format";
import { useSetProductSize } from "@/features/analytics/api";
import { errorMessage } from "@/lib/errors";
import type { Estimate } from "./itemCatalog";
import { packLabel, packOdd, packOptions, packStart, packWheel, type PackAsk, type PackUnit } from "./packAsk";

export function PackPicker({
  unit,
  options,
  busy,
  onPick,
  idKey,
}: {
  unit: "g" | "ml";
  options: number[];
  busy?: boolean;
  onPick: (value: number, unit: PackUnit) => void;
  /** Jedinečná časť id poľa (viac výberov na jednej obrazovke). */
  idKey: string;
}) {
  const toast = useToast();
  const [custom, setCustom] = useState(false);
  const [cu, setCu] = useState<PackUnit>(unit);
  const [val, setVal] = useState("");
  const [sure, setSure] = useState<{ v: number; u: PackUnit } | null>(null);
  const pick = (v: number, u: PackUnit) => (packOdd(v, u) ? setSure({ v, u }) : onPick(v, u));
  if (sure)
    return (
      <div className="pq-sure" role="alert">
        <b>{t("pk.sure", { size: packLabel(sure.v, sure.u) })}</b>
        <div className="chips wrap">
          <button type="button" className="chip plain on" disabled={busy} onClick={() => onPick(sure.v, sure.u)}>
            {t("pk.yes")}
          </button>
          <button type="button" className="chip plain" onClick={() => setSure(null)}>
            {t("pk.fix")}
          </button>
        </div>
      </div>
    );
  return (
    <>
      <div className="chips wrap pq-c">
        {options.map((v) => (
          <button type="button" key={v} className="chip plain" disabled={busy} onClick={() => pick(v, unit)}>
            {packLabel(v, unit)}
          </button>
        ))}
        <button type="button" className={`chip plain${custom ? " on" : ""}`} aria-expanded={custom} onClick={() => setCustom(!custom)}>
          {t("pk.other")}
        </button>
        <button type="button" className="chip plain" disabled={busy} onClick={() => onPick(1, "ks")}>
          {t("pk.piece")}
        </button>
      </div>
      {custom && (
        <form
          className="pq-in"
          onSubmit={(e) => {
            e.preventDefault();
            const n = parseAmount(val);
            if (!n || n <= 0 || (cu === "ks" && !Number.isInteger(n)) || n > 50000) return toast.show(t("pk.invalid"), "error");
            pick(Math.round(n * 10) / 10, cu);
          }}
        >
          <div className="chips" role="radiogroup" aria-label={t("pk.unitAria")}>
            {([unit, "ks"] as PackUnit[]).map((u) => (
              <button type="button" key={u} role="radio" aria-checked={cu === u} className={`chip plain${cu === u ? " on" : ""}`} onClick={() => setCu(u)}>
                {u}
              </button>
            ))}
          </div>
          <div className="search">
            <input
              id={`pack-${idKey}`}
              inputMode="decimal"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder={cu === "ks" ? t("pk.phKs") : t("pk.ph")}
              aria-label={t("pk.title")}
              autoFocus
            />
            <button type="submit" className="m" aria-label={t("pk.save")} disabled={busy}>
              <I n="check" w="bold" />
            </button>
          </div>
        </form>
      )}
    </>
  );
}

/**
 * Koliesko ako na iPhone: posunom prsta sa vyberie hodnota v strede (scroll-snap), ťuk na hodnotu ju vyberie,
 * šípky hore/dole na klávesnici tiež. Hodnoty sú len v rozumnom rozpätí pre daný výrobok (packWheel).
 */
const ROW = 40;
function Wheel({ values, value, onChange, unit, label }: { values: number[]; value: number; onChange: (v: number) => void; unit: PackUnit; label: string }) {
  const el = useRef<HTMLDivElement>(null);
  const idx = Math.max(0, values.indexOf(value));
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  // na začiatku a po zmene jednotky: vybraná hodnota v strede bez animácie
  useLayoutEffect(() => {
    if (el.current) el.current.scrollTop = idx * ROW;
  }, [values]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => void (settle.current && clearTimeout(settle.current)), []);
  const go = (i: number) => {
    const j = Math.min(values.length - 1, Math.max(0, i));
    el.current?.scrollTo({ top: j * ROW, behavior: "smooth" });
    onChange(values[j]!);
  };
  return (
    <div className="pw">
      <div className="pw-sel" aria-hidden="true" />
      <div
        ref={el}
        className="pw-s"
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={`pw-${unit}-${values[idx]}`}
        onScroll={(e) => {
          const top = e.currentTarget.scrollTop;
          const i = Math.min(values.length - 1, Math.max(0, Math.round(top / ROW)));
          if (values[i] !== value) {
            onChange(values[i]!);
            try {
              navigator.vibrate?.(4);
            } catch {
              /* bez vibrácie */
            }
          }
          if (settle.current) clearTimeout(settle.current);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") (e.preventDefault(), go(idx + 1));
          if (e.key === "ArrowUp") (e.preventDefault(), go(idx - 1));
        }}
      >
        {values.map((v, i) => (
          <div
            key={v}
            id={`pw-${unit}-${v}`}
            role="option"
            aria-selected={i === idx}
            className={`pw-o${i === idx ? " on" : Math.abs(i - idx) === 1 ? " n1" : ""}`}
            onClick={() => go(i)}
          >
            {packLabel(v, unit)}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Otázka počas nákupu po odškrtnutí veci, ktorej balenie appka nepozná (bod 5, pokyn majiteľa 16. 12.): okno v strede
 * obrazovky ako na iPhone, pozadie jemne rozmazané. „Koľko je v balení?“ + Preskočiť, veta „Pozri na obal…“, jednotky,
 * koliesko s najpravdepodobnejšou veľkosťou už nastavenou (stačí ťuknúť Potvrdiť), balenia z bločkov ako bubliny
 * a „Predáva sa na kusy“. Pri tovare na kusy (plienky 30 / 60 ks) sa pýta na počet kusov – pre férové porovnanie cien.
 */
export function PackQuestion({
  ask,
  emoji,
  index,
  total,
  busy,
  onAnswer,
  onSkip,
}: {
  ask: PackAsk;
  emoji: string;
  index: number;
  total: number;
  busy: boolean;
  onAnswer: (value: number, unit: PackUnit) => void;
  onSkip: () => void;
  gl?: string;
}) {
  const units: PackUnit[] = ask.unit === "ks" ? ["ks", "g", "ml"] : ask.unit === "ml" ? ["ml", "g", "ks"] : ["g", "ml", "ks"];
  const [u, setU] = useState<PackUnit>(ask.unit);
  const opts = u === ask.unit ? ask.options : packOptions(u, [], null);
  const values = useMemo(() => packWheel(u, opts), [u, opts.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const [v, setV] = useState(() => packStart(ask.options));
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.querySelector<HTMLElement>(".pw-s")?.focus({ preventScroll: true });
  }, [ask.key]);
  const pickUnit = (x: PackUnit) => {
    setU(x);
    setV(packStart(x === ask.unit ? ask.options : packOptions(x, [], null)));
  };
  return createPortal(
    <div className="bhm bhm-ovl pqd-ovl">
      <div className="pqd-scrim" aria-hidden="true" />
      <div ref={box} className="pqd" role="alertdialog" aria-modal="true" aria-labelledby="pqd-t" aria-describedby="pqd-d">
        <div className="pqd-h">
          <span className="th">
            <E k={emoji} />
          </span>
          <div className="grow">
            <b id="pqd-t">{t(u === "ks" ? "pk.titleKs" : "pk.title")}</b>
            <small>{[ask.name, ask.product && ask.product !== ask.name ? ask.product : null].filter(Boolean).join(" · ")}</small>
          </div>
          <button type="button" className="pqd-skip" onClick={onSkip}>
            {t("pk.skip")}
          </button>
        </div>
        <p id="pqd-d" className="pqd-d">
          {t("pk.lookPack")}
        </p>
        <div className="seg pqd-u" role="radiogroup" aria-label={t("pk.unitAria")}>
          {units.map((x) => (
            <button type="button" key={x} role="radio" aria-checked={u === x} className={u === x ? "on" : ""} onClick={() => pickUnit(x)}>
              {x}
            </button>
          ))}
        </div>
        <Wheel key={u} values={values} value={v} onChange={setV} unit={u} label={t("pk.title")} />
        <div className="chips wrap pqd-c">
          {u === ask.unit &&
            ask.options.map((o) => (
              <button type="button" key={o} className={`chip plain${o === v ? " on" : ""}`} disabled={busy} onClick={() => onAnswer(o, u)}>
                {packLabel(o, u)}
              </button>
            ))}
          <button type="button" className="chip plain" disabled={busy} onClick={() => onAnswer(1, "ks")}>
            {t("pk.piece")}
          </button>
        </div>
        <button type="button" className="btn pri full pqd-ok" disabled={busy || !v} onClick={() => onAnswer(v, u)}>
          {t("pk.confirm", { size: packLabel(v, u) })}
        </button>
        {total > 1 && <span className="pqd-n">{t("pk.nOf", { i: index, n: total })}</span>}
      </div>
    </div>,
    document.body,
  );
}

type Plan = { asks: PackAsk[]; skipped: string[] };
const PLAN_PREFIX = "bh.pack.";

function readPlan(sessionId: string): Plan | null {
  try {
    const raw = localStorage.getItem(PLAN_PREFIX + sessionId);
    const p = raw ? (JSON.parse(raw) as Plan) : null;
    return p && Array.isArray(p.asks) && Array.isArray(p.skipped) ? p : null;
  } catch {
    return null;
  }
}

function writePlan(sessionId: string, plan: Plan) {
  try {
    // otázky starších nákupov už netreba
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k?.startsWith(PLAN_PREFIX) && k !== PLAN_PREFIX + sessionId) localStorage.removeItem(k);
    }
    localStorage.setItem(PLAN_PREFIX + sessionId, JSON.stringify(plan));
  } catch {
    /* súkromný režim – výber platí do zatvorenia */
  }
}

/**
 * Na čo sa appka v tomto nákupe opýta: vyberie sa raz (keď je zapnuté nastavenie a načítané ceny) a uloží v zariadení
 * pre tento nákup – počas nákupu sa nemení ani po zatvorení a otvorení. „Preskočiť“ sa pamätá tiež.
 */
export function usePackPlan(sessionId: string, enabled: boolean, compute: () => PackAsk[]) {
  const [plan, setPlan] = useState<Plan | null>(() => readPlan(sessionId));
  const computeRef = useRef(compute);
  computeRef.current = compute;
  useEffect(() => {
    if (!enabled || plan) return;
    const p = { asks: computeRef.current(), skipped: [] };
    writePlan(sessionId, p);
    setPlan(p);
  }, [enabled, plan, sessionId]);
  const skip = (key: string) =>
    setPlan((p) => {
      if (!p) return p;
      const n = { ...p, skipped: [...new Set([...p.skipped, key])] };
      writePlan(sessionId, n);
      return n;
    });
  return { asks: enabled && plan ? plan.asks : [], skipped: new Set(plan?.skipped ?? []), skip };
}

/** Výrobok odhadu bez známej veľkosti balenia (balený, nie vážený) – dá sa spresniť. */
export const packUnknown = (e: Estimate | null): e is Estimate =>
  !!e && !e.price.shop && !e.perKg && !e.price.weighed && !(e.price.product.size_value && e.price.product.size_value > 0);

/**
 * Detail položky: „Spresniť veľkosť balenia“ – zapíše veľkosť priamo k výrobku, s ktorým odhad počíta
 * (set_product_size; platí pre všetky jeho nákupy a odhad sa hneď prepočíta).
 */
export function PackRefine({ e, sizes, liquid }: { e: Estimate; sizes: { v: number; u: string | null }[]; liquid: boolean }) {
  const toast = useToast();
  const save = useSetProductSize();
  const [open, setOpen] = useState(false);
  const p = e.price.product;
  const unit: "g" | "ml" = e.size?.ml || liquid ? "ml" : "g";
  const known = sizes.filter((x) => x.u === unit).map((x) => x.v);
  const options = packOptions(unit, known, (unit === "g" ? e.size?.g : e.size?.ml) ?? null);
  if (!open)
    return (
      <button type="button" className="chip plain pk-open" onClick={() => setOpen(true)}>
        <I n="pencil-simple" w="bold" />
        {t("pk.refine")}
      </button>
    );
  return (
    <div className="pk-ref">
      <p className="meta">{t("pk.refineD")}</p>
      <PackPicker
        unit={unit}
        options={options}
        busy={save.isPending}
        idKey={p.id}
        onPick={(value, u) =>
          save.mutate(
            { productId: p.id, value, unit: u },
            {
              onSuccess: () => {
                setOpen(false);
                toast.show(t("pk.refined", { size: packLabel(value, u) }), "success");
              },
              onError: (err) => toast.show(errorMessage(err), "error"),
            },
          )
        }
      />
    </div>
  );
}
