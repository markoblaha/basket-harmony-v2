/**
 * Časti appky pod otvoreným oknom alebo ponukou sú `inert` (čítačka ani klávesnica sa k nim nedostanú).
 *
 * Zmena `inert` prinúti prehliadač prepočítať štýly všetkého pod oknom. Keby sa to dialo v okamihu, keď sa okno začína
 * hýbať, prvé snímky animácie by vypadli – preto sa zapne až po nej. Ťuknutia zatiaľ zachytí závoj okna.
 * Tú istú časť môže prikrývať viac okien naraz; uvoľní sa až po poslednom.
 */
const held = new Map<HTMLElement, number>();
export const COVER_DELAY = 480;

export function cover(els: HTMLElement[], delay = COVER_DELAY): () => void {
  let on = false;
  const tm = setTimeout(() => {
    on = true;
    for (const el of els) {
      const n = held.get(el) ?? 0;
      if (!n) el.inert = true;
      held.set(el, n + 1);
    }
  }, delay);
  return () => {
    clearTimeout(tm);
    if (!on) return;
    for (const el of els) {
      const n = (held.get(el) ?? 1) - 1;
      if (n) held.set(el, n);
      else {
        held.delete(el);
        el.inert = false;
      }
    }
  };
}
