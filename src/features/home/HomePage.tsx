/**
 * Domov (30. 12. 2026, štýly src/styles/home.css a glass.css). Poradie: čerstvý nákup bez bločku (najviac 3 dni) ·
 * prebiehajúce nákupy · najbližší nákup ako hlavná karta · Tento týždeň (pás dní a najbližšie jedlá, features/week) ·
 * Ďalšie nákupy (2 najbližšie) · ostatné chýbajúce bločky.
 * Dáta: zoznamy, nákupy a bločky z features/lists/api, recepty z features/recipes/api.
 */
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { ErrorState, Skeleton } from "@/components/ui";
import { useToast } from "@/components/toast";
import { useHold } from "@/components/kit";
import { useUserId } from "@/features/auth/AuthProvider";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useProfiles } from "@/features/household/api";
import { estLabel, useListEstimate } from "@/features/lists/estimate";
import { useRecipePlans, useRecipes, type RecipePlan } from "@/features/recipes/api";
import { recipeTime } from "@/features/recipes/logic";
import { PlanActions, planDayText, planSortKey } from "@/features/recipes/PlanActions";
import { art } from "@/features/recipes/mk";
import { isoDay } from "@/features/lists/dates";
import { TripName, tripText, useTrip } from "@/features/lists/TripTitle";
import { compareTrips } from "@/features/lists/tripOrder";
import { useHubSessions, useListStats, useLists, useStartShopping, type ShoppingList } from "@/features/lists/api";
import { errorMessage } from "@/lib/errors";
import { shortName } from "@/lib/shortName";
import { formatDateTime, t, tn } from "@/i18n";
import { useTheme } from "@/theme/ThemeProvider";
import { E, I, MkHeader } from "@/mockup/ui";
import { FirstSteps, useFirstDay, useHelpFor } from "@/features/help/Help";
import { Btn, relDay } from "@/mockup/kit";
import { LiveShopCard } from "@/features/lists/LiveShopCard";
import { DayTile } from "@/features/lists/DayTile";
import { FreshMissing, MissingSheet, isFreshMissing } from "@/features/lists/missing";
import { ListMenuSheet } from "@/features/lists/ListMenuSheet";
import { NewListSheet } from "@/features/lists/NewListSheet";
import { shortDish } from "@/lib/dishName";
import { PlanSheet } from "@/features/recipes/sheets";
import { useWeek } from "@/features/week/api";
import { freeDays, SuggestSheet } from "@/features/week/SuggestSheet";
import { mealDay, mealState, shift } from "@/features/week/week";
import { WeekRail } from "@/features/week/WeekRail";

const MONTH_MS = 30 * 86_400_000;

/**
 * Skupina na Domove: nadpis (počet, odkaz) a jeho karty na jednom jemnom podklade – oddelenie skupín robí podklad,
 * nie len nadpis. bare = jediná karta bez podkladu a nadpisu (prebiehajúci nákup), nadpis číta len čítačka.
 */
