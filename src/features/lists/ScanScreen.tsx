/**
 * Bloček z nákupu – prenesené z mockupu 1:1 (prototyp/src/receipt.jsx Scan): odfotiť / z galérie →
 * „Čítam bloček“ (číta server na pozadí) → výsledok: zaplatené vs. odhad, skutočné ceny pri položkách,
 * navyše v bločku, čo na bločku chýba. Doklad sa hneď priradí k nákupu (?nakup=<id>).
 * Dlhý alebo zle čitateľný bloček sa dá odfotiť po častiach (viac fotiek = jeden doklad). Po nahratí fotiek sa obrazovka
 * hneď zavrie – AI číta na pozadí a výsledok sa objaví sám (pokyn majiteľa 1. 12. 2026: nečakať na AI).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { useBack } from "@/components/navStack";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { MAX_PAGES, useReceipt, type ReceiptItem } from "@/features/receipts/api";
import { failureText, readErrorMessage } from "@/features/receipts/format";
import { errorMessage } from "@/lib/errors";
import { normalizeName } from "@/lib/categories";
import { formatDateTime, formatNumber, t } from "@/i18n";
import { useTheme } from "@/theme/ThemeProvider";
import { useStatusBarPhoto } from "@/theme/statusBar";
import { E, I, IB } from "@/mockup/ui";
import { Btn, eur, eur0, listStoreKey, relDay, storeKeyOf, storeName } from "@/mockup/kit";
import { useLists, useSetReceiptLater, useTripItems, useUploadTripReceipt, type Item } from "./api";
import { ReceiptCapture } from "./ReceiptCapture";
import { clearScanFiles, scanFiles } from "./scanFiles";
import { useListTitle } from "./useListTitle";
import { useTripRows } from "@/features/plus/SumSheet";
import { PickSheet } from "@/mockup/PickSheet";
import { useEstimator, type Estimator } from "./estimate";
import { isoDay } from "./dates";

const money = (v: number) => formatNumber(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (v: number) => `${v > 0 ? "+" : "−"}${eur(Math.abs(v))}`;
const shortDate = (d: string | null) => (d ? formatDateTime(new Date(`${d}T00:00`), { day: "numeric", month: "numeric" }) : "");

/** Papierik bločku (ukážka pred odfotením alebo prečítaný bloček). */
function Paper({ store, date, lines, total, small }: { store: string; date: string; lines: { raw: string; t: number | null }[]; total: number | null; small?: boolean }) {
  const max = small ? 4 : 8;
  return (
    <div className={`paper${small ? " sm" : ""}`} aria-hidden="true">
      <div className="pc b">{store.toUpperCase()}</div>
      <div className="pc o">{date || "— — —"}</div>
      <div className="pd" />
      {lines.slice(0, max).map((l, i) => (
        <div className="pr" key={i}>
          <span>{l.raw}</span>
          <span>{l.t != null ? money(l.t) : "··,··"}</span>
        </div>
      ))}
      {lines.length > max && (
        <div className="pr o">
          <span>…</span>
          <span />
        </div>
      )}
      <div className="pd" />
      <div className="pr b">
        <span>{t("sc.total")}</span>
        <span>{total != null ? money(total) : "··,··"}</span>
      </div>
    </div>
  );
}

const words = (s: string) => normalizeName(s).split(/[^a-z0-9]+/).filter((w) => w.length >= 4);

/** Riadky bločku ↔ kúpené položky: najprv podľa produktu z katalógu, potom podľa slov názvu. */
function matchLines(lines: ReceiptItem[], bought: Item[], est: Estimator, names: Record<string, string>) {
  const used = new Set<string>();
  const map = new Map<string, Item>();
  for (const l of lines) {
    if (!l.product_id) continue;
    const it = bought.find((i) => !used.has(i.id) && est.resolve(i.name)?.members.some((p) => p.id === l.product_id));
    if (it) {
      used.add(it.id);
      map.set(l.id, it);
    }
  }
  for (const l of lines) {
    if (map.has(l.id)) continue;
    const text = normalizeName(`${names[l.product_id ?? ""] ?? ""} ${l.raw_name}`);
    const it = bought.find((i) => !used.has(i.id) && words(i.name).some((w) => text.includes(w.slice(0, Math.max(4, w.length - 2)))));
    if (it) {
      used.add(it.id);
      map.set(l.id, it);
    }
  }
  return map;
}

