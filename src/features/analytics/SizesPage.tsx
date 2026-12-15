/**
 * Spresniť výrobky – veľkosť balenia výrobkov (cena za kg / l aj odhad receptov):
 *  - koľko nákupov má známe balenie (pokrytie za 3 mesiace),
 *  - odpovede z obchodu (nastavenie „Spresňovať balenia v obchode“, pack_review): Skontrolovať (výrobok má inú
 *    veľkosť), Nenašli sme na bločku (vyber riadok bločku), Z nákupu (zapísané / čaká na bloček),
 *  - Chýba veľkosť: výrobky z bločkov bez veľkosti, suroviny z receptov prvé (analytics_missing_sizes).
 * Jedno ťuknutie uloží veľkosť pre všetky staré aj budúce nákupy (set_product_size). Návrhy veľkostí sú z iných
 * výrobkov toho istého druhu, inak bežné balenia. Pečivo či praclíky sa predávajú na kusy → „Na kusy“ uloží 1 ks
 * (alebo N ks pri balení po kusoch); výrobok sa potom sleduje za kus.
 */
import { useState } from "react";
import { ErrorState, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { errorMessage } from "@/lib/errors";
import { formatCalendarDate, formatNumber, t, tn } from "@/i18n";
import { useTheme } from "@/theme/ThemeProvider";
import { BackBtn, E, I, IB, useScrolled } from "@/mockup/ui";
import { emojiFor, eur } from "@/mockup/kit";
import { parseAmount, readErrorMessage } from "@/features/receipts/format";
import { packLabel } from "@/features/lists/packAsk";
import { useMissingSizes, usePackReview, useResolvePack, useSetProductSize, type MissingSize, type PackReviewAnswer } from "./api";

const fmt = (v: number, basis: "kg" | "l") => (v >= 1000 ? `${formatNumber(v / 1000, { maximumFractionDigits: 2 })} ${basis}` : `${formatNumber(v)} ${basis === "kg" ? "g" : "ml"}`);
const DEFAULTS = { kg: [100, 250, 500, 1000], l: [330, 500, 1000, 1500] } as const;
const day = (iso: string) => formatCalendarDate(iso.slice(0, 10), { day: "numeric", month: "numeric" });
const prodName = (a: PackReviewAnswer) => (a.product ? [a.product.brand, a.product.name].filter(Boolean).join(" ") : a.name);

export function SizesPage() {
  const { household } = useHousehold();
  const g = useTheme().style === "glass";
  const gl = g ? " glass2" : "";
  const scrolled = useScrolled();
  const q = useMissingSizes(household.id);
  const pr = usePackReview(household.id);
  const items = q.data ?? [];
  const answers = pr.data?.answers ?? [];
  const conflicts = answers.filter((a) => a.state === "conflict");
  const unmatched = answers.filter((a) => a.state === "unmatched");
  const trip = answers.filter((a) => a.state === "applied" || a.state === "pending");
  const cov = pr.data?.coverage;
  const pct = cov && cov.total > 0 ? Math.round((cov.known / cov.total) * 100) : null;
  return (
    <>
      <div className="bhm bhm-top">
        <div className={`sc${scrolled ? " scrolled" : ""}`}>
          <header className="nb">
            <BackBtn fallback={t("mn.title")} />
            <span className={`nbt${scrolled ? " sh" : ""}`}>{t("mn.sizesTitle")}</span>
            <span className="ibs" />
          </header>
        </div>
      </div>
      <div className="bhm bhm-list">
        <div className="body">
          <div className="lhead">
            <span className="tile lg">
              <E k="tag" s={40} />
            </span>
            <div className="grow">
              <h1 className="lt">{t("mn.sizesTitle")}</h1>
              <div className="meta">{t("mn.sizesSub")}</div>
            </div>
          </div>
          {pct != null && cov && cov.total >= 5 && (
            <div className={`card an-cov${gl}`}>
              <b>{t("mn.packCov", { pct: formatNumber(pct) })}</b>
              <div className="cbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t("mn.packCov", { pct: formatNumber(pct) })}>
                <i style={{ width: `${pct}%` }} />
              </div>
              <small>{t("mn.packCovD")}</small>
            </div>
          )}
          {pr.isError && <ErrorState error={readErrorMessage(pr.error)} onRetry={() => pr.refetch()} />}
          {conflicts.length > 0 && (
            <>
              <div className="h2 an-sec">{t("mn.packReview")}</div>
              <p className="meta an-sd">{t("mn.packReviewD")}</p>
              {conflicts.map((a) => (
                <ConflictCard key={a.id} a={a} gl={gl} />
              ))}
            </>
          )}
          {unmatched.length > 0 && (
            <>
              <div className="h2 an-sec">{t("mn.packUnmatched")}</div>
              {unmatched.map((a) => (
                <UnmatchedCard key={a.id} a={a} gl={gl} />
              ))}
            </>
          )}
          {trip.length > 0 && (
            <>
              <div className="h2 an-sec">{t("mn.packFromTrip")}</div>
              <div className={`lst${gl}`}>
                {trip.map((a) => (
                  <TripRow key={a.id} a={a} />
                ))}
              </div>
            </>
          )}
          {(conflicts.length > 0 || unmatched.length > 0 || trip.length > 0) && <div className="h2 an-sec">{t("mn.packMissing")}</div>}
          {q.isPending ? (
            <Skeleton rows={6} />
          ) : q.isError ? (
            <ErrorState error={readErrorMessage(q.error)} onRetry={() => q.refetch()} />
          ) : items.length === 0 ? (
            <div className={`card insight${gl}`}>
              <span className="tile">
                <E k="sparkle" />
              </span>
              <div className="grow">
                <div className="ib-t">{t("mn.sizesDone")}</div>
                <div className="meta">{t("mn.sizesDoneD")}</div>
              </div>
            </div>
          ) : (
            items.map((x) => <SizeCard key={x.product_id} x={x} g={g} />)
          )}
        </div>
      </div>
    </>
  );
}

function useDecide() {
  const toast = useToast();
  const resolve = useResolvePack();
  const run = (id: string, action: "apply" | "dismiss", lineId?: string) =>
    resolve.mutate(
      { id, action, lineId },
      {
        onSuccess: () => toast.show(action === "apply" ? t("mn.packDecided") : t("mn.packDismissed"), "success"),
        onError: (e) => toast.show(errorMessage(e), "error"),
      },
    );
  return { run, busy: resolve.isPending };
}

/** V obchode zadaná iná veľkosť, než má výrobok: platí z obchodu, alebo nechať. */
function ConflictCard({ a, gl }: { a: PackReviewAnswer; gl: string }) {
  const { run, busy } = useDecide();
  const curV = a.product?.size_value ?? a.prev_value;
  const curU = a.product?.size_unit ?? a.prev_unit;
  const cur = curV != null && curU ? packLabel(curV, curU) : "–";
  const mine = packLabel(a.value, a.unit);
  return (
    <div className={`card an-fix${gl}`}>
      <div className="an-fh">
        <span className="th">
          <E k={emojiFor(a.product?.kind || a.name, a.product?.category_id)} />
        </span>
        <div className="grow">
          <b>{prodName(a)}</b>
          <small>{t("mn.packConflict", { a: mine, b: cur })}</small>
          <small>
            {a.raw ? `${a.raw} · ` : ""}
            {a.list_name} · {day(a.at)}
          </small>
        </div>
      </div>
      <div className="chips wrap">
        <button type="button" className="chip plain" disabled={busy} onClick={() => run(a.id, "apply")}>
          {t("mn.packUse", { size: mine })}
        </button>
        <button type="button" className="chip plain" disabled={busy} onClick={() => run(a.id, "dismiss")}>
          {t("mn.packKeep", { size: cur })}
        </button>
      </div>
    </div>
  );
}

/** Riadok bločku sa nedal nájsť jednoznačne (napr. dve salámy) – človek vyberie, ktorý to bol. */
function UnmatchedCard({ a, gl }: { a: PackReviewAnswer; gl: string }) {
  const { run, busy } = useDecide();
  const [all, setAll] = useState(false);
  const lines = a.lines ?? [];
  const shown = all ? lines : lines.slice(0, 6);
  return (
    <div className={`card an-fix${gl}`}>
      <div className="an-fh">
        <span className="th">
          <E k={emojiFor(a.name)} />
        </span>
        <div className="grow">
          <b>
            {a.name} · {packLabel(a.value, a.unit)}
          </b>
          <small>
            {a.list_name} · {day(a.at)}
          </small>
        </div>
      </div>
      <div className="meta sm">{lines.length ? t("mn.packUnmatchedD") : t("mn.packNoLines")}</div>
      {lines.length > 0 && (
        <div className="an-lines">
          {shown.map((l) => (
            <button type="button" key={l.id} className="an-line" disabled={busy} onClick={() => run(a.id, "apply", l.id)}>
              <span className="ell">{l.raw}</span>
              <span>{eur(l.price)}</span>
            </button>
          ))}
          {!all && lines.length > shown.length && (
            <button type="button" className="chip plain" onClick={() => setAll(true)}>
              {tn("mn.packMoreLines", lines.length - shown.length)}
            </button>
          )}
        </div>
      )}
      <div className="chips wrap">
        <button type="button" className="chip plain" disabled={busy} onClick={() => run(a.id, "dismiss")}>
          {t("mn.packCancel")}
        </button>
      </div>
    </div>
  );
}

/** Odpoveď z nákupu: zapísaná k výrobku, alebo čaká na bloček (dá sa zrušiť). */
function TripRow({ a }: { a: PackReviewAnswer }) {
  const { run } = useDecide();
  return (
    <div className="row">
      <span className="th">
        <E k={emojiFor(a.product?.kind || a.name, a.product?.category_id)} />
      </span>
      <div className="tx">
        <b>{prodName(a)}</b>
        <span className="sub">
          {packLabel(a.value, a.unit)} · {a.state === "applied" ? t("mn.packApplied") : t("mn.packPending")} · {day(a.at)}
        </span>
      </div>
      {a.state === "pending" && <IB n="x" label={t("mn.packCancel")} cls="flat sm" onClick={() => run(a.id, "dismiss")} />}
    </div>
  );
}

function SizeCard({ x, g }: { x: MissingSize; g: boolean }) {
  const toast = useToast();
  const save = useSetProductSize();
  const [custom, setCustom] = useState(false);
  const [val, setVal] = useState("");
  // jednotka vlastnej veľkosti: g / ml podľa druhu, alebo kusy (balenie po N kusoch)
  const [customKs, setCustomKs] = useState(false);
  const opts = [...new Set([...(x.sizes ?? []).map(Number), ...DEFAULTS[x.basis]])].sort((a, b) => a - b).slice(0, 5);
  const unit = x.basis === "kg" ? "g" : "ml";
  const store = (v: number, u: "g" | "ml" | "ks" = unit) =>
    save.mutate(
      { productId: x.product_id, value: v, unit: u },
      {
        onSuccess: () =>
          toast.show(
            u === "ks"
              ? t("mn.sizeSavedKs", { size: `${formatNumber(v, { maximumFractionDigits: 0 })} ks`, n: tn("mn.trips", x.buys) })
              : t("mn.sizeSaved", { size: fmt(v, x.basis), n: tn("mn.trips", x.buys) }),
            "success",
          ),
        onError: (e) => toast.show(errorMessage(e), "error"),
      },
    );
  return (
    <div className={`card an-fix${g ? " glass2" : ""}`}>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <span className="th">
          <E k={emojiFor(x.kind || x.name, x.category_id)} />
        </span>
        <div className="grow">
          <b>{[x.brand, x.name].filter(Boolean).join(" ")}</b>
          <small>
            {x.recipe ? <span className="mk an-rc">{t("mn.packRecipe")}</span> : null}
            {x.stores.join(", ")} · {eur(x.price)} · {tn("mn.trips", x.buys)}
          </small>
        </div>
      </div>
      <div className="meta sm">{t("mn.sizeAsk")}</div>
      <div className="chips wrap">
        {opts.map((v) => (
          <button type="button" key={v} className="chip plain" disabled={save.isPending} onClick={() => store(v)}>
            {fmt(v, x.basis)}
          </button>
        ))}
        <button type="button" className="chip plain" disabled={save.isPending} onClick={() => store(1, "ks")}>
          {t("mn.sizePiece")}
        </button>
        <button type="button" className="chip plain" onClick={() => setCustom(!custom)}>
          {t("mn.sizeOther")}
        </button>
      </div>
      {custom && (
        <div className="chips" role="radiogroup" aria-label={t("mn.sizeUnitAria")}>
          {([false, true] as const).map((ks) => (
            <button type="button" key={String(ks)} role="radio" aria-checked={customKs === ks} className={`chip plain${customKs === ks ? " on" : ""}`} onClick={() => setCustomKs(ks)}>
              {ks ? "ks" : unit}
            </button>
          ))}
        </div>
      )}
      {custom && (
        <form
          className="search"
          onSubmit={(e) => {
            e.preventDefault();
            const n = parseAmount(val);
            if (!n || n <= 0 || (customKs && !Number.isInteger(n))) return toast.show(t("pp.packInvalid"), "error");
            store(n, customKs ? "ks" : unit);
          }}
        >
          <input id={`size-${x.product_id}`} inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} placeholder={customKs ? t("mn.sizePhKs") : t("mn.sizePh", { unit })} aria-label={t("mn.sizeAsk")} autoFocus />
          <button type="submit" className="m" aria-label={t("lm.save")}>
            <I n="check" w="bold" />
          </button>
        </form>
      )}
    </div>
  );
}
