/**
 * Čiary vejára (majiteľ 2. 1. 2027): pri otvorení vyjdú z tlačidla tenké oblúky a rozplynú sa (FanRings),
 * po pristátí bublín ostane jediný tenký oblúk, ktorý ich spája (FanArc).
 *
 * Oblúk je hotová polkružnica, ktorá sa spod vodorovnej hrany výrezu vytočí zľava doprava – vyzerá, akoby sa kreslil.
 * Kreslenie čiary (stroke-dashoffset) ani maska by na iPhone nebežali na grafickom čipe, otáčanie áno.
 * V pokoji po ňom pomaly prebehne mäkké svetlo tam a späť; pri ťahu svieti pod bublinou, na ktorú mieri prst.
 */
import { memo, type CSSProperties } from "react";

const BOX = 180;
const view = `${-BOX} ${-BOX} ${2 * BOX} ${2 * BOX}`;
/** Polomer oblúkov pri otvorení v kresbe; na obrazovke rastú cez scale (plus.css). */
const RING = 150;

/** Oblúk okolo stredu (0, 0); uhly v stupňoch od zvislice, doprava kladné. */
function arc(r: number, from: number, to: number) {
  const p = (a: number) => `${(r * Math.sin((a * Math.PI) / 180)).toFixed(2)} ${(-r * Math.cos((a * Math.PI) / 180)).toFixed(2)}`;
  return `M${p(from)}A${r} ${r} 0 0 1 ${p(to)}`;
}

/** Mäkké svetlo na vrchole oblúka: čiara, ktorá sa do strán stráca, a jemná žiara okolo nej. */
function Light({ r, half, id }: { r: number; half: number; id: string }) {
  const d = arc(r, -half, half);
  const x = r * Math.sin((half * Math.PI) / 180);
  return (
    <svg viewBox={view}>
      <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={-x} x2={x} y1="0" y2="0">
        <stop offset="0" stopOpacity="0" />
        <stop offset=".5" />
        <stop offset="1" stopOpacity="0" />
      </linearGradient>
      <path d={d} stroke={`url(#${id})`} strokeWidth="11" opacity=".1" />
      <path d={d} stroke={`url(#${id})`} strokeWidth="6" opacity=".16" />
      <path d={d} stroke={`url(#${id})`} strokeWidth="2.6" />
    </svg>
  );
}

export const FanRings = memo(function FanRings() {
  return (
    <div className="plus-rings">
      {[0, 1, 2].map((i) => (
        <svg key={i} viewBox="-152 -152 304 304">
          <linearGradient id={`plus-r${i}`} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={-RING} y2={RING}>
            <stop offset=".35" />
            <stop offset=".72" stopOpacity="0" />
          </linearGradient>
          <circle r={RING} stroke={`url(#plus-r${i})`} />
        </svg>
      ))}
    </div>
  );
});

export const FanArc = memo(function FanArc({ r, light, mode }: { r: number; /** uhol bubliny, z ktorej svetlo ide */ light: number; /** aim = drží sa pod prstom, flash = raz preblikne */ mode: "" | "aim" | "flash" }) {
  return (
    <div className="plus-arc" aria-hidden="true">
      <span className="plus-thread">
        <svg viewBox={view}>
          <linearGradient id="plus-tip" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={-r * 0.8} y2="0">
            <stop offset="0" stopOpacity="0" />
            <stop offset="1" />
          </linearGradient>
          <path className="plus-line" d={arc(r, -90, 90)} />
        </svg>
        {/* žiarivý koniec čiary, kým beží; keď dobehne, zhasne */}
        <svg className="plus-spark" viewBox={view}>
          <path d={arc(r, 37, 90)} stroke="url(#plus-tip)" strokeWidth="6" opacity=".16" />
          <path d={arc(r, 37, 90)} stroke="url(#plus-tip)" strokeWidth="2.6" />
        </svg>
      </span>
      <span className="plus-thread plus-pulse">
        <Light r={r} half={30} id="plus-pg" />
      </span>
      <span className={`plus-thread plus-light ${mode}`} style={{ "--la": `${light}deg` } as CSSProperties}>
        <Light r={r} half={46} id="plus-lg" />
      </span>
    </div>
  );
});
