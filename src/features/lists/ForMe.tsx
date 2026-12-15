/**
 * „Aj pre mňa“ pri surovine z receptu (pokyn majiteľa 15. 12.): „pre mňa“ je JEDNO množstvo v JEDNEJ jednotke –
 * buď kusy („500 g na recept + 1 ks pre mňa“), alebo gramy/ml ako recept („500 g + 200 g = spolu 700 g“), nikdy oboje.
 * Výber nastaví hodnotu (nepridáva navrch): ks | g, − číslo +, náhľad „Spolu na nákup“ tým istým výpočtom ako
 * riadok nákupu (buyParts), Uložiť. Ak už niečo pre teba je, začne od toho.
 */
import { useState } from "react";
import { t } from "@/i18n";
import { formatNumber } from "@/i18n";
import { I } from "@/mockup/ui";
import { unitLabel } from "@/lib/parseItem";
import type { RecipeAmount } from "./amounts";
import { countOf, unitFactor, unitFamily } from "./qty";
import { buyParts } from "./recipeSections";

type Own = { quantity: number | null; unit: string | null };

/** Krok pre gramy/ml podľa toho, koľko chce recept (5 g soli inak ako 500 g smotany). */
const stepOf = (recipeBase: number) => (recipeBase >= 1000 ? 250 : recipeBase >= 200 ? 100 : recipeBase >= 50 ? 50 : 10);

export function ForMe({
  recipe,
  own,
  busy,
  onSave,
  onClose,
}: {
  recipe: RecipeAmount | null;
  /** Vlastné položky toho istého výrobku (zvyčajne jedna). */
  own: Own[];
  busy?: boolean;
  onSave: (quantity: number, unit: string | null) => void;
  onClose: () => void;
}) {
  // druh jednotky receptu, v ktorom sa dá sčítať (g alebo ml); kusy vždy
  const wt = (recipe?.parts ?? []).find((p) => p.qty > 0 && (unitFamily(p.unit) === "g" || unitFamily(p.unit) === "ml")) ?? null;
  const fam = wt ? unitFamily(wt.unit) : null;
  const step = wt ? stepOf(wt.qty * unitFactor(wt.unit)) : 1;
  const start = (() => {
    const o = own[0];
    if (o && fam && unitFamily(o.unit) === fam) return { u: fam, v: own.filter((x) => unitFamily(x.unit) === fam).reduce((s, x) => s + countOf(x.quantity) * unitFactor(x.unit), 0) };
    if (o && unitFamily(o.unit) === "ks") return { u: "ks", v: own.filter((x) => unitFamily(x.unit) === "ks").reduce((s, x) => s + countOf(x.quantity), 0) };
    return { u: "ks", v: 1 };
  })();
  const [u, setU] = useState(start.u);
  const [v, setV] = useState(start.v);
  const [txt, setTxt] = useState<string | null>(null);
  const st = u === "ks" ? 1 : step;
  const set = (n: number) => {
    setTxt(null);
    setV(Math.max(st, Math.round(n / st) * st));
  };
  const unitText = (x: string) => (x === "ks" ? unitLabel("ks") : x);
  const total = buyParts(recipe, [{ quantity: v, unit: u === "ks" ? null : u }]);
  const ok = v > 0 && Number.isFinite(v);

  return (
    <div className="rp-fm" role="group" aria-label={t("li.forMeAsk")}>
      <div className="rp-fmh">
        <span className="rp-fml">{t("li.forMeAsk")}</span>
        {fam ? (
          <span className="rp-seg" role="radiogroup" aria-label={t("li.forMeUnit")}>
            {["ks", fam].map((x) => (
              <button
                key={x}
                type="button"
                role="radio"
                aria-checked={u === x}
                className={u === x ? "on" : undefined}
                onClick={() => {
                  if (u === x) return;
                  setU(x);
                  setTxt(null);
                  setV(x === "ks" ? 1 : step);
                }}
              >
                {unitText(x)}
              </button>
            ))}
          </span>
        ) : null}
      </div>
      <div className="rp-stp">
        <button type="button" className="ib" onClick={() => set(v - st)} disabled={v <= st} aria-label={t("li.forMeLess")}>
          <I n="minus" w="bold" />
        </button>
        <label className="rp-val">
          <input
            inputMode={u === "ks" ? "numeric" : "decimal"}
            value={txt ?? formatNumber(v, { maximumFractionDigits: 2 })}
            aria-label={t("li.forMeAmount", { unit: unitText(u) })}
            onChange={(e) => {
              setTxt(e.target.value);
              const n = Number(e.target.value.replace(",", ".").replace(/\s/g, ""));
              if (Number.isFinite(n)) setV(u === "ks" ? Math.round(n) : n);
            }}
            onBlur={() => setTxt(null)}
          />
          <span>{unitText(u)}</span>
        </label>
        <button type="button" className="ib" onClick={() => set(v + st)} aria-label={t("li.forMeMore")}>
          <I n="plus" w="bold" />
        </button>
      </div>
      <p className="rp-fmt">
        {t("li.forMeTotal")} <b>{total.join(" + ")}</b>
      </p>
      <div className="rp-xb">
        <button type="button" className="chip plain" onClick={onClose}>
          {t("li.forMeCancel")}
        </button>
        <button type="button" className="chip rp-fms" disabled={!ok || busy} onClick={() => onSave(v, u === "ks" ? null : u)}>
          <I n="check" w="bold" />
          {t("li.forMeSave")}
        </button>
      </div>
    </div>
  );
}
