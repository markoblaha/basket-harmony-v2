/**
 * Výber veľkosti balenia (fáza 2, 14. 12.): návrhy, „Predáva sa na kusy“, vlastná veľkosť (g / ml / ks)
 * a kontrola nezvyčajnej veľkosti („Naozaj 1 kg?“). Rovnaký výber je v otázke počas nákupu (PackQuestion)
 * aj v detaile položky (Spresniť veľkosť balenia). Výber, na čo sa pýtať, je v packAsk.ts.
 */
import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { useToast } from "@/components/toast";
import { parseAmount } from "@/features/receipts/format";
import { useSetProductSize } from "@/features/analytics/api";
import { errorMessage } from "@/lib/errors";
import type { Estimate } from "./itemCatalog";
import { packLabel, packOdd, packOptions, type PackAsk, type PackUnit } from "./packAsk";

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
  const [cu2, setCu2] = useState<"g" | "kg" | "ml" | "l" | "ks">(unit);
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
  // Vlastná veľkosť (bod 5): všetky bežné jednotky z obalu – g, kg, ml, l, ks (kg a l sa uložia ako g a ml).
  const UNITS = ["g", "kg", "ml", "l", "ks"] as const;
  const toPack = (n: number, u: (typeof UNITS)[number]): [number, PackUnit] => (u === "kg" ? [n * 1000, "g"] : u === "l" ? [n * 1000, "ml"] : [n, u]);
  return (
    <>
      {/* návrhy ako veľké dlaždice v mriežke (jeden ťuk), pod nimi tiché voľby */}
      <div className="pq-c">
        {options.map((v) => (
          <button type="button" key={v} className="pq-o" disabled={busy} onClick={() => pick(v, unit)}>
            {packLabel(v, unit)}
          </button>
        ))}
      </div>
      <div className="pq-alt">
        <button type="button" className={custom ? "on" : ""} aria-expanded={custom} onClick={() => setCustom(!custom)}>
          <I n="pencil-simple" w="bold" />
          {t("pk.other")}
        </button>
        <button type="button" disabled={busy} onClick={() => onPick(1, "ks")}>
          <I n="hash" w="bold" />
          {t("pk.piece")}
        </button>
      </div>
      {custom && (
        <form
          className="pq-in"
          onSubmit={(e) => {
            e.preventDefault();
            const n = parseAmount(val);
            const [v, u] = toPack(n ?? 0, cu2);
            if (!n || n <= 0 || (u === "ks" && !Number.isInteger(v)) || v > 50000) return toast.show(t("pk.invalid"), "error");
            pick(Math.round(v * 10) / 10, u);
          }}
        >
          <div className="search">
            <input
              id={`pack-${idKey}`}
              inputMode="decimal"
              value={val}
              onChange={(e) => setVal(e.target.value)}
              placeholder={cu2 === "ks" ? t("pk.phKs") : t("pk.ph")}
              aria-label={t("pk.title")}
              autoFocus
            />
            <button type="submit" className="m" aria-label={t("pk.save")} disabled={busy}>
              <I n="check" w="bold" />
            </button>
          </div>
          <div className="seg pq-u" role="radiogroup" aria-label={t("pk.unitAria")}>
            {UNITS.map((u) => (
              <button type="button" key={u} role="radio" aria-checked={cu2 === u} className={cu2 === u ? "on" : ""} onClick={() => setCu2(u)}>
                {u}
              </button>
            ))}
          </div>
        </form>
      )}
    </>
  );
}

/** Otázka počas nákupu po odškrtnutí veci, ktorej balenie appka nepozná. Neblokuje – nákup ide ďalej. */
export function PackQuestion({
  ask,
  emoji,
  index,
  total,
  busy,
  onAnswer,
  onSkip,
  gl = "",
}: {
  ask: PackAsk;
  emoji: string;
  index: number;
  total: number;
  busy: boolean;
  onAnswer: (value: number, unit: PackUnit) => void;
  onSkip: () => void;
  /** Trieda skla v sklenenom vzhľade („ glass2“). */
  gl?: string;
}) {
  return (
    <section className={`card pq${gl}`} aria-label={t("pk.title")}>
      <div className="pq-h">
        <span className="th">
          <E k={emoji} />
        </span>
        <div className="grow">
          <b>{t("pk.title")}</b>
          <small>
            <span className="pq-n">{ask.name}</span> · {ask.recipe ? t("pk.whyRecipe") : t("pk.why")}
          </small>
        </div>
      </div>
      <PackPicker key={ask.key} unit={ask.unit} options={ask.options} busy={busy} onPick={onAnswer} idKey={ask.key} />
      <div className="pq-f">
        <span>{t("pk.nOf", { i: index, n: total })}</span>
        <button type="button" className="pq-skip" onClick={onSkip}>
          {t("pk.skip")}
          <I n="caret-right" w="bold" />
        </button>
      </div>
    </section>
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
  !!e && !e.perKg && !e.price.weighed && !(e.price.product.size_value && e.price.product.size_value > 0);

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