function HGroup({ title, sub, link, onLink, bare, children }: { title: string; sub?: string; link?: string; onLink?: () => void; bare?: boolean; children: ReactNode }) {
  if (bare)
    return (
      <section className="hgrp gl-bare" aria-label={title}>
        {children}
      </section>
    );
  return (
    <section className="hgrp" aria-label={title}>
      <div className="hgrp-h">
        <div className="hgrp-t">
          <h2>{title}</h2>
          {sub && <small>{sub}</small>}
        </div>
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

/** Riadky skupiny v jednej karte, oddelené tenkou čiarou (ako zoznamy v Nastaveniach iPhonu). */
const HList = ({ children }: { children: ReactNode }) => <div className="hlist">{children}</div>;

/** Práve pridaný riadok/karta sa po načítaní posunie do stredu obrazovky (len prvý z rozsvietených). */
const freshRef = (fresh?: number) => (fresh === 1 ? (n: HTMLElement | null) => void (n && setTimeout(() => n.scrollIntoView({ block: "center", behavior: "smooth" }), 350)) : undefined);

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
  cls,
  hold,
}: {
  lead: ReactNode;
  title: ReactNode;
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
  /** Ďalšia trieda (napr. hmiss = pásik chýbajúcich bločkov). */
  cls?: string;
  /** Podržanie prstom (useHold) – napr. možnosti zoznamu. */
  hold?: ReturnType<typeof useHold>;
}) {
  return (
    <div
      className={`card hrow${cls ? ` ${cls}` : ""}${g ? " glass2" : ""}${warn ? " warn" : ""}${onClick ? " tapc has-hit" : ""}${fresh ? " hhl" : ""}${foot ? " hfeat" : ""}${live ? " hlive" : ""}`}
      style={fresh ? ({ "--hd": `${(fresh - 1) * 420}ms` } as React.CSSProperties) : undefined}
      ref={freshRef(fresh)}
      {...hold}
    >
      {/* Klikateľná plocha celej karty ako skutočné tlačidlo pod obsahom – akcia (napr. Nakupovať) je nad ním,
          takže nie je „tlačidlo v tlačidle“ (audit A11Y-001). Klávesnica aj čítačka ho nájdu, ťuk funguje všade. */}
      {onClick && <button type="button" className="hit" aria-label={label ?? (typeof title === "string" ? title : undefined)} onClick={onClick} />}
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
const stopThen = (fn: () => void) => (e: React.MouseEvent) => {
  e.stopPropagation();
  fn();
};


export function HomePage() {
  const { household } = useHousehold();
  const me = useUserId();
  const navigate = useNavigate();
  const { style } = useTheme();
  const g = style === "glass";
  useHelpFor("home");
  const firstDay = useFirstDay();
  const lists = useLists(household.id);
  const stats = useListStats(household.id);
  const sessions = useHubSessions(household.id);
  const plans = useRecipePlans(household.id);
  const recipes = useRecipes(household.id, { defer: true });
  const names = useProfiles().data;
  // panel akcií naplánovaného receptu (ťuk na riadok)
  const [planOpen, setPlanOpen] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<ShoppingList | null>(null);
  const week = useWeek(household.id);
  const [planDay, setPlanDay] = useState<string | null>(null);
  // okno návrhu sa pripojí až pri prvom otvorení (potrebuje celú knihu receptov)
  const [suggest, setSuggest] = useState<string | null>(null);
  const [sugMon, setSugMon] = useState<string | null>(null);
  useEffect(() => {
    if (suggest) setSugMon(suggest);
  }, [suggest]);
  // Nový zoznam priamo nad Domovom: po vytvorení sa otvorí a Späť vedie späť na Domov (nie cez Nákupy).
  const [newOpen, setNewOpen] = useState(false);
  // panel „Chýbajúce bločky“ (ťuk na kartu Treba vybaviť)
  // Je v adrese (/?bloky=1), aby sa po kroku späť z nákupu alebo fotenia panel otvoril znova (nie holý Domov).
  const [params, setParams] = useSearchParams();
  const missOpen = params.get("bloky") === "1";
  const setMissOpen = (v: boolean) => setParams(v ? { bloky: "1" } : {}, { replace: true });
  // Práve pridaný nákup a naplánovaný recept (z Receptov): na Domove sa rozsvietia. Stav z navigácie sa hneď zmaže,
  // aby sa pri návrate späť nerozsvietili znova.
  const location = useLocation();
  // missing = nákup práve ukončený bez bločku (Bloček neskôr) → rozsvieti sa karta Treba vybaviť.
  const [fresh, setFresh] = useState<{ list: string | null; recipe: string | null; missing: string | null; at: number } | null>(null);
  useEffect(() => {
    const f = (location.state as { fresh?: { list?: string | null; recipe?: string | null; missing?: string | null } } | null)?.fresh;
    if (!f) return;
    setFresh({ list: f.list ?? null, recipe: f.recipe ?? null, missing: f.missing ?? null, at: Date.now() });
    navigate(location.pathname, { replace: true, state: null });
  }, [location.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!fresh) return;
    const tm = setTimeout(() => setFresh(null), 9000);
    return () => clearTimeout(tm);
  }, [fresh]);

  // Domov sa práve načítal (bola kostra) → skupiny sa jemne objavia postupne zhora; pri návrate na Domov (údaje
  // sú v pamäti) nie – opakovaná animácia by appku spomaľovala.
  const [fromSkel] = useState(() => lists.isPending || stats.isPending || plans.isPending);

  const { open, missing } = useMemo(() => {
    const all = lists.data ?? [];
    const now = Date.now();
    return {
      open: all.filter((l) => !l.completed_at).sort((a, b) => compareTrips(a, b)),
      missing: all
        .filter((l) => l.completed_at && l.receipt_state === "LATER" && now - new Date(l.completed_at).getTime() <= MONTH_MS)
        .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? "")),
    };
  }, [lists.data]);

  // Domov sa ukáže až s hotovými údajmi (zoznamy, počty položiek, plán receptov – všetko je aj v pamäti telefónu, takže
  // pri bežnom otvorení hneď): inak by na chvíľu ukázal „0 položiek“, nákupy by sa preusporiadali a názov nákupu
  // z receptov („Vyprážaný rezeň…“) by sa po sekunde prepísal. Obsah sa nesmie meniť pod rukami.
  if (lists.isPending || stats.isPending || plans.isPending) return <Skeleton kind="home" />;
  if (lists.isError) return <ErrorState error={errorMessage(lists.error)} onRetry={() => lists.refetch()} />;

  // Všetky prebiehajúce nákupy domácnosti – vlastná sekcia „Aktívne nákupy“ navrchu.
  const lives = (sessions.data ?? []).filter((s) => open.some((l) => l.id === s.list_id));
  const liveIds = new Set(lives.map((s) => s.list_id));
  const liveList = lives.length ? open.find((l) => l.id === lives[0]!.list_id) : undefined;
  // práve vytvorený nákup sa ukáže namiesto najbližšieho (inak by ho na Domove nebolo vidno)
  const freshList = fresh?.list ? open.find((l) => l.id === fresh.list && !liveIds.has(l.id)) : undefined;
  // Najbližší nákup a dva ďalšie (30. 12.); všetky sú v Nákupoch za odkazom „Všetky (n)“: práve vytvorený, potom s položkami, potom prázdne.
  // otvorené zoznamy, v ktorých sa práve nenakupuje
  const waiting = open.filter((l) => !liveIds.has(l.id));
  const others = waiting.filter((l) => l.id !== freshList?.id);
  const hasItems = (l: { id: string }) => (stats.data?.get(l.id)?.open ?? 0) > 0;
  const nextLists = [...(freshList ? [freshList] : []), ...others.filter(hasItems), ...others.filter((l) => !hasItems(l))].slice(0, 3);
  // Najbližší nákup s položkami je veľká hlavná karta (jediná hlavná akcia obrazovky); keď niekto práve nakupuje,
  // hlavná je karta aktívneho nákupu a nákupy sú len riadky. Kým sa počty nenačítajú, karta sa ukáže hneď (neskáče).
  const first = nextLists[0];
  const heroList = first && !liveList && (stats.isPending || hasItems(first)) ? first : undefined;
  const restLists = (heroList ? nextLists.slice(1) : nextLists).slice(0, 2);
  // Čerstvý nákup bez bločku (najviac 3 dni) je navrchu, vždy len jeden; ostatné sú nižšie v riadku.
  const freshTrip = missing.find((l) => isFreshMissing(l, Date.now()));
  const olderMissing = missing.filter((l) => l !== freshTrip);
  const myListSession = (id: string) => (sessions.data ?? []).some((s) => s.shopper_id === me && s.list_id === id);
  const listById = new Map((lists.data ?? []).map((l) => [l.id, l]));
  // neuvarené recepty (podľa dňa v pláne alebo dňa nákupu, bez dňa na konci) – v páse fotiek najviac 10
  const pendingPlans = (plans.data ?? [])
    .filter((p) => p.status === "PENDING")
    .sort((a, b) => planSortKey(a, a.list_id ? listById.get(a.list_id)?.planned_for : null).localeCompare(planSortKey(b, b.list_id ? listById.get(b.list_id)?.planned_for : null)));
  // práve naplánovaný recept je v páse fotiek prvý
  const freshPlan = fresh?.recipe ? pendingPlans.find((p) => p.recipe_key === fresh.recipe) : undefined;
  const planned = (freshPlan ? [freshPlan, ...pendingPlans.filter((p) => p !== freshPlan)] : pendingPlans).slice(0, 10);
  const today = isoDay(new Date());
  // karta Treba vybaviť sa rozsvieti, až keď v nej práve ukončený nákup naozaj je (zoznamy sa po ukončení načítajú znova)
  const freshMissing = !!fresh?.missing && olderMissing.some((l) => l.id === fresh.missing);

  // Týždeň: pás dní, súčet a ponuka návrhu jedál, keď nie je čo variť (ku koncu týždňa na budúci)
  const weekSub = [week.cooked ? t("wk.cookedN", { n: week.cooked }) : "", week.left ? t("wk.leftN", { n: week.left }) : ""].filter(Boolean).join(" · ") || undefined;
  const nextMon = shift(week.monday, 7);
  const noNext = !week.upcoming.some((p) => (mealDay(p, week.lists) ?? "") >= nextMon);
  const freeNow = freeDays(week.days, today).length;
  const suggestMon = !week.upcoming.length && freeNow >= 2 ? week.monday : freeNow < 2 && noNext && shift(today, 3) >= nextMon ? nextMon : null;
  const onDay = (k: string) => {
    const d = week.days.find((x) => x.k === k)!;
    if (d.meals.length > 1) return navigate("/recipes?t=plan");
    const m = d.meals[0];
    if (!m) return k >= today ? setPlanDay(k) : navigate(d.trips[0]!.completed_at ? `/history/${d.trips[0]!.id}` : `/lists/${d.trips[0]!.id}`);
    if (m.state === "cooked") return navigate(`/recipes/r/${encodeURIComponent(m.p.recipe_key)}`);
    setPlanOpen(m.p.id);
  };

  return (
    <div className="stack">
      <MkHeader title={t("nav.home")} sub={formatDateTime(new Date(), { weekday: "long", day: "numeric", month: "long" })} bodyClass={`home-a${fromSkel ? " hin" : ""}`}>
          <FirstSteps g={g} />
          {freshTrip && <FreshMissing key={freshTrip.id} list={freshTrip} householdId={household.id} hl={fresh?.missing === freshTrip.id} />}
          <MissingSheet householdId={household.id} open={missOpen} onClose={() => setMissOpen(false)} />

          {lives.length > 0 && (
            <HGroup title={t("live.section")} bare={lives.length === 1}>
              {lives.map((s) => (
                <LiveShopCard key={s.id} session={s} list={open.find((l) => l.id === s.list_id)!} g={g} pulse mine={s.shopper_id === me} shopper={shortName(names?.get(s.shopper_id) ?? t("done.memberFallback"))} />
              ))}
            </HGroup>
          )}

          {heroList && (
            <NextHero
              list={heroList}
              open={stats.data?.get(heroList.id)?.open ?? 0}
              going={myListSession(heroList.id)}
              plans={pendingPlans.filter((p) => p.list_id === heroList.id)}
              fresh={freshList === heroList ? 1 : undefined}
              onMenu={setMenuFor}
              key={freshList === heroList && fresh ? `${heroList.id}-${fresh.at}` : heroList.id}
            />
          )}
          {/* Týždeň je hneď za najbližším nákupom: spája, čo sa bude variť, s tým, čo sa kupuje. */}
          <HGroup title={t("wk.title")} sub={weekSub} link={t("wk.open")} onLink={() => navigate("/recipes?t=plan")}>
            <WeekRail week={week} onDay={onDay} />
            {planned.length > 0 ? (
              // Fotky receptov vedľa seba, posúvanie do strany (návrh 3, pokyn majiteľa 8. 12.); na konci karta „Naplánovať jedlo“.
              <div className="hrc-strip" role="list" aria-label={t("home.plannedAria")}>
                {planned.map((p) => {
                  const r = recipes.find(p.recipe_key);
                  const a = art(r ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
                  const list = p.list_id ? listById.get(p.list_id) : undefined;
                  const day = p.planned_on || list?.planned_for || null;
                  // Variť sa ponúka, až keď je deň variť (dnes alebo už bol); recept na neskôr – ťuk otvorí možnosti.
                  const due = !!day && day <= today;
                  // Názov nákupu sa neopakuje (je v skupine Nákupy) – stačí, či sú suroviny v nákupe.
                  const state = mealState(p, lists.data ?? [], r ? week.meal(p).missing : 1);
                  const sub = state === "listed" ? t("wk.st.listed") : state === "ready" ? t("wk.st.ready") : r ? recipeTime(r) : "";
                  const fr = p === freshPlan ? (freshList ? 2 : 1) : undefined;
                  const pic = a.big ?? a.pic;
                  // kniha receptov sa načítava neskôr – dovtedy pokojné pozadie, nie náhradná ikona, ktorú by hneď vymenila fotka
                  const wait = !r && recipes.isPending;
                  return (
                    <div
                      key={fr ? `${p.id}-${fresh!.at}` : p.id}
                      role="listitem"
                      className={`hrc-card has-hit${wait ? " hrc-wait" : pic ? "" : ` bg-${a.bg}`}${fr ? " hhl" : ""}`}
                      style={fr ? ({ "--hd": `${(fr - 1) * 420}ms` } as React.CSSProperties) : undefined}
                      ref={freshRef(fr)}
                    >
                      <button type="button" className="hit" aria-label={t("rk.paAria", { name: p.recipe_name })} onClick={() => setPlanOpen(p.id)} />
                      {!wait && (pic ? <i key={pic} className={`hrc-ph pic-${pic}`} aria-hidden="true" /> : <E k={a.e} cls="hrc-em" />)}
                      <span className={`hrc-day${due ? " due" : ""}`}>{cap(planDayText(p, list?.planned_for))}</span>
                      <div className="hrc-tx">
                        <b>
                          {fr ? <span className="hnew">{t("home.freshTag")}</span> : null}
                          {shortDish(p.recipe_name)}
                        </b>
                        {sub && <small>{sub}</small>}
                        {due && (
                          <Btn cls="hrc-cook" onClick={stopThen(() => navigate(`/recipes/r/${encodeURIComponent(p.recipe_key)}/cook`))} label={t("home.cook", { name: p.recipe_name })}>
                            <I n="cooking-pot" />
                            {t("rk.paCook")}
                          </Btn>
                        )}
                      </div>
                    </div>
                  );
                })}
                <button type="button" role="listitem" className="hrc-card hrc-add" onClick={() => navigate("/recipes")}>
                  <span className="hrc-plus">
                    <I n="plus" w="bold" />
                  </span>
                  {t("home.planMeal")}
                </button>
              </div>
            ) : null}
            {suggestMon && (
              <Btn cls="soft full" onClick={() => setSuggest(suggestMon)}>
                <I n="cooking-pot" />
                {t(suggestMon === week.monday ? "wk.suggestThis" : "wk.suggestNext")}
              </Btn>
            )}
          </HGroup>

          {/* Zoznam, v ktorom sa práve nakupuje, je len navrchu – tu sa nepočíta ani neopakuje (pokyn majiteľa 14. 12.). */}
          {restLists.length > 0 ? (
            <HGroup
              title={heroList || liveList ? t("home.nextTrips") : t("home.shopping")}
              sub={waiting.length - (heroList ? 1 : 0) > restLists.length ? t("home.nearest", { n: restLists.length }) : tn("hub.trips", restLists.length)}
              link={t("home.allCount", { n: open.length })}
              onLink={() => navigate("/lists")}
            >
              <div className="gl-next">
                {restLists.map((l) => (
                  <NextRow
                    list={l}
                    g={g}
                    open={stats.data?.get(l.id)?.open ?? 0}
                    plans={pendingPlans.filter((p) => p.list_id === l.id)}
                    fresh={freshList === l ? 1 : undefined}
                    onMenu={setMenuFor}
                    key={freshList === l && fresh ? `${l.id}-${fresh.at}` : l.id}
                  />
                ))}
              </div>
            </HGroup>
          ) : (
            !heroList &&
            !liveList &&
            !firstDay && (
              <HGroup title={t("home.shopping")}>
                <HList>
                  <HRow
                    g={g}
                    lead={<span className="th ic"><I n="basket" /></span>}
                    title={t("home.noList")}
                    sub={t("home.noListSub")}
                    onClick={() => setNewOpen(true)}
                    action={
                      <Btn cls="soft sm">
                        <I n="plus" w="bold" />
                        {t("home.new")}
                      </Btn>
                    }
                  />
                </HList>
              </HGroup>
            )
          )}

          {/* Staršie chýbajúce bločky: pokojný riadok za nákupmi – podrobnosti a akcie sú v paneli po ťuknutí. */}
          {olderMissing.length > 0 && (
            <HRow
              key={freshMissing ? `miss-${fresh!.at}` : "miss"}
              cls="hmiss"
              fresh={freshMissing ? 1 : undefined}
              g={g}
              warn
              lead={
                <span className="th ic mtodo-i">
                  <I n="receipt" />
                  <b>{olderMissing.length}</b>
                </span>
              }
              title={olderMissing.length === 1 ? t("home.missingTitle") : tn("home.missingMany", olderMissing.length)}
              sub={olderMissing.length === 1 ? `${olderMissing[0]!.name} · ${relDay(olderMissing[0]!.completed_at!)}` : t("home.missingManySub", { name: olderMissing[0]!.name, day: relDay(olderMissing[0]!.completed_at!) })}
              onClick={() => setMissOpen(true)}
              label={t("home.missingSheetAria", { n: olderMissing.length })}
              action={<Chev />}
            />
          )}
      </MkHeader>
      <div className="tab-space" />
      <PlanActions planId={planOpen} onClose={() => setPlanOpen(null)} />
      <PlanSheet open={!!planDay} day={planDay} onClose={() => setPlanDay(null)} />
      {sugMon && (
        <SuggestSheet open={!!suggest} onClose={() => setSuggest(null)} monday={sugMon} onDone={(mon) => navigate(`/recipes?t=plan${mon === week.monday ? "" : "&w=1"}`, { state: { split: true } })} />
      )}
      {/* Podržanie prsta na nákupe = rovnaké možnosti ako na karte Nákupy (premenovať, obchod, zmazať s Vrátiť). */}
      <ListMenuSheet list={menuFor} onClose={() => setMenuFor(null)} />
      <NewListSheet
        open={newOpen}
        onClose={() => setNewOpen(false)}
        householdId={household.id}
        householdName={household.name}
        lists={lists.data ?? []}
        onCreated={(id) => navigate(`/lists/${id}`)}
      />
    </div>
  );
}

