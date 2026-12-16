/**
 * Filter receptov (bod 13, pokyn majiteľa 16. 12.): kde hľadať (len v kategórii / vo všetkých receptoch), čas,
 * náročnosť a „bez alergénu“. Čas a náročnosť len pri receptoch, kde ich uvádza pôvodná stránka (pri vlastných
 * receptoch podľa zápisu) – pravidlo „nič vymyslené“; ostatné recepty filter s časom či náročnosťou neukáže a povie to.
 * Alergény sú odvodené zo surovín (recipeAllergens); recept s neznámymi alergénmi pri „bez …“ nevyhovuje.
 */
import { t, type Key } from "@/i18n";
import { Sheet } from "@/mockup/Sheet";
import { Seg } from "@/mockup/ui";
import { Btn } from "@/mockup/kit";
import type { Allergen } from "./foods";
import { recipeAllergens } from "./kniha";
import type { Recipe } from "./types";

export type RFilter = { all: boolean; time: number | null; diff: 1 | 2 | 3 | null; noAl: Allergen[] };
export const NO_FILTER: RFilter = { all: false, time: null, diff: null, noAl: [] };
const TIMES = [30, 60] as const;
const ALS: Allergen[] = ["lepok", "mlieko", "vajcia", "orechy", "arasidy", "ryby", "soja", "zeler"];

/** Počet zapnutých častí filtra (odznak na tlačidle). */
export const filterCount = (f: RFilter) => (f.all ? 1 : 0) + (f.time ? 1 : 0) + (f.diff ? 1 : 0) + f.noAl.length;

/** Čas receptu v minútach zo stránky („< 90 min“ = 90); vlastný recept podľa zápisu; inak nevieme. */
function minutesOf(r: Recipe): number | null {
  if (!r.book) return r.minutes || null;
  const m = r.book.pageTime?.match(/\d+/);
  return m ? Number(m[0]) : null;
}
const diffOf = (r: Recipe): 1 | 2 | 3 | null => (r.book ? (r.book.pageDiff ?? null) : r.difficulty);

export function matchesRFilter(r: Recipe, f: RFilter) {
  if (f.time) {
    const m = minutesOf(r);
    if (m == null || m > f.time) return false;
  }
  if (f.diff) {
    const d = diffOf(r);
    if (d == null || d !== f.diff) return false;
  }
  if (f.noAl.length) {
    const a = recipeAllergens(r);
    if (a.unknown.length || f.noAl.some((x) => a.allergens.includes(x))) return false;
  }
  return true;
}

export function RecipeFilterSheet({
  open,
  onClose,
  value,
  onChange,
  catName,
  count,
}: {
  open: boolean;
  onClose: () => void;
  value: RFilter;
  onChange: (f: RFilter) => void;
  /** Názov kategórie, keď sa filtruje z kategórie (inak bez prepínača rozsahu). */
  catName: string | null;
  /** Koľko receptov filtru vyhovuje. */
  count: number;
}) {
  const set = (p: Partial<RFilter>) => onChange({ ...value, ...p });
  return (
    <Sheet open={open} onClose={onClose} label={t("rf.title")} cls="rfs">
      <div className="sh-head">
        <div className="grow">
          <h2>{t("rf.title")}</h2>
        </div>
      </div>
      <div className="sh-body">
        {catName && (
          <div>
            <span className="k">{t("rf.where")}</span>
            <Seg<"cat" | "all">
              items={[
                ["cat", t("rf.inCat", { name: catName })],
                ["all", t("rf.inAll")],
              ]}
              value={value.all ? "all" : "cat"}
              onChange={(v) => set({ all: v === "all" })}
            />
          </div>
        )}
        <div>
          <span className="k">{t("rf.time")}</span>
          <div className="chips wrap">
            <button type="button" className={`chip plain${value.time == null ? " on" : ""}`} onClick={() => set({ time: null })}>
              {t("rf.any")}
            </button>
            {TIMES.map((m) => (
              <button type="button" key={m} className={`chip plain${value.time === m ? " on" : ""}`} onClick={() => set({ time: value.time === m ? null : m })}>
                {t("rf.upTo", { n: m })}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="k">{t("rf.diff")}</span>
          <div className="chips wrap">
            <button type="button" className={`chip plain${value.diff == null ? " on" : ""}`} onClick={() => set({ diff: null })}>
              {t("rf.any")}
            </button>
            {([1, 2, 3] as const).map((d) => (
              <button type="button" key={d} className={`chip plain${value.diff === d ? " on" : ""}`} onClick={() => set({ diff: value.diff === d ? null : d })}>
                {t(`rc.diff.${d}` as Key)}
              </button>
            ))}
          </div>
          <p className="meta sm">{t("rf.pageNote")}</p>
        </div>
        <div>
          <span className="k">{t("rf.noAl")}</span>
          <div className="chips wrap">
            {ALS.map((a) => {
              const on = value.noAl.includes(a);
              return (
                <button type="button" key={a} aria-pressed={on} className={`chip plain${on ? " on" : ""}`} onClick={() => set({ noAl: on ? value.noAl.filter((x) => x !== a) : [...value.noAl, a] })}>
                  {t(`kb.al.${a}` as Key)}
                </button>
              );
            })}
          </div>
          <p className="meta sm">{t("rf.alNote")}</p>
        </div>
      </div>
      <div className="sh-foot">
        <div className="sh-act">
          <Btn cls="soft" onClick={() => onChange(NO_FILTER)} disabled={!filterCount(value)}>
            {t("rf.clear")}
          </Btn>
          <Btn cls="pri" onClick={onClose}>
            {t("rf.show", { n: count })}
          </Btn>
        </div>
      </div>
    </Sheet>
  );
}
