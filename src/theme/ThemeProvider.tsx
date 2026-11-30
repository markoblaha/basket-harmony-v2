/**
 * Vzhľad appky = farebná téma × režim. Kostra je jedna (sklenené panely, trieda g na <html>).
 *  - téma (bh.style): Jantár, Oceán, Smaragd, Indigo, Grafit – pozadie a farba tlačidiel (src/styles/palettes.css),
 *  - režim (bh.theme): svetlý, tmavý alebo podľa systému.
 * Voľba sa pamätá v zariadení (každý telefón si môže zvoliť inak) a premieta sa do atribútov
 * data-pal a data-theme na <html>.
 *
 * Rovnaká logika beží aj v krátkom skripte v index.html – ten nastaví vzhľad ešte
 * pred prvým vykreslením, aby pri tmavom režime nebliklo svetlé pozadie.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { refreshStatusBarAfterThemeChange, syncStatusBar } from "./statusBar";

export type ThemePreference = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
/** Farebné témy v poradí, v akom sa ponúkajú. */
export const PALETTES = ["jantar", "ocean", "smaragd", "indigo", "grafit"] as const;
export type Palette = (typeof PALETTES)[number];

const MODE_KEY = "bh.theme";
const STYLE_KEY = "bh.style";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* súkromný režim prehliadača – voľba platí do zatvorenia */
  }
}

/** Staré voľby (farebná téma) sa zmenia na svetlý režim. */
function readPreference(): ThemePreference {
  const stored = read(MODE_KEY);
  if (stored === "color") return "light";
  return stored === "light" || stored === "dark" ? stored : "system";
}

/** Staré témy (Teplá kuchyňa, Sklo, Bistro) sa zmenia na Jantár – je najbližšie pôvodnej oranžovej. */
function readPalette(): Palette {
  const v = read(STYLE_KEY);
  return (PALETTES as readonly string[]).includes(v ?? "") ? (v as Palette) : "jantar";
}

type ThemeState = {
  preference: ThemePreference;
  /** Čo sa skutočne zobrazuje (pri "system" podľa zariadenia). */
  resolved: ResolvedTheme;
  /** Kostra vzhľadu – jediná (sklo); komponenty podľa nej volia sklenené varianty. */
  style: "glass";
  palette: Palette;
  setPreference: (preference: ThemePreference) => void;
  setPalette: (palette: Palette) => void;
};

const ThemeContext = createContext<ThemeState | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<ThemePreference>(readPreference);
  const [palette, setPaletteState] = useState<Palette>(readPalette);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(DARK_QUERY).matches);
  const firstRender = useRef(true);

  useEffect(() => {
    const query = window.matchMedia(DARK_QUERY);
    const onChange = () => {
      setSystemDark(query.matches);
      // Režim „Podľa systému“: iPhone sa sám prepol (napr. večer na tmavý) – lištu treba prečítať znova.
      if (readPreference() === "system") refreshStatusBarAfterThemeChange();
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  // Zmena voľby v inej karte alebo okne tej istej appky.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === MODE_KEY) setPreferenceState(readPreference());
      if (e.key === STYLE_KEY) setPaletteState(readPalette());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const resolved: ResolvedTheme = preference === "system" ? (systemDark ? "dark" : "light") : preference;

  useEffect(() => {
    const root = document.documentElement;
    // Pri ručnej zmene farby jemne prelínajú; pri štarte appky sa nič neanimuje.
    if (!firstRender.current && (root.dataset.theme !== resolved || root.dataset.pal !== palette)) {
      root.classList.add("theme-fade");
      window.setTimeout(() => root.classList.remove("theme-fade"), 350);
    }
    firstRender.current = false;
    root.dataset.theme = resolved;
    root.dataset.style = "glass";
    root.dataset.pal = palette;
    // Triedy z mockupu (g = sklenené panely, t-d / t-l = režim) – štýly src/mockup/mockup.css, farby témy podľa data-pal.
    root.classList.remove("w", "b");
    root.classList.add("g");
    root.classList.toggle("t-d", resolved === "dark");
    root.classList.toggle("t-l", resolved === "light");
    root.style.colorScheme = resolved;
    // Lišta iPhonu (hodiny, batéria) vo farbe vrchu obrazovky – src/theme/statusBar.ts.
    syncStatusBar();
  }, [resolved, palette]);

  const setPreference = useCallback((next: ThemePreference) => {
    write(MODE_KEY, next);
    setPreferenceState(next);
    refreshStatusBarAfterThemeChange();
  }, []);

  const setPalette = useCallback((next: Palette) => {
    write(STYLE_KEY, next);
    setPaletteState(next);
    refreshStatusBarAfterThemeChange();
  }, []);

  const value = useMemo(
    () => ({ preference, resolved, style: "glass" as const, palette, setPreference, setPalette }),
    [preference, resolved, palette, setPreference, setPalette],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeState {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme mimo ThemeProvider");
  return ctx;
}