export function ScanScreen() {
  const { household } = useHousehold();
  const g = useTheme().style === "glass";
  // Fotoaparát je vždy tmavý – lišta iPhonu je nad ním čierna.
  useStatusBarPhoto(true);
  const navigate = useNavigate();
  const toast = useToast();
  const [params] = useSearchParams();
  const location = useLocation();
  const back = useBack(t("mn.receipts"), "/receipts");
  const urlList = params.get("nakup");
  // Ku ktorému nákupu bloček patrí: z adresy (otvorené z nákupu), inak ho appka po prečítaní nájde sama. Dá sa zmeniť.
  const [listId, setListId] = useState(urlList);
  const [picking, setPicking] = useState(false);
  const trips = useTripRows(household.id);
  const titleOf = useListTitle(household.id);
  const [files] = useState(scanFiles);
  useEffect(clearScanFiles, []);
  // Otvorené hneď po ukončení nákupu (Odfotiť bloček): zavretie bez fotky = bloček príde neskôr (Treba vybaviť).
  const afterShop = params.get("po") === "1";
  const lists = useLists(household.id).data;
  const list = lists?.find((l) => l.id === listId) ?? null;
  const trip = useTripItems(listId ?? undefined);
  const estimator = useEstimator(household.id);
  const upload = useUploadTripReceipt(household.id);
  const later = useSetReceiptLater(household.id);
  // Bloček, ktorý už v appke je (rovnaké fotky) – ukáže sa jeho výsledok namiesto nového čítania.
  const [dupId, setDupId] = useState<string | null>(null);
  const registered = useRef<string | null>(null);
  const rec = useReceipt(dupId ?? undefined);
  const [err, setErr] = useState("");

  const bought = (trip.data ?? []).filter((i) => i.status === "PURCHASED");
  const storeKey = listStoreKey(list);

  const leave = () => {
    // zo zoznamu chýbajúcich bločkov: detail nákupu si pamätá, že späť vedie do zoznamu
    if (urlList) navigate(`/history/${listId ?? urlList}`, { replace: true, state: location.state });
    // Späť len v rámci appky; otvorené priamo (upozornenie, odkaz) → Bločky, kde vidno, ako sa bloček číta.
    else back.go();
  };
  const close = () => {
    // Hneď po nákupe bez fotky: bloček neskôr a Domov s rozsvietenou kartou „Treba vybaviť – Chýba bloček“ (ako „Bloček neskôr“).
    const shop = lists?.find((l) => l.id === urlList);
    if (afterShop && urlList && shop?.receipt_state === "NONE") {
      later.mutate({ listId: urlList, later: true }, { onError: (e) => toast.show(errorMessage(e), "error") });
      navigate("/", { replace: true, state: { fresh: { missing: urlList } } });
      return;
    }
    leave();
  };
  /** Nahrá fotky ako jeden doklad. Po nahratí (pár sekúnd) obrazovka zavrie – AI číta na serveri na pozadí. */
  const submit = (files: File[]) => {
    if (!files.length || upload.isPending) return;
    setErr("");
    registered.current = null;
    upload.mutate(
      { listId, files: files.slice(0, MAX_PAGES), onRegistered: (id) => (registered.current = id) },
      {
        onSuccess: (o) => {
          if (o === "DUPLICATE" && registered.current) {
            toast.show(t("sc.duplicate"));
            setDupId(registered.current);
            return;
          }
          toast.show(t("sc.background"));
          leave();
        },
        onError: (er) => setErr(readErrorMessage(er)),
      },
    );
  };

  const dupStatus = dupId ? rec.data?.receipt.status : undefined;
  useEffect(() => {
    if (dupStatus !== "FAILED") return;
    setErr(failureText(rec.data?.receipt.error_text ?? null));
    setDupId(null);
  }, [dupStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  if (dupId && rec.data && dupStatus && dupStatus !== "PROCESSING" && dupStatus !== "FAILED")
    return <Result g={g} data={rec.data} bought={bought} estimator={estimator} listStore={storeKey} listName={list?.name ?? null} onClose={leave} />;

  // Nákup z adresy nemusí byť medzi chýbajúcimi (napr. druhý bloček k tomu istému nákupu) – vo výbere má ostať.
  const from = lists?.find((l) => l.id === urlList);
  const rows = from && !trips.some((x) => x.id === from.id) ? [{ id: from.id, name: titleOf(from), day: from.completed_at ? isoDay(new Date(from.completed_at)) : null, sub: from.completed_at ? relDay(from.completed_at) : "" }, ...trips] : trips;
  const tripLabel = list ? `${titleOf(list)}${list.completed_at ? `, ${relDay(list.completed_at)}` : ""}` : rows.length ? t("sc.tripAuto") : null;
  return (
    <>
      <ReceiptCapture title={t("sc.nb")} trip={tripLabel} onTrip={() => setPicking(true)} files={files} busy={upload.isPending || (!!dupId && !rec.data)} error={err} onClose={close} onSubmit={submit} />
      <PickSheet
        open={picking}
        onClose={() => setPicking(false)}
        title={t("plus.tripQ")}
        note={t("plus.tripNote")}
        rows={rows}
        other={{ id: "auto", name: t("plus.tripAuto"), sub: t("plus.tripAutoSub"), icon: "sparkle" }}
        current={listId ?? "auto"}
        onPick={(id) => {
          setListId(id === "auto" ? null : id);
          setPicking(false);
        }}
      />
    </>
  );
}

function Result({
  g,
  data,
  bought,
  estimator,
  listStore,
  listName,
  onClose,
}: {
  g: boolean;
  data: NonNullable<ReturnType<typeof useReceipt>["data"]>;
  bought: Item[];
  estimator: Estimator;
  listStore: string | null;
  listName: string | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const { receipt: r, items: lines, products } = data;
  const map = useMemo(() => matchLines(lines, bought, estimator, products), [lines, bought, estimator, products]);
  const matched = lines.filter((l) => map.has(l.id));
  const extra = lines.filter((l) => !map.has(l.id));
  const missing = bought.filter((i) => ![...map.values()].includes(i));
  const est = matched.reduce((a, l) => a + (estimator.est(map.get(l.id)!, listStore)?.v ?? 0), 0);
  const paidL = matched.reduce((a, l) => a + Number(l.line_total), 0);
  const exSum = extra.reduce((a, l) => a + Number(l.line_total), 0);
  const total = r.total != null ? Number(r.total) : paidL + exSum;
  const ok = r.status === "OK" && (!extra.length || extra.every((x) => Number(x.line_total) < 3));
  const sk = storeKeyOf(r.store_name);
  const store = storeName(sk) ?? r.store_name ?? "";
  const d = paidL - est;

  const row = (l: ReceiptItem) => {
    const it = map.get(l.id);
    const e = it ? estimator.est(it, listStore) : null;
    const diff = e ? Number(l.line_total) - e.v : null;
    const kg = (l.unit ?? "").toLowerCase() === "kg";
    const q = Number(l.quantity);
    const up = l.unit_price != null ? Number(l.unit_price) : null;
    return (
      <div className="row" key={l.id}>
        <span className="th">
          <E k={estimator.emoji(it?.name ?? products[l.product_id ?? ""] ?? l.raw_name, l.category_id)} />
        </span>
        <div className="tx">
          <b>{it ? it.name : (products[l.product_id ?? ""] ?? l.raw_name)}</b>
          <span className="sub">
            {kg && up != null
              ? t("sc.perKg", { q: formatNumber(q, { maximumFractionDigits: 3 }), price: eur(up) })
              : q > 1 && up != null
                ? t("sc.times", { q: formatNumber(q), price: eur(up) })
                : l.raw_name}
          </span>
        </div>
        <div className="ra">
          <b className="lt2">{eur(Number(l.line_total))}</b>
          {diff != null && <span className={`diff${Math.abs(diff) < 0.05 || diff < 0 ? " good" : ""}`}>{Math.abs(diff) < 0.05 ? t("sc.exact") : signed(diff)}</span>}
        </div>
      </div>
    );
  };

  return (
    <div className="bhm bhm-full">
      <div className="scr scan res">
        {g && <div className="cam" />}
        <div className="sc">
          <header className="nb">
            <IB n="x" label={t("sc.close")} cls={g ? "wg" : ""} onClick={onClose} />
            <span className="nbt sh">{store}</span>
            <span className="ibs" />
          </header>
          <div className={`body${g ? " rsheet glass2" : ""}`}>
            <div className="reshead">
              {!g && <Paper store={store} date={`${shortDate(r.purchased_on)} ${r.purchased_time?.slice(0, 5) ?? ""}`} lines={lines.map((l) => ({ raw: l.raw_name, t: Number(l.line_total) }))} total={total} small />}
              <div className="grow">
                {g && (
                  <span className="okb">
                    <I n="check" w="bold" />
                  </span>
                )}
                <h1 className="lt">{ok ? t("sc.ok") : t("sc.check")}</h1>
                <div className="meta">{t("sc.matched", { m: matched.length, n: lines.length, date: shortDate(r.purchased_on) })}</div>
              </div>
            </div>
            <div className={`card match${g ? " mg" : ""}`}>
              <div>
                <div className="k">{t("sc.paid")}</div>
                <div className="price">{eur(total)}</div>
              </div>
              {est > 0 && (
                <div className="ra">
                  <div className="k">{t("sc.estWas")}</div>
                  <div className="price mut">~{est < 20 ? eur(est) : eur0(est)}</div>
                  <div className="meta sm">
                    {Math.abs(d) < 0.3 ? t("sc.almost") : d > 0 ? t("sc.dearer", { amount: eur(Math.abs(d)) }) : t("sc.cheaper", { amount: eur(Math.abs(d)) })}
                    {exSum ? t("sc.extraSum", { amount: eur(exSum) }) : ""}
                  </div>
                </div>
              )}
            </div>
            {matched.length > 0 && (
              <>
                <div className="group plain">
                  <span className="gl">{t("sc.realPrices")}</span>
                </div>
                <div className="lst">{matched.map(row)}</div>
              </>
            )}
            {extra.length > 0 && (
              <>
                <div className="group plain">
                  <span className="gl">{t("sc.extra")}</span>
                </div>
                <div className="lst">{extra.map(row)}</div>
              </>
            )}
            {missing.length > 0 && (
              <p className="vnote">
                <I n="info" />
                {t("sc.missing", { names: missing.map((i) => i.name).join(", ") })}
              </p>
            )}
            {!ok && (
              <Btn cls="soft full" onClick={() => navigate(`/receipts/${r.id}`)}>
                {t("sc.open")}
              </Btn>
            )}
          </div>
        </div>
        <div className="dock solo">
          <Btn
            cls={`pri full big${g ? " a" : ""}`}
            onClick={() => {
              onClose();
              toast.show(listName ? t("sc.saved", { name: listName }) : t("sc.savedNoList"), "success");
            }}
          >
            {t("sc.done")}
          </Btn>
        </div>
      </div>
    </div>
  );
}
