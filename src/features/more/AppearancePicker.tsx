/**
 * Voľba vzhľadu: farebná téma (Jantár, Oceán, Smaragd, Indigo, Grafit) s náhľadom pozadia a tlačidla,
 * režim (svetlý / tmavý / podľa systému) a jazyk.
 */
import type { CSSProperties } from "react";
import { Seg as KitSeg } from "@/components/kit";
import { useToast } from "@/components/toast";
import { LOCALES, t, useLocale, type Key, type Locale } from "@/i18n";
import { I, Seg } from "@/mockup/ui";
import { PALETTES, useTheme, type Palette, type ThemePreference } from "@/theme/ThemeProvider";

/** Farby náhľadu: tlačidlo témy v aktuálnom režime (rovnaké ako v src/styles/palettes.css). */
const SWATCH: Record<Palette, { light: [string, string]; dark: [string, string] }> = {
  jantar: { light: ["#dd6b33", "#b54a19"], dark: ["#e8763d", "#c2501c"] },
  ocean: { light: ["#4c80e6", "#2c59c4"], dark: ["#5b8cf0", "#3463d2"] },
  smaragd: { light: ["#219e70", "#127a55"], dark: ["#26a877", "#147f59"] },
  indigo: { light: ["#7464e6", "#5241c8"], dark: ["#8676ef", "#5e4ad6"] },
  grafit: { light: ["#3b3b41", "#17171a"], dark: ["#ffffff", "#d9dae0"] },
};

/** Výber farebnej témy a režimu. */
export function ThemePicker() {
  const { preference, resolved, palette, setPreference, setPalette } = useTheme();
  const toast = useToast();
  const mode = resolved === "dark" ? "dark" : "light";
  return (
    <div className="bhm bhm-inline">
      <div className="body" style={{ padding: 0, gap: 12 }}>
        <div className="tpick pal">
          {PALETTES.map((id) => {
            const label = `more.appearance.${id}` as Key;
            const [c1, c2] = SWATCH[id][mode];
            return (
              <button
                type="button"
                key={id}
                className={`tp${palette === id ? " on" : ""}`}
                aria-pressed={palette === id}
                onClick={() => {
                  setPalette(id);
                  toast.show(t("more.appearance.picked", { name: t(label) }));
                }}
              >
                <span className="tprev" style={{ backgroundImage: `url(/bg/${id}-${mode}.webp)` } as CSSProperties}>
                  <span className="pp-c">
                    <span className="pp-b" style={{ background: `linear-gradient(180deg, ${c1}, ${c2})` }} />
                  </span>
                </span>
                <span className="tpt">
                  <b>
                    {t(label)}
                    {palette === id && <I n="check-circle" />}
                  </b>
                  <small>{t(`more.appearance.${id}Sub` as Key)}</small>
                </span>
              </button>
            );
          })}
        </div>
        <div className="h2 sm">{t("more.appearance.title")}</div>
        <Seg
          items={[
            ["light", t("more.appearance.light")],
            ["dark", t("more.appearance.dark")],
            ["system", t("more.appearance.system")],
          ]}
          value={preference}
          onChange={(v: ThemePreference) => setPreference(v)}
        />
        {preference === "system" && <p className="meta sm">{resolved === "dark" ? t("more.appearance.nowDark") : t("more.appearance.nowLight")}</p>}
      </div>
    </div>
  );
}

const LANGUAGE_LABEL: Record<Locale, Key> = { sk: "more.language.sk", en: "more.language.en" };

/** Jazyk: prepínač v riadku nastavení (Slovenčina | English). */
export function LanguagePicker({ style }: { style?: React.CSSProperties }) {
  const { locale, setLocale } = useLocale();
  return (
    <KitSeg
      // Na úzkom displeji (320 px) užší, aby sa zmestil aj názov riadku (inak „J a…“, audit 29. 11.).
      style={{ width: "clamp(136px, 44vw, 170px)", ...style }}
      options={LOCALES.map((code) => ({ value: code, label: t(LANGUAGE_LABEL[code]) }))}
      value={locale}
      onChange={(v) => setLocale(v)}
    />
  );
}
