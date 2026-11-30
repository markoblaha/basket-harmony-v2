/**
 * Domov – prenesený z mockupu 1:1 (prototyp/src/home.jsx, variant A): skupiny s nadpismi
 * Treba vybaviť (nákupy bez bločku) · Nákupy (kto práve nakupuje, najbližší zoznam) ·
 * Naplánované recepty · Rýchlo. Každý riadok má jednu hlavnú akciu vpravo.
 * Dáta: zoznamy, nákupy a bločky z features/lists/api, recepty z features/recipes/api.
 */
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { ErrorState, Spinner } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useUserId } from "@/features/auth/AuthProvider";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useProfiles } from "@/features/household/api";
import { useListEstimate } from "@/features/lists/estimate";
import { useRecipePlans, useRecipes } from "@/features/recipes/api";
import { recipeTime } from "@/features/recipes/logic";
import { PlanActions, planDayText, planSortKey } from "@/features/recipes/PlanActions";
import { art } from "@/features/recipes/mk";
import { isoDay } from "@/features/lists/dates";
import { recipeTrip } from "@/features/lists/recipeTrip";
import { useHubSessions, useItems, useListStats, useLists, useStartShopping, type Session, type ShoppingList } from "@/features/lists/api";
import { errorMessage } from "@/lib/errors";
import { shortName } from "@/lib/shortName";
import { t, tn } from "@/i18n";
import { useTheme } from "@/theme/ThemeProvider";
import { E, I, MkHeader } from "@/mockup/ui";
import { FirstSteps, HelpBtn } from "@/features/help/Help";
import { Btn, StoreTile, eur0, relDay, storeKeyOf } from "@/mockup/kit";
import { BistroHome } from "./BistroHome";
import { LiveMeter } from "@/components/LiveMeter";

const MONTH_MS = 30 * 86_400_000;

