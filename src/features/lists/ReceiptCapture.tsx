/**
 * Fotenie bločku ako v moderných skeneroch dokladov: živý obraz fotoaparátu priamo v appke (bez odchodu do systémovej
 * kamery), veľká spúšť, svetlo (kde ho telefón dovolí), dlhý bloček po častiach so záchytným pásikom z predchádzajúcej
 * fotky a pred odoslaním kontrola fotiek (prefotiť / odstrániť / pridať časť). Keď appka fotoaparát nedostane
 * (zakázaný, počítač bez kamery), ponúkne fotoaparát telefónu a galériu – výsledok je rovnaký.
 * Nahratie a čítanie rieši ScanScreen (onSubmit); AI číta na pozadí.
 */
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { MAX_PAGES } from "@/features/receipts/api";
import { t, tn } from "@/i18n";
import { I } from "@/mockup/ui";

type Page = { file: File; url: string; pdf: boolean };
type CamState = "starting" | "live" | "blocked" | "none";

/** Živý obraz zadného fotoaparátu. Beží len kým je `active` a appka je na obrazovke (šetrí batériu, zhasne kontrolka). */
function useLiveCamera(active: boolean) {
  const video = useRef<HTMLVideoElement | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const [state, setState] = useState<CamState>("starting");
  const [torch, setTorch] = useState<boolean | null>(null); // null = telefón svetlo neovláda
  const [visible, setVisible] = useState(() => !document.hidden);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const f = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);

  useEffect(() => {
    if (!active || !visible) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setState("none");
      return;
    }
    let alive = true;
    setState((s) => (s === "live" ? s : "starting"));
    navigator.mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 }, height: { ideal: 2160 } } })
      .then(async (s) => {
        if (!alive) return s.getTracks().forEach((tr) => tr.stop());
        stream.current = s;
        const tr = s.getVideoTracks()[0];
        const caps = (tr?.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean; focusMode?: string[] };
        setTorch(caps.torch ? false : null);
        if (caps.focusMode?.includes("continuous")) tr!.applyConstraints({ advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet] }).catch(() => {});
        const v = video.current;
        if (v) {
          v.srcObject = s;
          await v.play().catch(() => {});
        }
        setState("live");
      })
      .catch((e: unknown) => {
        if (!alive) return;
        const name = (e as { name?: string } | null)?.name;
        setState(name === "NotAllowedError" || name === "SecurityError" ? "blocked" : "none");
      });
    return () => {
      alive = false;
      stream.current?.getTracks().forEach((tr) => tr.stop());
      stream.current = null;
      setTorch((x) => (x === null ? null : false));
    };
  }, [active, visible, attempt]);

  const setVideo = useCallback((v: HTMLVideoElement | null) => {
    video.current = v;
    if (v && stream.current && v.srcObject !== stream.current) {
      v.srcObject = stream.current;
      void v.play().catch(() => {});
    }
  }, []);

  const toggleTorch = () => {
    const tr = stream.current?.getVideoTracks()[0];
    if (!tr || torch === null) return;
    const next = !torch;
    tr.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] }).then(() => setTorch(next), () => setTorch(null));
  };

  /** Snímka v plnom rozlíšení fotoaparátu (nie len to, čo je vidieť na displeji). */
  const grab = async (): Promise<File | null> => {
    const v = video.current;
    if (!v || !v.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.92));
    return blob ? new File([blob], `blocek-${Date.now()}.jpg`, { type: "image/jpeg" }) : null;
  };

  return { setVideo, state, torch, toggleTorch, grab, retry: () => setAttempt((a) => a + 1) };
}

