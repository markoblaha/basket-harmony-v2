/**
 * Výber veľkosti balenia (fáza 2, 14. 12.): návrhy, „Predáva sa na kusy“, vlastná veľkosť (g / ml / ks)
 * a kontrola nezvyčajnej veľkosti („Naozaj 1 kg?“). Rovnaký výber je v otázke počas nákupu (PackQuestion)
 * aj v detaile položky (Spresniť veľkosť balenia). Výber, na čo sa pýtať, je v packAsk.ts.
 */
import { useEffect, useRef, useState } from "react";
import { t } from "@/i18n";
import { E, I } from "@/mockup/ui";
import { Sheet } from "@/mockup/Sheet";
import { Btn } from "@/mockup/kit";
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
 * Otázka na veľkosť balenia ako spodné okno (návrh 5C, pokyn majiteľa 16. 12.): nadpis s výrobkom, „Preskočiť“ vpravo
 * hore, pod nadpisom malý text „Pozri na obal…“ (z 5A), veľké číselné pole, jednotky g · kg · ml · l · ks, návrhy
 * „Podľa bločkov“, „Predáva sa na kusy“ a Uložiť. kg a l sa uložia ako g a ml (databáza pozná g / ml / ks).
 */
const PACK_UNITS = ["g", "kg", "ml", "l", "ks"] as const;
type ShowUnit = (typeof PACK_UNITS)[number];
const toPack = (v: number, u: ShowUnit): [number, PackUnit] => (u === "kg" ? [v * 1000, "g"] : u === "l" ? [v * 1000, "ml"] : [v, u]);

export function PackSheet({
  ask,
  emoji,
  product,
  index,
  total,
  busy,
  onAnswer,
  onSkip,
  onClose,
}: {
  ask: PackAsk | null;
  emoji: string;
  /** Výrobok z bločku, s ktorým odhad počíta („Toastový chlieb“). */
  product: string | null;
  index: number;
  total: number;
  busy: boolean;
  onAnswer: (value: number, unit: PackUnit) => void;
  onSkip: () => void;
  /** Zatvorenie potiahnutím – otázka ostane pri položke v košíku („g?“). */
  onClose: () => void;
}) {
  const toast = useToast();
  const [val, setVal] = useState("");
  const [u, setU] = useState<ShowUnit>("g");
  const [sure, setSure] = useState(false);
  const key = ask?.key;
  useEffect(() => {
    setVal("");
    setU(ask?.unit ?? "g");
    setSure(false);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const n = parseAmount(val);
  const ok = !!n && n > 0 && n <= 50000 && (u !== "ks" || Number.isInteger(n));
  const [pv, pu] = ok ? toPack(Math.round(n! * 1000) / 1000, u) : [0, "g" as PackUnit];
  const save = () => {
    if (!ok) return toast.show(t("pk.invalid"), "error");
    if (!sure && packOdd(pv, pu)) return setSure(true);
    onAnswer(Math.round(pv * 10) / 10, pu);
  };
  return (
    <Sheet open={!!ask} onClose={onClose} label={t("pk.title")} cls="pks">
      {ask && (
        <>
          <div className="sh-head pks-h">
            <span className="th lg">
              <E k={emoji} s={36} />
            </span>
            <div className="grow">
              <h2>{t("pk.title")}</h2>
              <div className="meta">{[ask.name, product && product !== ask.name ? product : null].filter(Boolean).join(" · ")}</div>
            </div>
            <button type="button" className="pks-skip" onClick={onSkip}>
              {t("pk.skip")}
            </button>
          </div>
          <div className="sh-body">
            <p className="meta sm pks-why">{t("pk.why")}</p>
            <form
              className="pks-in"
              onSubmit={(e) => {
                e.preventDefault();
                save();
              }}
            >
              <input
                inputMode="decimal"
                value={val}
                onChange={(e) => {
                  setVal(e.target.value);
                  setSure(false);
                }}
                placeholder={u === "ks" ? t("pk.phKs") : t("pk.ph")}
                aria-label={t("pk.title")}
                enterKeyHint="done"
              />
              <span className="pks-u" aria-hidden="true">
                {u}
              </span>
            </form>
            <div className="seg pks-seg" role="radiogroup" aria-label={t("pk.unitAria")}>
              {PACK_UNITS.map((x) => (
                <button
                  type="button"
                  key={x}
                  role="radio"
                  aria-checked={u === x}
                  className={u === x ? "on" : undefined}
                  onClick={() => {
                    setU(x);
                    setSure(false);
                  }}
                >
                  {x}
                </button>
              ))}
            </div>
            {(
              <div>
                {ask.options.length > 0 && <span className="k">{t("pk.byReceipts")}</span>}
                <div className="chips wrap pq-c">
                  {ask.options.map((v) => {
                    const lbl = packLabel(v, ask.unit);
                    const [q, qu] = lbl.split(" ");
                    const on = ok && pv === v && pu === ask.unit;
                    return (
                      <button
                        type="button"
                        key={v}
                        className={`chip plain${on ? " on" : ""}`}
                        onClick={() => {
                          setVal(q ?? String(v));
                          setU((qu as ShowUnit) ?? ask.unit);
                          setSure(false);
                        }}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                  <button type="button" className="chip plain" disabled={busy} onClick={() => onAnswer(1, "ks")}>
                    {t("pk.piece")}
                  </button>
                </div>
              </div>
            )}
            <p className="meta sm">{t("pk.nOf", { i: index, n: total })}</p>
          </div>
          <div className="sh-foot">
            {sure ? (
              <div className="pq-sure" role="alert">
                <b>{t("pk.sure", { size: packLabel(pv, pu) })}</b>
                <div className="sh-act">
                  <Btn cls="soft" onClick={() => setSure(false)}>
                    {t("pk.fix")}
                  </Btn>
                  <Btn cls="pri" disabled={busy} onClick={save}>
                    {t("pk.yes")}
                  </Btn>
                </div>
              </div>
            ) : (
              <Btn cls="pri full" disabled={busy || !ok} onClick={save}>
                {ok ? t("pk.saveSize", { size: packLabel(pv, pu) }) : t("pk.save")}
              </Btn>
            )}
          </div>
        </>
      )}
    </Sheet>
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