function HSec({ title, link, onLink, children }: { title: string; link?: string; onLink?: () => void; children: ReactNode }) {
  return (
    <section className="hsec" aria-label={title}>
      <div className="hsec-h">
        <h2>{title}</h2>
        {link && (
          <button type="button" onClick={onLink}>
            {link}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function HRow({
  lead,
  title,
  sub,
  action,
  onClick,
  warn,
  g,
  label,
  fresh,
  extra,
  foot,
  live,
}: {
  lead: ReactNode;
  title: string;
  sub?: string;
  action?: ReactNode;
  /** Doplnok pod podnadpisom (napr. recepty v nákupe). */
  extra?: ReactNode;
  /** Hlavná akcia cez celú šírku karty pod obsahom (len najbližší nákup – jedna hlavná akcia na obrazovke). */
  foot?: ReactNode;
  /** Prebiehajúci nákup: obiehajúci svetelný okraj a pulzovanie (src/styles/live.css). */
  live?: boolean;
  onClick?: () => void;
  warn?: boolean;
  g: boolean;
  label?: string;
  /** Práve pridané (napr. nákup a recept z Receptov): riadok sa rozsvieti so štítkom „Nové“; číslo = poradie animácie. */
  fresh?: number;
}) {
  return (
    <div
      className={`card hrow${g ? " glass2" : ""}${warn ? " warn" : ""}${onClick ? " tapc has-hit" : ""}${fresh ? " hhl" : ""}${foot ? " hfeat" : ""}${live ? " hlive" : ""}`}
      style={fresh ? ({ "--hd": `${(fresh - 1) * 420}ms` } as React.CSSProperties) : undefined}
      ref={fresh === 1 ? (n) => void (n && setTimeout(() => n.scrollIntoView({ block: "center", behavior: "smooth" }), 350)) : undefined}
    >
      {/* Klikateľná plocha celej karty ako skutočné tlačidlo pod obsahom – akcia (napr. Nakupovať) je nad ním,
          takže nie je „tlačidlo v tlačidle“ (audit A11Y-001). Klávesnica aj čítačka ho nájdu, ťuk funguje všade. */}
      {onClick && <button type="button" className="hit" aria-label={label ?? title} onClick={onClick} />}
      {lead}
      <div className="grow">
        <b>
          {fresh ? <span className="hnew">{t("home.freshTag")}</span> : null}
          {title}
        </b>
        {sub && (
          <small>
            {sub.split(" · ").map((x, i, all) => (
              <Fragment key={i}>
                {i > 0 && " "}
                {/* bodka je súčasťou predchádzajúceho úseku – riadok nikdy nezačne „· …“ */}
                <span className="nw">
                  {x}
                  {i < all.length - 1 && "\u00a0·"}
                </span>
              </Fragment>
            ))}
          </small>
        )}
        {extra}
      </div>
      {action}
      {foot && <div className="hfoot">{foot}</div>}
    </div>
  );
}

/** Podnadpis karty začína veľkým písmenom („Zajtra · 21 položiek“), ako je v appkách zvykom. */
const cap = (s: string) => (s ? s.charAt(0).toLocaleUpperCase() + s.slice(1) : s);
const Chev = () => <I n="caret-right" w="bold" cls="chev" />;
/** Odfotiť bloček – okrúhle tlačidlo s fotoaparátom (karta „Chýba bloček“ hovorí, čo sa fotí; text by stláčal názov). */
const PhotoBtn = ({ onClick }: { onClick: (e: React.MouseEvent) => void }) => (
  <button type="button" className="hplay cam" aria-label={t("home.qaScan")} onClick={onClick}>
    <I n="camera" w="fill" />
  </button>
);

const stopThen = (fn: () => void) => (e: React.MouseEvent) => {
  e.stopPropagation();
  fn();
};

/** Najbližší otvorený zoznam: najskôr podľa plánovaného dňa a času, potom najnovší. */
function byPlan(a: ShoppingList, b: ShoppingList) {
  return (a.planned_for ?? "9999").localeCompare(b.planned_for ?? "9999") || (a.planned_time ?? "99").localeCompare(b.planned_time ?? "99") || b.created_at.localeCompare(a.created_at);
}

export function HomePage() {
  const { style } = useTheme();
  // Téma Bistro má vlastné rozloženie Domova (fotka receptu, kruh nákupu, rady kariet).
  return style === "bistro" ? <BistroHome /> : <ClassicHome />;
}

function ClassicHome() {
  const { household } = useHousehold();
  const me = useUserId();
  const navigate = useNavigate();
  const { style } = useTheme();
  const g = style === "glass";
  const lists = useLists(household.id);
  const stats = useListStats(household.id);
  const sessions = useHubSessions(household.id);
  const plans = useRecipePlans(household.id);
  const recipes = useRecipes(household.id, { defer: true });
  const names = useProfiles().data;
  // panel akcií naplánovaného receptu (ťuk na riadok)
  const [planOpen, setPlanOpen] = useState<string | null>(null);
  // Práve pridaný nákup a naplánovaný recept (z Receptov): na Domove sa rozsvietia. Stav z navigácie sa hneď zmaže,
  // aby sa pri návrate späť nerozsvietili znova.
  const location = useLocation();
  const [fresh, setFresh] = useState<{ list: string | null; recipe: string | null; at: number } | null>(null);
  useEffect(() => {
    const f = (location.state as { fresh?: { list?: string | null; recipe?: string | null } } | null)?.fresh;
    if (!f) return;
    setFresh({ list: f.list ?? null, recipe: f.recipe ?? null, at: Date.now() });
    navigate(location.pathname, { replace: true, state: null });
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!fresh) return;
    const tm = setTimeout(() => setFresh(null), 9000);
    return () => clearTimeout(tm);
  }, [fresh]);

  const { open, missing } = useMemo(() => {
    const all = lists.data ?? [];
    const now = Date.now();
    return {
      open: all.filter((l) => !l.completed_at).sort(byPlan),
      missing: all
        .filter((l) => l.completed_at && l.receipt_state === "LATER" && now - new Date(l.completed_at).getTime() <= MONTH_MS)
        .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? "")),
    };
  }, [lists.data]);

  if (lists.isPending) return <Spinner />;
  if (lists.isError) return <ErrorState error={errorMessage(lists.error)} onRetry={() => lists.refetch()} />;

  const live = (sessions.data ?? []).find((s) => open.some((l) => l.id === s.list_id));
  const liveList = live ? open.find((l) => l.id === live.list_id) : undefined;
  // práve vytvorený nákup sa ukáže namiesto najbližšieho (inak by ho na Domove nebolo vidno)
  const freshList = fresh?.list ? open.find((l) => l.id === fresh.list && l.id !== liveList?.id) : undefined;
  // Tri najbližšie otvorené zoznamy (pokyn majiteľa 29. 11.: jeden je málo): práve vytvorený, potom s položkami, potom prázdne.
  const others = open.filter((l) => l.id !== liveList?.id && l.id !== freshList?.id);
  const hasItems = (l: { id: string }) => (stats.data?.get(l.id)?.open ?? 0) > 0;
  const nextLists = [...(freshList ? [freshList] : []), ...others.filter(hasItems), ...others.filter((l) => !hasItems(l))].slice(0, 3);
  const myListSession = (id: string) => (sessions.data ?? []).some((s) => s.shopper_id === me && s.list_id === id);
  const listById = new Map((lists.data ?? []).map((l) => [l.id, l]));
  // dva najbližšie neuvarené (podľa dňa v pláne alebo dňa nákupu, bez dňa na konci)
  const pendingPlans = (plans.data ?? [])
    .filter((p) => p.status === "PENDING")
    .sort((a, b) => planSortKey(a, a.list_id ? listById.get(a.list_id)?.planned_for : null).localeCompare(planSortKey(b, b.list_id ? listById.get(b.list_id)?.planned_for : null)));
  // práve naplánovaný recept je vždy medzi dvoma ukázanými (prvý)
  const freshPlan = fresh?.recipe ? pendingPlans.find((p) => p.recipe_key === fresh.recipe) : undefined;
  const planned = (freshPlan ? [freshPlan, ...pendingPlans.filter((p) => p !== freshPlan)] : pendingPlans).slice(0, 2);
  const today = isoDay(new Date());

  const quick: [string, string, () => void][] = [
    ["plus", t("home.qaAdd"), () => (nextLists[0] ? navigate(`/lists/${nextLists[0].id}`) : navigate("/lists?novy=1"))],
    ["camera", t("home.qaScan"), () => navigate("/scan")],
    ["cooking-pot", t("home.qaCook"), () => navigate("/recipes")],
  ];

  return (
    <div className="stack">
      <MkHeader title={t("nav.home")} bodyClass="home-a" right={<HelpBtn screen="home" />}>
          <FirstSteps g={g} />
          {missing.length > 0 && (
            <HSec title={t("home.todo")}>
              {missing.length === 1 ? (
                <HRow
                  g={g}
                  warn
                  lead={storeKeyOf(missing[0]!.name) ? <StoreTile k={storeKeyOf(missing[0]!.name)} s={40} /> : <span className="th ic"><I n="receipt" /></span>}
                  title={t("home.missingTitle")}
                  sub={`${missing[0]!.name} · ${relDay(missing[0]!.completed_at!)}`}
                  action={<PhotoBtn onClick={stopThen(() => navigate(`/scan?nakup=${missing[0]!.id}`))} />}
                />
              ) : (
                // Viac chýbajúcich bločkov = jeden riadok (nie stena tlačidiel); zoznam je vo Výdavkoch.
                <HRow
                  g={g}
                  warn
                  lead={<span className="th ic"><I n="receipt" /></span>}
                  onClick={() => navigate("/analytics")}
                  label={tn("home.missingMany", missing.length)}
                  title={tn("home.missingMany", missing.length)}
                  sub={t("home.missingManySub", { name: missing[0]!.name, day: relDay(missing[0]!.completed_at!) })}
                  action={<PhotoBtn onClick={stopThen(() => navigate(`/scan?nakup=${missing[0]!.id}`))} />}
                />
              )}
            </HSec>
          )}

          <HSec title={t("home.shopping")} link={t("home.all")} onLink={() => navigate("/lists")}>
            {live && liveList && (
              <LiveRow
                session={live}
                list={liveList}
                g={g}
                mine={live.shopper_id === me}
                shopper={shortName(names?.get(live.shopper_id) ?? t("done.memberFallback"))}
              />
            )}
            {nextLists.length ? (
              nextLists.map((l, i) => (
                <NextRow
                  list={l}
                  g={g}
                  open={stats.data?.get(l.id)?.open ?? 0}
                  going={myListSession(l.id)}
                  featured={i === 0 && !liveList}
                  recipes={pendingPlans.filter((p) => p.list_id === l.id).map((p) => p.recipe_name)}
                  fresh={freshList === l ? 1 : undefined}
                  key={freshList === l && fresh ? `${l.id}-${fresh.at}` : l.id}
                />
              ))
            ) : (
              !liveList && (
                <HRow
                  g={g}
                  lead={<span className="th ic"><I n="basket" /></span>}
                  title={t("home.noList")}
                  sub={t("home.noListSub")}
                  onClick={() => navigate("/lists?novy=1")}
                  action={
                    <Btn cls="soft sm">
                      <I n="plus" w="bold" />
                      {t("home.new")}
                    </Btn>
                  }
                />
              )
            )}
          </HSec>

          <HSec title={t("home.planned")} link={t("home.weekPlan")} onLink={() => navigate("/recipes")}>
            {planned.length ? (
              planned.map((p) => {
                const r = recipes.find(p.recipe_key);
                const a = art(r ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
                const list = p.list_id ? listById.get(p.list_id) : undefined;
                const day = p.planned_on || list?.planned_for || null;
                // Variť sa ponúka, až keď je deň variť (dnes alebo už bol); recept na neskôr má len šípku – ťuk otvorí možnosti.
                const due = !!day && day <= today;
                // Názov nákupu sa neopakuje (je v sekcii Nákupy) – stačí, či sú suroviny kúpené / v nákupe.
                const sub = cap([planDayText(p, list?.planned_for), list ? t("rk.ingInSame") : r ? recipeTime(r) : ""].filter(Boolean).join(" · "));
                return (
                  <HRow
                    key={p.id}
                    g={g}
                    lead={a.pic ? <span className={`th tph pic-${a.pic}`} /> : <span className={`th bg-${a.bg}`}><E k={a.e} /></span>}
                    onClick={() => setPlanOpen(p.id)}
                    fresh={p === freshPlan ? (freshList ? 2 : 1) : undefined}
                    label={t("rk.paAria", { name: p.recipe_name })}
                    title={p.recipe_name}
                    sub={sub}
                    action={
                      due ? (
                        <Btn cls="soft sm" onClick={stopThen(() => navigate(`/recipes/r/${encodeURIComponent(p.recipe_key)}/cook`))} label={t("home.cook", { name: p.recipe_name })}>
                          <I n="cooking-pot" />
                          {t("rk.paCook")}
                        </Btn>
                      ) : (
                        <Chev />
                      )
                    }
                  />
                );
              })
            ) : (
              <HRow
                g={g}
                lead={<span className="th ic"><I n="cooking-pot" /></span>}
                title={t("home.nothingPlanned")}
                sub={t("home.nothingPlannedSub")}
                onClick={() => navigate("/recipes")}
                action={<I n="caret-right" w="bold" cls="chev" />}
              />
            )}
          </HSec>

          <HSec title={t("home.quick")}>
            <div className="hqa">
              {quick.map(([ic, label, fn]) => (
                <button type="button" key={label} className={`hqab${g ? " glass2" : ""}`} onClick={fn}>
                  <span className="qi">
                    <I n={ic} w={ic === "plus" ? "bold" : "fill"} />
                  </span>
                  {label}
                </button>
              ))}
            </div>
          </HSec>
      </MkHeader>
      <div className="tab-space" />
      <PlanActions planId={planOpen} onClose={() => setPlanOpen(null)} />
    </div>
  );
}

/** Kto práve nakupuje: postup v košíku, Sledovať (alebo Pokračovať, ak nakupujem ja). */
function LiveRow({ session, list, g, mine, shopper }: { session: Session; list: ShoppingList; g: boolean; mine: boolean; shopper: string }) {
  const navigate = useNavigate();
  const items = useItems(list.id).data ?? [];
  const since = new Date(session.started_at).getTime();
  const done = items.filter((i) => i.status !== "OPEN" && new Date(i.purchased_at ?? 0).getTime() >= since).length;
  const n = done + items.filter((i) => i.status === "OPEN").length;
  const k = storeKeyOf(list.name);
  return (
    <HRow
      g={g}
      live
      lead={
        <span className="lv-lead">
          <StoreTile k={k} n={list.name} s={40} />
        </span>
      }
      extra={<LiveMeter done={done} n={n} />}
      onClick={() => navigate(`/lists/${list.id}`)}
      label={t("home.liveAria", { name: list.name })}
      title={mine ? t("home.youShop") : t("home.shopperLive", { name: shopper })}
      sub={`${list.name} · ${t("home.inCart", { done, n })}`}
      action={<Btn cls="soft sm">{mine ? t("home.continue") : t("home.watch")}</Btn>}
    />
  );
}

/**
 * Nákup na Domove. Najbližší (featured) má jedinú hlavnú akciu obrazovky – Nakupovať cez celú šírku pod obsahom,
 * ostatné len šípku (nákup sa začne v zozname). Ikona: logo obchodu, inak košík (nie písmeno – vyzeralo ako avatar človeka).
 * Názov a recepty pod ním: recipeTrip (2+ recepty v zozname z receptu = „Nákup na recepty“, recepty pod sebou).
 */
function NextRow({ list, g, open, going, featured, recipes, fresh }: { list: ShoppingList; g: boolean; open: number; going: boolean; featured: boolean; recipes: string[]; fresh?: number }) {
  const navigate = useNavigate();
  const toast = useToast();
  const start = useStartShopping(list.id);
  const { household } = useHousehold();
  const est = useListEstimate(household.id, list, open > 0);
  const k = storeKeyOf(list.name);
  const day = list.planned_for ? relDay(list.planned_for) : t("trip.noDay");
  const sub = cap([day, tn("shop.itemCount", open), est?.priced ? `~${eur0(est.v)}` : ""].filter(Boolean).join(" · "));
  const trip = recipeTrip(list.name, recipes);
  async function go() {
    if (going) return navigate(`/lists/${list.id}`);
    try {
      await start.mutateAsync();
      navigate(`/lists/${list.id}`);
    } catch (err) {
      toast.show(errorMessage(err), "error");
    }
  }
  const cta = open > 0 && (featured || going);
  return (
    <HRow
      g={g}
      lead={k ? <StoreTile k={k} n={list.name} s={44} /> : <span className="th ic"><I n="basket" /></span>}
      onClick={() => navigate(`/lists/${list.id}`)}
      fresh={fresh}
      label={t("home.listAria", { name: list.name })}
      title={trip.title}
      sub={sub}
      extra={
        trip.recipes.length > 0 && (
          <span className={`hrc${trip.recipes.length > 1 ? " col" : ""}`}>
            {trip.recipes.map((n) => (
              <span key={n}>
                <I n="cooking-pot" />
                {n}
              </span>
            ))}
          </span>
        )
      }
      action={cta ? undefined : <Chev />}
      foot={
        cta ? (
          <Btn cls={`${going ? "ok" : "pri"}${g && !going ? " a" : ""}`} onClick={stopThen(go)} disabled={start.isPending}>
            <I n={going ? "play" : "basket"} />
            {going ? t("home.continue") : t("home.goShop")}
          </Btn>
        ) : undefined
      }
    />
  );
}
