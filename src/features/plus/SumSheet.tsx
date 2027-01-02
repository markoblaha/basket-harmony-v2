/**
 * „Zadať sumu“ – výdavok bez bločku. Buď k nákupu, pri ktorom bloček chýba (ťuk na nákup, nič sa nepíše),
 * alebo samostatný (pekáreň, trh, nájom): za čo, kedy a kategória. Jediné okno na ručnú sumu v appke:
 * tlačidlo Pridať, Výdavky aj Bločky. Pravidlá (jeden výdavok na nákup, neskorší bloček sumu nahradí) sú v databáze.
 */
import { useState } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { useAddTripExpense, useListStats, type ShoppingList } from "@/features/lists/api";
import { addDays, isoDay } from "@/features/lists/dates";
import { useMissingTrips } from "@/features/lists/missing";
import { useListTitle } from "@/features/lists/useListTitle";
import { useAddManualExpense, useUndoExpense } from "@/features/receipts/api";
import { parseAmount } from "@/features/receipts/format";
import { formatDateTime, formatEuro, t, tn } from "@/i18n";
import { CATEGORIES } from "@/lib/categories";
import { errorMessage } from "@/lib/errors";
import { listStoreKey, relDay, storeName } from "@/mockup/kit";
import { PickSheet, type PickRow } from "@/mockup/PickSheet";
import { Sheet } from "@/mockup/Sheet";
import { I } from "@/mockup/ui";

/** Riadky „Ku ktorému nákupu patrí?“ – nákupy, pri ktorých chýba bloček. */
export function useTripRows(householdId: string): (PickRow & { list: ShoppingList })[] {
  const trips = useMissingTrips(householdId);
  const stats = useListStats(householdId).data;
  const title = useListTitle(householdId);
  return trips.map((l) => ({ list: l, id: l.id, name: title(l), day: isoDay(new Date(l.completed_at!)), sub: `${relDay(l.completed_at!)} · ${tn("li.items", stats?.get(l.id)?.bought ?? 0)}` }));
}

export function SumSheet({ open, onClose, householdId }: { open: boolean; onClose: () => void; householdId: string }) {
  return (
    <Sheet open={open} onClose={onClose} label={t("plus.sum")} cls="nl gl-sumsh sumsh">
      {open && <SumForm onClose={onClose} householdId={householdId} />}
    </Sheet>
  );
}

/** Koľko nákupov je hneď poruke; ostatné sú pod „Ďalšie“. */
const NEAR = 3;

