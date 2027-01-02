/**
 * Nový zoznam – prenesený z mockupu 1:1 (prototyp/src/lists.jsx NewListSheet): názov, obchod (6 najčastejších,
 * obchod sa rozpozná aj z napísaného názvu), kedy (Dnes / Zajtra / Pozajtra / dátum), kto ho uvidí.
 * Tlačidlo Vytvoriť je vždy viditeľné pod obsahom – netreba rolovať.
 *
 * Jediné okno na nový zoznam v appke: z Domova, z Nákupov, z tlačidla Pridať aj z diktovania. Diktovanie ho otvorí
 * s tým, čo už zaznelo (`initial`), a hodnoty si prevezme cez `onDone` (zoznam založí až s položkami).
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useToast } from "@/components/toast";
import { useReceipts } from "@/features/receipts/api";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, t } from "@/i18n";
import { I } from "@/mockup/ui";
import { Sheet } from "@/mockup/Sheet";
import { Btn, STORES, listStoreKey, storeKeyOf } from "@/mockup/kit";
import { useCreateList, type ShoppingList } from "./api";
import { addDays, isoDay } from "./dates";

/** Obchody na výber, keď domácnosť ešte nemá históriu. */
const DEFAULT = ["lidl", "kaufland", "tesco", "billa", "dm", "drmax"];

export type NewListValues = { name: string; storeKey: string | null; date: string; isPrivate: boolean };

