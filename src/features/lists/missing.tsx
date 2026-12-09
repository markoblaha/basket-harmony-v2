/**
 * Nákupy bez bločku („Treba vybaviť“): spoločný zoznam pre Domov (panel) a Výdavky (karta).
 * Pri každom nákupe sú dve jasné akcie – Odfotiť bloček a Nemám (nákup ostane v histórii bez bločku, dá sa vrátiť
 * cez Späť v hláške). Ťuk na zvyšok riadku otvorí detail nákupu. Pravidlo stavu je v DB (set_receipt_later).
 */
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { useToast } from "@/components/toast";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, t, tn } from "@/i18n";
import { I } from "@/mockup/ui";
import { shortDish } from "@/lib/dishName";
import { Btn, StoreTile, storeKeyOf } from "@/mockup/kit";
import { Sheet } from "@/mockup/Sheet";
import { useListStats, useLists, useSetReceiptLater, type ShoppingList } from "./api";

export const MISSING_MS = 30 * 86_400_000;
/** Odznak na lište počíta len nové chýbajúce bločky (nákupy za posledných 7 dní) – starší dlh nesvieti stále (UX-008). */
export const MISSING_NEW_MS = 7 * 86_400_000;

/**
 * Jedna definícia „chýba bloček“ pre Domov, Výdavky, Históriu aj odznak: ukončený nákup, pri ktorom sa čaká na bloček,
 * nie starší ako `within` (predvolene 30 dní). Starší nákup bez bločku sa už nepripomína (v Histórii „bez bločku“).
 */
export const isMissing = (l: Pick<ShoppingList, "completed_at" | "receipt_state">, now: number, within = MISSING_MS) =>
  !!l.completed_at && l.receipt_state === "LATER" && now - new Date(l.completed_at).getTime() <= within;

/** Ukončené nákupy za posledných 30 dní, pri ktorých sa čaká na bloček (najnovší prvý). */
export function useMissingTrips(householdId: string) {
  const lists = useLists(householdId).data;
  return useMemo(() => {
    const now = Date.now();
    return (lists ?? [])
      .filter((l) => isMissing(l, now))
      .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  }, [lists]);
}

/** „Nemám bloček“ pre jeden alebo viac nákupov – s hláškou Späť, ktorá ich vráti medzi chýbajúce. */
export function useDropReceipts(householdId: string) {
  const later = useSetReceiptLater(householdId);
  const toast = useToast();
  const fail = (e: unknown) => toast.show(errorMessage(e), "error");
  const set = (ids: string[], v: boolean) => Promise.all(ids.map((listId) => later.mutateAsync({ listId, later: v })));
  return {
    busy: later.isPending,
    drop: async (ids: string[]) => {
      try {
        await set(ids, false);
        toast.show(ids.length === 1 ? t("mn.noReceipt") : tn("home.noneAllDone", ids.length), "info", { undo: () => void set(ids, true).catch(fail) });
      } catch (e) {
        fail(e);
      }
    },
  };
}

/** Dátum a počet položiek bez zalomenia v strede („ut 1. 12. · 3 položky“). */
const tripSub = (l: ShoppingList, n: number) =>
  `${formatDateTime(l.completed_at!, { weekday: "short", day: "numeric", month: "numeric" })}${n ? ` · ${tn("li.items", n)}` : ""}`
    .split(" · ")
    .map((x) => x.replace(/ /g, " "))
    .join(" · ");

/** Riadok nákupu bez bločku: ťuk = detail nákupu, vpravo Nemám a Odfotiť. */
export function MissingRow({ list, bought, onNav, onDrop }: { list: ShoppingList; bought: number; onNav?: () => void; onDrop: () => void }) {
  const navigate = useNavigate();
  const k = storeKeyOf(list.name);
  // Detail nákupu aj fotenie vedia, že sa vracia sem (krok späť, nie História nákupov).
  const go = (to: string) => {
    onNav?.();
    navigate(to, { state: { back: "missing" } });
  };
  return (
    <div className="mtrip has-hit">
      <button type="button" className="hit" aria-label={t("mn.openTrip", { name: list.name })} onClick={() => go(`/history/${list.id}`)} />
      {k ? (
        <StoreTile k={k} s={40} />
      ) : (
        <span className="th ic">
          <I n="basket" />
        </span>
      )}
      <div className="mtrip-t">
        <b>{shortDish(list.name)}</b>
        <span className="sub">{tripSub(list, bought)}</span>
      </div>
      <button type="button" className="mtrip-no" aria-label={t("mn.noReceiptAria", { name: list.name })} onClick={onDrop}>
        {t("home.noReceiptBtn")}
      </button>
      <button type="button" className="mtrip-cam" aria-label={t("mn.photoAria", { name: list.name })} onClick={() => go(`/scan?nakup=${list.id}`)}>
        <I n="camera" w="fill" />
      </button>
    </div>
  );
}

/** Panel z Domova: všetky nákupy bez bločku na jednom mieste, s hromadným „Nemám žiadny“. */
export function MissingSheet({ householdId, open, onClose }: { householdId: string; open: boolean; onClose: () => void }) {
  const trips = useMissingTrips(householdId);
  const stats = useListStats(householdId).data;
  const { drop, busy } = useDropReceipts(householdId);
  const [confirm, setConfirm] = useState(false);
  const close = () => {
    setConfirm(false);
    onClose();
  };
  const dropOne = (id: string) => {
    if (trips.length === 1) close();
    void drop([id]);
  };
  return (
    <Sheet open={open && trips.length > 0} onClose={close} label={t("home.missingSheet")} cls="msheet">
      <div className="sh-head">
        <div className="grow">
          <h2>{trips.length === 1 ? t("mn.missingOne") : t("mn.missingN", { n: trips.length })}</h2>
          <p className="meta sm">{t("home.missingSheetSub")}</p>
        </div>
      </div>
      <div className="sh-body">
        <div className="lst mlst">
          {trips.map((l) => (
            <MissingRow key={l.id} list={l} bought={stats?.get(l.id)?.bought ?? 0} onNav={() => setConfirm(false)} onDrop={() => dropOne(l.id)} />
          ))}
        </div>
      </div>
      {trips.length > 1 && (
        <div className="sh-foot">
          {confirm ? (
            <div className="mconf" role="alert">
              <p>{tn("home.noneAllQ", trips.length)}</p>
              <div className="mconf-b">
                <Btn cls="soft" onClick={() => setConfirm(false)}>
                  {t("common.cancel")}
                </Btn>
                <Btn
                  cls="pri dng"
                  disabled={busy}
                  onClick={() => {
                    const ids = trips.map((l) => l.id);
                    close();
                    void drop(ids);
                  }}
                >
                  {t("home.noneAllYes")}
                </Btn>
              </div>
            </div>
          ) : (
            <button type="button" className="lnk mnone" onClick={() => setConfirm(true)}>
              {t("home.noneAll")}
            </button>
          )}
        </div>
      )}
    </Sheet>
  );
}