function SumForm({ onClose, householdId }: { onClose: () => void; householdId: string }) {
  const navigate = useNavigate();
  const toast = useToast();
  const addTrip = useAddTripExpense(householdId);
  const addOwn = useAddManualExpense(householdId);
  const undo = useUndoExpense();
  const trips = useTripRows(householdId);
  const [text, setText] = useState("");
  const [tripId, setTripId] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [what, setWhat] = useState("");
  const [date, setDate] = useState(() => isoDay(new Date()));
  const [cat, setCat] = useState("other");
  const today = isoDay(new Date());
  const yesterday = isoDay(addDays(new Date(), -1));

  const value = parseAmount(text);
  const sum = value !== null && value > 0 && value < 100_000 ? value : null;
  const trip = trips.find((x) => x.id === tripId) ?? null;
  const ready = sum !== null && (!!trip || (!!what.trim() && !!date && date <= today));
  const busy = addTrip.isPending || addOwn.isPending;
  // Nákup vybraný spod „Ďalšie“ nahradí tretí, aby bolo vidieť, čo je zvolené.
  const near = trip && !trips.slice(0, NEAR).includes(trip) ? [...trips.slice(0, NEAR - 1), trip] : trips.slice(0, NEAR);
  const other = date !== today && date !== yesterday;

  async function submit() {
    if (!ready || busy || sum === null) return;
    try {
      const id = trip
        ? await addTrip.mutateAsync({ listId: trip.id, amount: sum, store: storeName(listStoreKey(trip.list)) })
        : await addOwn.mutateAsync({ name: what.trim(), amount: sum, date, categoryId: cat });
      onClose();
      toast.show(trip ? t("plus.sumTrip", { sum: formatEuro(sum), name: trip.name }) : t("plus.sumSaved", { sum: formatEuro(sum) }), "success", {
        // Okno je už zavreté – hláška sa preto viaže na výsledok, nie na okno.
        undo: () => undo.mutateAsync(id).then(() => toast.show(t("plus.sumUndone")), (e) => toast.show(errorMessage(e), "error")),
        action: { label: t("common.open"), run: () => navigate(trip ? `/history/${trip.id}` : `/receipts/${id}`) },
      });
    } catch (e) {
      toast.show(errorMessage(e), "error");
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="sh-head">
        <h2>{t("plus.sum")}</h2>
      </div>
      <div className="sh-body">
        <label className="gl-sumin">
          <span className="sr-only">{t("mn.sumLabel")}</span>
          {/* Na dotykovom displeji klávesnica nevyskočí sama – zakryla by nákupy, z ktorých sa vyberá. */}
          <input inputMode="decimal" autoComplete="off" autoFocus={window.matchMedia("(hover: hover)").matches} placeholder="0,00" value={text} onChange={(e) => setText(e.target.value)} maxLength={9} style={{ width: `${Math.max(4, text.length) * 0.5 + 0.2}em` }} />
          <i aria-hidden="true">€</i>
        </label>
        {trips.length > 0 && (
          <div>
            <span className="k">{t("plus.sumTrips")}</span>
            <div className="chips tr">
              {near.map((x) => (
                <button type="button" key={x.id} className={`chip plain${tripId === x.id ? " on" : ""}`} aria-pressed={tripId === x.id} onClick={() => setTripId(tripId === x.id ? null : x.id)}>
                  <b>{x.name}</b>
                  {relDay(x.list.completed_at!)}
                </button>
              ))}
              {trips.length > NEAR && (
                <button type="button" className="chip plain" onClick={() => setPicking(true)}>
                  {t("plus.more", { n: trips.length - NEAR })}
                </button>
              )}
            </div>
          </div>
        )}
        {!trip && (
          <>
            <label className="fl">
              <span>{t(trips.length ? "plus.sumOr" : "plus.sumWhat")}</span>
              <input value={what} onChange={(e) => setWhat(e.target.value)} maxLength={120} placeholder={t("plus.sumWhatPh")} autoComplete="off" enterKeyHint="done" />
            </label>
            <div>
              <span className="k">{t("nl.when")}</span>
              <div className="days">
                {([[today, t("date.today")], [yesterday, t("date.yesterday")]] as const).map(([d, l]) => (
                  <button type="button" key={d} className={`chip plain${date === d ? " on" : ""}`} aria-pressed={date === d} onClick={() => setDate(d)}>
                    {l.charAt(0).toUpperCase() + l.slice(1)}
                  </button>
                ))}
                <label className={`chip plain datec${other ? " on" : ""}`}>
                  <I n="calendar-blank" />
                  {other && date ? formatDateTime(new Date(`${date}T00:00`), { weekday: "short", day: "numeric", month: "numeric" }) : t("nl.date")}
                  <input type="date" max={today} aria-label={t("nl.pickDate")} value={date} onChange={(e) => setDate(e.target.value || today)} />
                </label>
              </div>
            </div>
            <div>
              <span className="k">{t("edit.category")}</span>
              <div className="chips" role="radiogroup" aria-label={t("edit.category")}>
                {SUM_CATS.map((c) => (
                  <button type="button" key={c.id} role="radio" aria-checked={cat === c.id} className={`chip plain${cat === c.id ? " on" : ""}`} onClick={() => setCat(c.id)}>
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>
      <div className="sh-foot">
        <button type="submit" className="btn pri full" disabled={!ready || busy}>
          {sum === null ? t("plus.sumNeed") : !ready ? t(trips.length ? "plus.sumNeedWhat" : "plus.sumNeedWhat1") : t(trip ? "plus.sumSaveTrip" : "plus.sumSave", { sum: formatEuro(sum) })}
        </button>
      </div>
      <PickSheet
        open={picking}
        onClose={() => setPicking(false)}
        title={t("plus.tripQ")}
        note={t("plus.tripNote")}
        rows={trips}
        current={tripId}
        onPick={(id) => {
          setTripId(id);
          setPicking(false);
        }}
      />
    </form>
  );
}

/** Kategórie: „Ostatné“ prvé (predvolené), potom v bežnom poradí; záloha za fľaše nie je výdavok. */
const SUM_CATS = [...CATEGORIES.filter((c) => c.id === "other"), ...CATEGORIES.filter((c) => c.id !== "other" && c.id !== "deposit")];