export function ReceiptCapture({
  title,
  trip,
  onTrip,
  files,
  busy,
  error,
  onClose,
  onSubmit,
}: {
  title: string;
  /** Ku ktorému nákupu bloček pôjde (názov, alebo že ho appka nájde sama); null = niet z čoho vyberať. */
  trip: string | null;
  /** Zmeniť nákup. */
  onTrip: () => void;
  /** Fotky vybraté ešte pred otvorením obrazovky (Nahrať bloček) – začne sa kontrolou. */
  files?: File[];
  /** Fotky sa práve nahrávajú. */
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (files: File[]) => void;
}) {
  const [pages, setPages] = useState<Page[]>([]);
  const [mode, setMode] = useState<"camera" | "review">(files?.length ? "review" : "camera");
  const [retake, setRetake] = useState<number | null>(null);
  const [cur, setCur] = useState(0);
  const [flash, setFlash] = useState(0);
  const [askDiscard, setAskDiscard] = useState(false);
  const cam = useLiveCamera(mode === "camera");
  const native = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const pager = useRef<HTMLDivElement>(null);
  const urls = useRef<string[]>([]);
  useEffect(() => {
    if (files?.length) setPages(files.slice(0, MAX_PAGES).map(toPage));
    return () => urls.current.forEach((u) => URL.revokeObjectURL(u));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Chyba nahrávania (napr. bez signálu) → späť na kontrolu fotiek, kde je Skúsiť znova.
  useEffect(() => {
    if (error && pages.length) setMode("review");
  }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

  const toPage = (file: File): Page => {
    const url = URL.createObjectURL(file);
    urls.current.push(url);
    return { file, url, pdf: file.type === "application/pdf" || /\.pdf$/i.test(file.name) };
  };
  const full = pages.length >= MAX_PAGES;

  /** Nová fotka: pri prefotení nahradí danú časť a vráti sa na kontrolu, inak pribudne na koniec. */
  const addShot = (file: File, fromLive: boolean) => {
    const p = toPage(file);
    if (retake !== null) {
      const i = retake;
      setPages((all) => all.map((x, j) => (j === i ? p : x)));
      setRetake(null);
      setCur(i);
      setMode("review");
      return;
    }
    setPages((all) => (all.length >= MAX_PAGES ? all : [...all, p]));
    setCur(pages.length);
    // Fotoaparát telefónu: každá fotka → kontrola (odtiaľ „Pridať časť“). Živý obraz: ostáva sa fotiť ďalej.
    if (!fromLive || pages.length + 1 >= MAX_PAGES) setMode("review");
  };

  const shoot = async () => {
    if (busy) return;
    if (cam.state === "starting") return;
    if (cam.state !== "live") return native.current?.click();
    if (full && retake === null) return setMode("review");
    navigator.vibrate?.(12);
    setFlash((f) => f + 1);
    const f = await cam.grab();
    if (f) addShot(f, true);
  };
  const onNative = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) addShot(f, false);
  };
  const onGallery = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_PAGES - pages.length);
    e.target.value = "";
    if (!files.length) return;
    setPages((all) => [...all, ...files.map(toPage)].slice(0, MAX_PAGES));
    setCur(pages.length);
    setRetake(null);
    setMode("review");
  };
  const remove = (i: number) => {
    const next = pages.filter((_, j) => j !== i);
    setPages(next);
    setCur(Math.max(0, Math.min(i, next.length - 1)));
    if (!next.length) setMode("camera");
  };
  const close = () => {
    if (busy) return;
    if (retake !== null) {
      setRetake(null);
      return setMode("review");
    }
    if (pages.length && !askDiscard) return setAskDiscard(true);
    onClose();
  };
  // Kontrola: veľká fotka na celú šírku, listuje sa do strán; pásik náhľadov pod ňou ukazuje, ktorá časť je otvorená.
  useEffect(() => {
    if (mode !== "review") return;
    const el = pager.current;
    if (el) el.scrollTo({ left: cur * el.clientWidth, behavior: "instant" as ScrollBehavior });
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps
  const goTo = (i: number) => {
    setCur(i);
    const el = pager.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  const inputs = (
    <>
      <input ref={native} type="file" accept="image/*" capture="environment" hidden onChange={onNative} />
      <input ref={gallery} type="file" accept="image/*,application/pdf" multiple hidden onChange={onGallery} />
    </>
  );
  const discard = askDiscard && (
    <div className="rc-ask" role="alertdialog" aria-label={tn("sc.discardQ", pages.length)}>
      <div className="rc-askb">
        <b>{tn("sc.discardQ", pages.length)}</b>
        <div className="rc-askr">
          <button type="button" className="rc-pill" onClick={() => setAskDiscard(false)}>
            {t("sc.keep")}
          </button>
          <button type="button" className="rc-pill dng" onClick={onClose}>
            {t("sc.discard")}
          </button>
        </div>
      </div>
    </div>
  );

  const tripPill = trip && (
    <button type="button" className="rc-trip" onClick={onTrip} disabled={busy} aria-haspopup="dialog">
      <span>{t("sc.tripTo")}</span>
      <b>{trip}</b>
      <I n="caret-down" w="bold" />
    </button>
  );

  if (mode === "review") {
    const n = pages.length;
    return (
      <div className="bhm bhm-full">
        <div className="rcap rc-rev">
          {inputs}
          <header className="rc-top">
            <button type="button" className="rc-round" aria-label={t("sc.close")} onClick={close} disabled={busy}>
              <I n="x" w="bold" />
            </button>
            <div className="rc-tt">
              <b>{t("sc.reviewT")}</b>
              {n > 1 && <span>{t("sc.pageOf", { i: cur + 1, n })}</span>}
            </div>
            <span className="rc-sp" />
          </header>
          <div
            className="rc-pager"
            ref={pager}
            onScroll={(e) => {
              const el = e.currentTarget;
              const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
              if (i !== cur && i >= 0 && i < n) setCur(i);
            }}
          >
            {pages.map((p, i) => (
              <figure className="rc-page" key={p.url}>
                {p.pdf ? (
                  <div className="rc-pdf">
                    <I n="receipt" />
                    <span>{p.file.name || t("sc.pdf")}</span>
                  </div>
                ) : (
                  <img src={p.url} alt={t("sc.pageOf", { i: i + 1, n })} />
                )}
              </figure>
            ))}
          </div>
          <div className="rc-tools">
            <button
              type="button"
              className="rc-tool"
              disabled={busy}
              onClick={() => {
                setRetake(cur);
                setMode("camera");
              }}
            >
              <I n="arrow-counter-clockwise" w="bold" />
              {t("sc.retake")}
            </button>
            <button type="button" className="rc-tool" disabled={busy} onClick={() => remove(cur)}>
              <I n="trash" />
              {t("sc.remove")}
            </button>
          </div>
          <div className="rc-strip" role="tablist" aria-label={t("sc.reviewT")}>
            {pages.map((p, i) => (
              <button type="button" role="tab" aria-selected={i === cur} key={p.url} className={`rc-th${i === cur ? " on" : ""}`} onClick={() => goTo(i)} aria-label={t("sc.pageOf", { i: i + 1, n })}>
                {p.pdf ? <I n="receipt" /> : <img src={p.url} alt="" />}
                <span>{i + 1}</span>
              </button>
            ))}
            {!full && (
              <button
                type="button"
                className="rc-th add"
                disabled={busy}
                onClick={() => {
                  setRetake(null);
                  setMode("camera");
                }}
              >
                <I n="plus" w="bold" />
                <span>{t("sc.addPart")}</span>
              </button>
            )}
          </div>
          <footer className="rc-foot">
            {error && (
              <p className="rc-err" role="alert">
                <I n="warning-circle" />
                {error}
              </p>
            )}
            {tripPill}
            <button type="button" className="rc-go" disabled={busy || !n} onClick={() => onSubmit(pages.map((p) => p.file))}>
              {busy ? <span className="rc-spin" aria-hidden="true" /> : <I n="check-circle" w="fill" />}
              {busy ? t("sc.uploading") : error ? t("sc.retry") : tn("sc.readPages", n)}
            </button>
            <p className="rc-note">{t("sc.bgNote")}</p>
          </footer>
          {discard}
        </div>
      </div>
    );
  }

  const live = cam.state === "live";
  const last = pages[pages.length - 1];
  const tip =
    retake !== null ? t("sc.tipRetake", { n: retake + 1 }) : pages.length ? t("sc.tipNext", { n: pages.length + 1 }) : t("sc.tip");
  return (
    <div className="bhm bhm-full">
      <div className={`rcap rc-cam${trip ? " trip" : ""}`}>
        {inputs}
        <video ref={cam.setVideo} className={`rc-video${live ? " on" : ""}`} playsInline muted autoPlay aria-hidden="true" />
        {cam.state === "starting" && (
          <div className="rc-boot" aria-live="polite">
            <span className="rc-spin" aria-hidden="true" />
            {t("sc.starting")}
          </div>
        )}
        {(cam.state === "blocked" || cam.state === "none") && (
          <div className="rc-off">
            <span className="rc-offi">
              <I n="camera" w="fill" />
            </span>
            <b>{cam.state === "blocked" ? t("sc.blockedT") : t("sc.noneT")}</b>
            <p>{cam.state === "blocked" ? t("sc.blockedX") : t("sc.noneX")}</p>
            <button type="button" className="rc-pill pri" onClick={() => native.current?.click()}>
              <I n="camera" w="fill" />
              {t("sc.nativeCam")}
            </button>
            {cam.state === "blocked" && (
              <button type="button" className="rc-pill" onClick={cam.retry}>
                {t("sc.retry")}
              </button>
            )}
          </div>
        )}
        {live && (
          <div className="rc-frame" aria-hidden="true">
            {/* Záchytný pásik: koniec predchádzajúcej časti hore v rámčeku – ďalšia fotka naň nadviaže. */}
            {last && !last.pdf && retake === null && <div className="rc-ghost" style={{ backgroundImage: `url(${last.url})` }} />}
            <span className="c tl" />
            <span className="c tr" />
            <span className="c bl" />
            <span className="c br" />
          </div>
        )}
        <header className="rc-top">
          <button type="button" className="rc-round" aria-label={retake !== null ? t("sc.backReview") : t("sc.close")} onClick={close}>
            <I n={retake !== null ? "caret-left" : "x"} w="bold" />
          </button>
          <div className="rc-tt">
            <b>{title}</b>
          </div>
          {cam.torch !== null ? (
            <button type="button" className={`rc-round${cam.torch ? " lit" : ""}`} aria-pressed={cam.torch} aria-label={cam.torch ? t("sc.torchOff") : t("sc.torchOn")} onClick={cam.toggleTorch}>
              <I n="lightning" w="fill" />
            </button>
          ) : (
            <span className="rc-sp" />
          )}
        </header>
        {live && <div className="rc-tip">{tip}</div>}
        <footer className="rc-bar">
          {tripPill}
          <button type="button" className="rc-side" onClick={() => gallery.current?.click()} disabled={full}>
            <span className="rc-sidei">
              <I n="images" w="fill" />
            </span>
            {t("sc.galleryShort")}
          </button>
          <button type="button" className="rc-shutter" aria-label={t("sc.shutter")} onClick={() => void shoot()}>
            <span />
          </button>
          {pages.length > 0 ? (
            <button type="button" className="rc-side rc-done" onClick={() => setMode("review")} aria-label={tn("sc.pagesAria", pages.length)}>
              <span className="rc-stack" key={pages.length}>
                {last && !last.pdf ? <img src={last.url} alt="" /> : <I n="receipt" />}
                <b>{pages.length}</b>
              </span>
              {t("sc.done")}
            </button>
          ) : (
            <span className="rc-side" aria-hidden="true" />
          )}
        </footer>
        {flash > 0 && <div className="rc-flash" key={flash} aria-hidden="true" />}
        {discard}
      </div>
    </div>
  );
}