export function NewListSheet({
  open,
  onClose,
  householdId,
  householdName,
  lists,
  onCreated,
  initial,
  onDone,
  doneLabel,
  onExisting,
}: {
  open: boolean;
  onClose: () => void;
  householdId: string;
  householdName: string;
  lists: ShoppingList[];
  onCreated?: (id: string) => void;
  /** Čo už je známe (z reči); prázdny deň = Zajtra. Údaj, ktorý zaznie až po otvorení okna, sa doplní. */
  initial?: { name: string; storeKey: string | null; date: string | null; isPrivate: boolean };
  /** Namiesto založenia zoznamu odovzdá hodnoty (názov môže byť prázdny). */
  onDone?: (v: NewListValues) => void;
  /** Text tlačidla pri `onDone`; dostane názov zoznamu ("" = bez názvu a obchodu). */
  doneLabel?: (title: string) => string;
  /** Odkaz „Do existujúceho“ v hlavičke. */
  onExisting?: () => void;
}) {
  const toast = useToast();
  const create = useCreateList(householdId);
  const receipts = useReceipts(householdId);
  const near = (d: string | null | undefined) => (d ? [0, 1, 2].findIndex((n) => isoDay(addDays(new Date(), n)) === d) : 1);
  const nameOf = (v?: { name: string; storeKey: string | null }) => v?.name || (v?.storeKey ? STORES[v.storeKey]!.n : "");
  const [name, setName] = useState(() => nameOf(initial));
  const [store, setStore] = useState<string | null>(initial?.storeKey ?? null);
  const auto = useRef(false); // obchod vybraný podľa napísaného názvu, nie ťuknutím
  const [day, setDay] = useState(() => Math.max(0, near(initial?.date)));
  // vlastný dátum (RRRR-MM-DD), prednosť pred Dnes/Zajtra
  const [date, setDate] = useState(() => (initial?.date && near(initial.date) < 0 ? initial.date : ""));
  const [mine, setMine] = useState(initial?.isPrivate ?? false); // predvolene spoločný zoznam domácnosti

  // Veta, ktorú appka dopočúvala až po otvorení okna: doplní len to, čo sa v nej zmenilo.
  const seen = useRef(initial);
  useEffect(() => {
    const before = seen.current;
    seen.current = initial;
    if (!initial || !before) return;
    if (initial.storeKey !== before.storeKey || initial.name !== before.name) {
      setStore(initial.storeKey);
      setName(nameOf(initial));
    }
    if (initial.date !== before.date) {
      const n = near(initial.date);
      setDay(Math.max(0, n));
      setDate(n < 0 && initial.date ? initial.date : "");
    }
  }, [initial?.storeKey, initial?.name, initial?.date]); // eslint-disable-line react-hooks/exhaustive-deps

  // Najčastejšie obchody podľa bločkov a zoznamov domácnosti.
  const all = useMemo(() => {
    const cnt = new Map<string, number>();
    for (const r of receipts.data ?? []) {
      const k = storeKeyOf(r.store_name);
      if (k) cnt.set(k, (cnt.get(k) ?? 0) + 1);
    }
    for (const l of lists) {
      const k = listStoreKey(l);
      if (k && !cnt.has(k)) cnt.set(k, 0);
    }
    const keys = [...cnt.keys()].sort((a, b) => cnt.get(b)! - cnt.get(a)!);
    for (const k of DEFAULT) if (!keys.includes(k)) keys.push(k);
    return keys.map((k) => ({ k, cnt: cnt.get(k) ?? 0 }));
  }, [receipts.data, lists]);
  // 6 najčastejších obchodov; obchod rozpoznaný z názvu sa ukáže, aj keď medzi nimi nie je
  const freq = store && all.findIndex((x) => x.k === store) >= 6 ? [...all.slice(0, 5), all.find((x) => x.k === store)!] : all.slice(0, 6);

  const typed = (v: string) => {
    setName(v);
    if (store && !auto.current) return;
    const k = storeKeyOf(v.trim());
    auto.current = !!k;
    setStore(k);
  };
  const pick = (k: string) => {
    auto.current = false;
    if (store === k) {
      setStore(null);
      if (name.trim() === STORES[k]!.n) setName("");
      return;
    }
    setStore(k);
    if (!name.trim() || storeKeyOf(name.trim())) setName(STORES[k]!.n);
  };
  const title = name.trim() || (store ? STORES[store]!.n : "");

  async function submit() {
    const planned = date || isoDay(addDays(new Date(), day));
    // Názov rovnaký ako obchod nie je vlastný názov (v hlavičke diktovania by bol dvakrát).
    if (onDone) return onDone({ name: store && name.trim() === STORES[store]!.n ? "" : name.trim(), storeKey: store, date: planned, isPrivate: mine });
    if (!title) {
      document.getElementById("nl-name")?.focus();
      return;
    }
    try {
      const id = await create.mutateAsync({ name: title, isPrivate: mine, plannedFor: planned, note: null, storeKey: store });
      onClose();
      // Bez hlášky: nový zoznam sa hneď otvorí, človek ho vidí – hláška by len 4 s zakrývala „Často kupuješ“ (UX-006).
      onCreated?.(id);
    } catch (err) {
      toast.show(errorMessage(err), "error");
    }
  }

  const days: [number, string][] = [
    [0, t("date.today")],
    [1, t("date.tomorrow")],
    [2, t("nl.dayAfter")],
  ];
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return (
    <Sheet open={open} onClose={onClose} label={t("ls.newList")} cls="nl">
      <div className="sh-head">
        <h2>{t("ls.newList")}</h2>
        {onExisting && (
          <button type="button" className="sh-alt" onClick={onExisting}>
            {t("nl.existing")}
          </button>
        )}
      </div>
      <div className="sh-body">
        <label className="fl">
          <span>{t("nl.name")}</span>
          <input
            id="nl-name"
            value={name}
            onChange={(e) => typed(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void submit()}
            placeholder={t("nl.namePh")}
            enterKeyHint="done"
            autoComplete="off"
          />
        </label>
        <div>
          <span className="k">
            {t("nl.store")} <small>· {t("nl.storeHint")}</small>
          </span>
          <div className="stgrid">
            {freq.map(({ k }) => (
              <button type="button" key={k} aria-pressed={store === k} className={`stb${store === k ? " on" : ""}`} style={{ "--sc": STORES[k]!.c1 } as CSSProperties} onClick={() => pick(k)}>
                <b>{STORES[k]!.n}</b>
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="k">{t("nl.when")}</span>
          <div className="days">
            {days.map(([d, l]) => (
              <button
                type="button"
                key={d}
                className={`chip plain${!date && day === d ? " on" : ""}`}
                onClick={() => {
                  setDay(d);
                  setDate("");
                }}
              >
                {cap(l)}
              </button>
            ))}
            <label className={`chip plain datec${date ? " on" : ""}`}>
              <I n="calendar-blank" />
              {date ? formatDateTime(new Date(`${date}T00:00`), { weekday: "short", day: "numeric", month: "numeric" }) : t("nl.date")}
              <input
                type="date"
                aria-label={t("nl.pickDate")}
                min={isoDay(new Date())}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker();
                  } catch {
                    /* starší prehliadač – otvorí sa sám */
                  }
                }}
              />
            </label>
          </div>
        </div>
        <div>
          <span className="k">{t("nl.who")}</span>
          <div className="who">
            <button type="button" aria-pressed={!mine} className={`whob${!mine ? " on" : ""}`} onClick={() => setMine(false)}>
              <I n="users-three" />
              <span>
                <b>{householdName}</b>
                <small>{t("nl.shared")}</small>
              </span>
            </button>
            <button type="button" aria-pressed={mine} className={`whob${mine ? " on" : ""}`} onClick={() => setMine(true)}>
              <I n="lock-simple" />
              <span>
                <b>{t("nl.onlyMe")}</b>
                <small>{t("nl.private")}</small>
              </span>
            </button>
          </div>
        </div>
      </div>
      <div className="sh-foot">
        <Btn cls="pri full" disabled={(!onDone && !title) || create.isPending} onClick={() => void submit()}>
          {onDone && doneLabel ? doneLabel(title) : title ? t("nl.create", { name: title }) : t("nl.needName")}
        </Btn>
      </div>
    </Sheet>
  );
}