/** Spustí nákup zoznamu (alebo otvorí už prebiehajúci) – hlavná akcia karty najbližšieho nákupu. */
function useGoShop(list: ShoppingList, going: boolean) {
  const navigate = useNavigate();
  const toast = useToast();
  const start = useStartShopping(list.id);
  async function go() {
    if (going) return navigate(`/lists/${list.id}`);
    try {
      await start.mutateAsync();
      navigate(`/lists/${list.id}`);
    } catch (err) {
      toast.show(errorMessage(err), "error");
    }
  }
  return { go, pending: start.isPending };
}

/** Počet položiek a odhad ceny zoznamu (~4 €, ak sú ceny známe). */
function useListMeta(list: ShoppingList, open: number) {
  const { household } = useHousehold();
  const est = useListEstimate(household.id, list, open > 0);
  return { items: tn("shop.itemCount", open), price: estLabel(est), partial: !!est?.priced && est.priced < est.n };
}

/** Prvé číslo vety výrazne („~32 €“ za 7 zo 14 položiek). */
function LeadNumber({ text }: { text: string }) {
  const m = /^(~?\d[\d\s]*(?:€)?)(.*)$/.exec(text);
  return m ? (
    <span>
      <b>{m[1]!.trim()}</b> {m[2]!.trim()}
    </span>
  ) : (
    <span>{text}</span>
  );
}

