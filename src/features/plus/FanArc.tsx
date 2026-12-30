/**
 * Dráha vejára: jeden čistý pás, ktorý vedie stredmi bublín a drží ich pokope.
 *
 * Rozvinutie je ako pri ručnom vejári: ľavá a pravá polovica sa otáčajú spod seba a každú odkrýva pevný výrez.
 * Otáčajú sa rovnakou krivkou ako krajné bubliny (plus.css), takže koniec pásu je v každom snímku pod bublinou.
 * Kreslenie čiary (stroke-dashoffset) ani maska by na iPhone nebežali na grafickom čipe – otáčanie áno.
 * Farba je na páse len v pohybe: stopa za letiacimi bublinami (zhasne, keď dosadnú), záblesk z ťuknutej bubliny
 * a svetlo pod prstom pri ťahu. V pokoji je pás pokojný a všetky bubliny rovnocenné.
 */
import { memo, type CSSProperties } from "react";

const BOX = 180;
/** Šírka pásu. Bublina má priemer 68 a vylieta v polovičnej veľkosti, takže koniec pásu zakryje vždy. */
const BAND = 30;

/** Oblúk okolo stredu (0, 0); uhly v stupňoch od zvislice, doprava kladné. */
function arc(r: number, from: number, to: number) {
  const p = (a: number) => `${(r * Math.sin((a * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((a * Math.PI) / 180)).toFixed(2)}`;
  return `M${p(from)}A${r} ${r} 0 0 1 ${p(to)}`;
}
const view = `${-BOX} ${-BOX} ${2 * BOX} ${2 * BOX}`;

/** Polovica pásu: od krajnej bubliny po vrchol a kus za ním (pri dokmite pružiny by inak hore vznikla medzera). */
function Half({ r, side }: { r: number; side: "l" | "r" }) {
  const d = arc(r, -90, 24);
  return (
    <span className={`plus-half ${side}`}>
      <svg viewBox={view}>
        <linearGradient id={`plus-g${side}`} gradientUnits="userSpaceOnUse" x1={-r} x2="0" y1="0" y2="0">
          <stop className="g0" offset="0" />
          <stop className="g1" offset="1" />
        </linearGradient>
        <path className="line" d={d} strokeWidth={BAND + 2} />
        <path d={d} stroke={`url(#plus-g${side})`} strokeWidth={BAND} />
      </svg>
      <svg className="tail" viewBox={view}>
        <linearGradient id={`plus-t${side}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2={-r * 0.94}>
          <stop offset="0" stopOpacity=".85" />
          <stop offset=".45" stopOpacity=".3" />
          <stop offset="1" stopOpacity="0" />
        </linearGradient>
        <path d={arc(r, -90, -20)} stroke={`url(#plus-t${side})`} strokeWidth={BAND} />
      </svg>
    </span>
  );
}

export const FanArc = memo(function FanArc({ r, light, mode }: { r: number; /** uhol bubliny, z ktorej svetlo ide */ light: number; /** aim = drží sa pod prstom, flash = raz preblikne */ mode: "" | "aim" | "flash" }) {
  return (
    <div className="plus-arc" aria-hidden="true">
      <Half r={r} side="l" />
      <Half r={r} side="r" />
      <span className={`plus-light ${mode}`} style={{ "--la": `${light}deg` } as CSSProperties}>
        <svg viewBox={view}>
          <linearGradient id="plus-lg" gradientUnits="userSpaceOnUse" x1={-r * 0.8} x2={r * 0.8} y1="0" y2="0">
            <stop offset="0" stopOpacity="0" />
            <stop offset=".5" stopOpacity=".75" />
            <stop offset="1" stopOpacity="0" />
          </linearGradient>
          <path d={arc(r, -56, 56)} stroke="url(#plus-lg)" strokeWidth={BAND} />
        </svg>
      </span>
    </div>
  );
});
