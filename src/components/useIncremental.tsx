/**
 * Postupné vykresľovanie dlhých zoznamov (kniha má 1 400+ receptov): najprv `step` položiek, ďalšie keď sa
 * používateľ priblíži k spodku (IntersectionObserver so značnou rezervou, takže čakanie nevidno). Naraz
 * vykreslených 1 400 kariet s fotkami trvalo na telefóne desiatky sekúnd. Počet zobrazených sa pamätá
 * pre danú obrazovku (memoKey), aby návrat z receptu obnovil aj polohu posúvania.
 */
import { useEffect, useRef, useState } from "react";

const shownBy = new Map<string, number>();

export function useIncremental<T>(list: T[], memoKey: string, step = 24) {
  const [n, setN] = useState(() => shownBy.get(memoKey) ?? step);
  const key = useRef(memoKey);
  if (key.current !== memoKey) {
    // Iný zoznam (filter, triedenie, iná kategória) – začína sa znova od začiatku.
    key.current = memoKey;
    const next = shownBy.get(memoKey) ?? step;
    if (next !== n) setN(next);
  }
  // Značka cez stav (nie ref): v okne (Sheet) sa obsah vloží až o krok neskôr a sledovanie sa musí spustiť vtedy.
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    shownBy.set(memoKey, n);
  }, [memoKey, n]);
  useEffect(() => {
    if (!el || n >= list.length) return;
    // Zoznam v okne (Sheet) sa posúva vo vlastnej ploche – rezerva musí platiť pre ňu, nie pre celú stránku.
    let root: HTMLElement | null = el.parentElement;
    while (root && root !== document.body && !/(auto|scroll)/.test(getComputedStyle(root).overflowY)) root = root.parentElement;
    const io = new IntersectionObserver((e) => e[0]?.isIntersecting && setN((x) => x + step), {
      root: root && root !== document.body && root !== document.documentElement ? root : null,
      rootMargin: "1200px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [el, n, list.length, step]);
  return {
    shown: n >= list.length ? list : list.slice(0, n),
    sentinel: n < list.length ? <div ref={setEl} aria-hidden="true" style={{ height: 1 }} /> : null,
  };
}
