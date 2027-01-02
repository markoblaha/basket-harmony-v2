/**
 * Okno „vyber jedno“: riadky s dňom, názvom a popisom (zoznamy, nákupy bez bločku), dole voliteľne iná možnosť
 * („Nový zoznam“, „Bez nákupu“). Ťuk hneď vyberie, netreba potvrdzovať.
 */
import type { ReactNode } from "react";
import { DayTile } from "@/features/lists/DayTile";
import { Sheet } from "./Sheet";
import { I } from "./ui";

export type PickRow = { id: string; name: string; sub: string; day?: string | null; /** ikona namiesto dňa */ icon?: string; extra?: string };

export function PickSheet({
  open, onClose, title, note, rows, other, current, onPick,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  note?: ReactNode;
  rows: PickRow[];
  other?: PickRow;
  current?: string | null;
  onPick: (id: string) => void;
}) {
  const row = (r: PickRow) => (
    <button type="button" key={r.id} aria-pressed={current === r.id} onClick={() => onPick(r.id)}>
      {r.icon ? (
        <span className="hday ic" aria-hidden="true">
          <I n={r.icon} w="bold" />
        </span>
      ) : (
        <DayTile day={r.day ?? null} />
      )}
      <span className="tx">
        <b>{r.name}</b>
        <small>{r.sub}</small>
        {r.extra && <small>{r.extra}</small>}
      </span>
      {current === r.id && <I n="check-circle" />}
    </button>
  );
  return (
    <Sheet open={open} onClose={onClose} label={title} cls="picks">
      <div className="sh-head">
        <h2>{title}</h2>
      </div>
      <div className="sh-body">
        {note && <p className="meta">{note}</p>}
        {rows.length > 0 && <div className="menu pick">{rows.map(row)}</div>}
      </div>
      {/* mimo posúvanej časti – pri dlhom zozname by ju inak nebolo vidieť */}
      {other && (
        <div className="sh-foot">
          <div className="menu pick">{row(other)}</div>
        </div>
      )}
    </Sheet>
  );
}