/**
 * Najbližší nákup – hlavná karta Domova: kedy, na čo sa nakupuje, fotky receptov, odhad ceny a jediná hlavná akcia
 * obrazovky (Nakupovať). Ťuk na kartu otvorí zoznam, podržanie jeho možnosti.
 */
function NextHero({ list, open, going, plans, fresh, onMenu }: { list: ShoppingList; open: number; going: boolean; plans: RecipePlan[]; fresh?: number; onMenu: (l: ShoppingList) => void }) {
  const navigate = useNavigate();
  const { household } = useHousehold();
  const recipes = useRecipes(household.id, { defer: true });
  const hold = useHold(() => onMenu(list));
  const { go, pending } = useGoShop(list, going);
  const meta = useListMeta(list, open);
  const trip = useTrip(list, plans, { enabled: open > 0 });
  // Fotky len pri receptoch vypísaných na karte (pri jednom recepte je recept už v nadpise).
  const shown = [...new Map(plans.map((p) => [p.recipe_key, p])).values()].filter(() => trip.recipes.length > 0);
  return (
    <div
      className={`hhero has-hit${fresh ? " hhl" : ""}`}
      style={fresh ? ({ "--hd": `${(fresh - 1) * 420}ms` } as React.CSSProperties) : undefined}
      ref={freshRef(fresh)}
      {...hold}
    >
      <button type="button" className="hit" aria-label={t("home.listAria", { name: trip.generic ? tripText(trip) : list.name })} onClick={() => navigate(`/lists/${list.id}`)} />
      <i className="gl-basket" aria-hidden="true" />
      <div className="hhero-top">
        <div className="grow">
          <span className="hhero-k">
            <I n="clock" w="bold" />
            {list.planned_for && list.planned_for < isoDay(new Date()) ? t("home.lateShop") : t("home.nextShop")} · {list.planned_for ? relDay(list.planned_for) : t("trip.noDay")}
          </span>
          <b className="hhero-t">
            {fresh ? <span className="hnew">{t("home.freshTag")}</span> : null}
            <TripName trip={trip} />
          </b>
        </div>
      </div>
      {shown.length > 0 && (
        <div className="hhero-m">
          {shown.slice(0, 3).map((p) => {
            const a = art(recipes.find(p.recipe_key) ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
            return (
              <span key={p.recipe_key} className="gl-rl">
                {a.pic ? <i className={`gl-ph pic-${a.pic}`} aria-hidden="true" /> : <span className="gl-ph em-only" aria-hidden="true"><E k={a.e} /></span>}
                <b>{shortDish(p.recipe_name)}</b>
              </span>
            );
          })}
        </div>
      )}
      {open > 0 && (
        <div className="gl-sum">
          <LeadNumber text={meta.price || meta.items} />
        </div>
      )}
      {open > 0 && (
        <Btn cls="hcta" onClick={stopThen(go)} disabled={pending}>
          <I n={going ? "play" : "basket"} />
          {going ? t("home.continue") : t("home.goShop")}
        </Btn>
      )}
    </div>
  );
}

/**
 * Ďalší nákup na Domove – riadok v zoskupenej karte so šípkou (nákup sa začne v zozname).
 * Ikona: logo obchodu, inak košík (nie písmeno – vyzeralo ako avatar človeka).
 * Názov a recepty pod ním: useTrip („Nákup na 2 recepty + položky navyše“, recepty pod sebou).
 */
function NextRow({ list, g, open, plans, fresh, onMenu }: { list: ShoppingList; g: boolean; open: number; plans: RecipePlan[]; fresh?: number; onMenu: (l: ShoppingList) => void }) {
  const navigate = useNavigate();
  const hold = useHold(() => onMenu(list));
  const meta = useListMeta(list, open);
  const day = list.planned_for ? relDay(list.planned_for) : t("trip.noDay");
  // Čiastočný odhad už počet položiek hovorí („~18 € za 3 z 5 položiek“) – druhýkrát sa neopakuje.
  const sub = cap([day, meta.partial ? null : meta.items, meta.price].filter(Boolean).join(" · "));
  const trip = useTrip(list, plans, { enabled: open > 0 });
  return (
    <HRow
      g={g}
      lead={<DayTile day={list.planned_for} />}
      onClick={() => navigate(`/lists/${list.id}`)}
      hold={hold}
      fresh={fresh}
      label={t("home.listAria", { name: trip.generic ? tripText(trip) : list.name })}
      title={<TripName trip={trip} />}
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
      action={<Chev />}
    />
  );
}

