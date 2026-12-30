/**
 * Dráha vejára: sklenený oblúk, ktorý vedie stredmi bublín a drží ich pokope.
 *
 * Rozvinutie je ako pri ručnom vejári: ľavá a pravá polovica sa otáčajú spod seba a každú odkrýva pevný výrez.
 * Otáčajú sa rovnakou krivkou ako krajné bubliny (plus.css), takže koniec oblúka je v každom snímku pod bublinou.
 * Kreslenie čiary (stroke-dashoffset) ani maska by na iPhone nebežali na grafickom čipe – otáčanie áno.
 * Po dráhe sa kĺže svetlo k bubline, ktorá je odporúčaná alebo na ktorú mieri prst.
 */
import { memo, type CSSProperties } from "react";

const BOX = 180;
/** Polovica šírky pásu; bublina má polomer 34, takže koniec pásu vždy zakryje. */
const HALF = 22;
const DOTS = 24;

/** Oblúk okolo stredu (0, 0); uhly v stupňoch od zvislice, doprava kladné. */
function arc(r: number, from: number, to: number, move = true) {
  const p = (a: number) => `${(r * Math.sin((a * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((a * Math.PI) / 180)).toFixed(2)}`;
  return `${move ? `M${p(from)}` : ""}A${r} ${r} 0 0 1 ${p(to)}`;
}
const view = `${-BOX} ${-BOX} ${2 * BOX} ${2 * BOX}`;

/** Polovica pásu: od krajnej bubliny po vrchol a kus za ním (pri dokmite pružiny by inak hore vznikla medzera). */
function Half({ r, side }: { r: number; side: "l" | "r" }) {
  return (
    <span className={`plus-half ${side}`}>
      <svg viewBox={view}>
        <path className="glow" d={arc(r, -90, 24)} />
        <path className="band" d={arc(r, -90, 24)} />
        <path className="rim" d={arc(r + HALF, -90, 24)} />
        <path className="rim in" d={`M${-r - HALF} 0A${HALF} ${HALF} 0 0 0 ${HALF - r} 0${arc(r - HALF, -90, 24, false)}`} />
        {/* bodky sú rozrátané tak, aby medzera sedela aj na vrchole, kde sa polovice stretnú */}
        <path className="dots" d={arc(r, -90, 0)} pathLength={DOTS} />
      </svg>
    </span>
  );
}

export const FanArc = memo(function FanArc({ r, light, lit }: { r: number; /** uhol bubliny, pri ktorej svetlo stojí */ light: number; lit: boolean }) {
  return (
    <div className="plus-arc" aria-hidden="true">
      <Half r={r} side="l" />
      <Half r={r} side="r" />
      <span className={`plus-light${lit ? " on" : ""}`} style={{ "--la": `${light}deg` } as CSSProperties}>
        <svg viewBox={view}>
          <linearGradient id="plus-lg" gradientUnits="userSpaceOnUse" x1={-r * 0.72} x2={r * 0.72} y1="0" y2="0">
            <stop offset="0" stopOpacity="0" />
            <stop offset=".5" stopOpacity="1" />
            <stop offset="1" stopOpacity="0" />
          </linearGradient>
          <path className="beam" d={arc(r, -62, 62)} />
          <path className="edge" d={arc(r + HALF, -62, 62)} />
          <path className="core" d={arc(r, -62, 62)} />
        </svg>
      </span>
    </div>
  );
});
