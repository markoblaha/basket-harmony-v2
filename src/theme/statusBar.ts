/**
 * Systémová lišta iPhonu (hodiny, batéria) vo farbe vrchu obrazovky.
 *
 * Od iOS 26 appka z plochy kreslí aj pod lištu a iPhone jej farbu neberie z <meta name="theme-color">,
 * ale z pevného prvku navrchu stránky (pás #sbar z index.html), inak z pozadia body. Všetky tri miesta
 * (pás, pozadie body/html a theme-color pre Android a staršie iPhony) preto dostanú rovnakú farbu (--sbar):
 *  - bežné obrazovky: farba horného okraja pozadia témy (public/bg), pozadie do nej plynulo prechádza,
 *  - tmavé celoobrazovkové fotky (Ochutnávač, varenie): čierna, fotka do pásu plynulo prechádza.
 * iPhone farbu znova odčíta, keď sa pás objaví – pri každej zmene ho preto vymeníme za nový prvok.
 * Rovnaké farby nastavuje skript v index.html ešte pred prvým vykreslením.
 */
import { useEffect } from "react";

/** Farba vrchu bežných obrazoviek = priemerná farba horného okraja pozadia témy (public/bg/<téma>-<režim>.webp). */
export const BAR = {
  jantar: { light: "#f0dccd", dark: "#31150a" },
  ocean: { light: "#cedcf3", dark: "#092252" },
  smaragd: { light: "#d7e6db", dark: "#073422" },
  indigo: { light: "#dddaf0", dark: "#191752" },
  grafit: { light: "#ebebe9", dark: "#16171c" },
} as const;
/** Pás nad tmavou fotkou cez celú obrazovku. */
export const PHOTO_BAR = "#000000";

let photo = 0;

/** Nastaví farbu pásu podľa témy na <html> (data-pal, data-theme) a toho, či je otvorená tmavá fotka. */
export function syncStatusBar() {
  const root = document.documentElement;
  const pal = (root.dataset.pal ?? "") in BAR ? (root.dataset.pal as keyof typeof BAR) : "jantar";
  const theme = BAR[pal][root.dataset.theme === "dark" ? "dark" : "light"];
  const color = photo > 0 ? PHOTO_BAR : theme;
  root.style.setProperty("--sbar-t", theme);
  root.style.setProperty("--sbar", color);
  // Zmenu atribútu Safari niekedy prehliadne – nový meta prvok zaberie hneď.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  const meta = document.createElement("meta");
  meta.name = "theme-color";
  meta.content = color;
  document.head.appendChild(meta);
  const bar = document.createElement("div");
  bar.id = "sbar";
  bar.setAttribute("aria-hidden", "true");
  const old = document.getElementById("sbar");
  if (old) old.replaceWith(bar);
  else document.body.prepend(bar);
}

/** Appka spustená z plochy iPhonu (nie v Safari). */
function iosHomeScreenApp(): boolean {
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * iPhone si farbu lišty v appke z plochy prečíta pri spustení a po ručnej zmene témy či režimu ju už nezmení
 * (lišta ostala vo farbe predchádzajúcej témy – nahlásené 30. 11.). Appka sa preto po zmene načíta znova
 * (voľba je už uložená v zariadení); v prehliadači a na Androide netreba – tam farba zaberie hneď.
 */
export function refreshStatusBarAfterThemeChange() {
  if (!iosHomeScreenApp()) return;
  // Krátka pauza: dobehne prelínanie farieb a ťuk sa stihne ukázať. Appka na pozadí sa načíta až po návrate.
  const reload = () => window.setTimeout(() => window.location.reload(), 400);
  if (document.visibilityState === "visible") reload();
  else {
    const onShow = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", onShow);
      reload();
    };
    document.addEventListener("visibilitychange", onShow);
  }
}

/** Kým je obrazovka otvorená (a on = true), lišta je čierna – pre tmavé fotky cez celú plochu. */
export function useStatusBarPhoto(on = true) {
  useEffect(() => {
    if (!on) return;
    photo += 1;
    syncStatusBar();
    return () => {
      photo -= 1;
      syncStatusBar();
    };
  }, [on]);
}
