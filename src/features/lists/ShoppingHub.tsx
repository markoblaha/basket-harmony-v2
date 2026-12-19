import { ShopAction } from "./ShopAction";
import { ActionBar } from "@/components/ActionBar";
import { Fragment, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import { ErrorState, Skeleton } from "@/components/ui";
import { useLongPress, type Person } from "@/components/kit";
import { E, I, IB, MkHeader } from "@/mockup/ui";
import { HelpBtn } from "@/features/help/Help";
import { Avatars, StoreTile, listStoreKey, recipeArt, storeName } from "@/mockup/kit";
import { useTheme } from "@/theme/ThemeProvider";
import { useToast } from "@/components/toast";
import { useUserId } from "@/features/auth/AuthProvider";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useProfiles } from "@/features/household/api";
import { errorMessage } from "@/lib/errors";
import { shortName } from "@/lib/shortName";
import { t, tn, type Key } from "@/i18n";
import { estLabel, useListEstimates, type Totals } from "./estimate";
import { useRecipePlans, type RecipePlan } from "@/features/recipes/api";
import {
  useHubSessions,
  useListStats,
  useLists,
  useMergeLists,
  useStartShopping,
  useUnmergeLists,
  useUpdateList,
  type ListStats,
  type Session,
  type ShoppingList,
} from "./api";
import { dayLabel, isoDay } from "./dates";
import { DayTile } from "./DayTile";
import { ListMenuSheet } from "./ListMenuSheet";
import { TripName, tripText, useTrip } from "./TripTitle";
import { compareTrips, TRIP_BUCKETS, tripBucket } from "./tripOrder";
import { LiveShopCard } from "./LiveShopCard";
import { NewListSheet } from "./NewListSheet";
import { useSetting } from "@/lib/settings";

/**
 * Nákupy – prehľad zoznamov (variant A, pokyn majiteľa 10. 12. 2026; štýly src/styles/hub.css):
 * prebiehajúci nákup hore, potom skupiny Dnes · Tento týždeň · Zmeškané · Neskôr s hlavičkou „DNES · 2 nákupy · ~11 €“.
 * Karta: dlaždica dňa, názov (recept alebo vlastný), prvé položky („Cibuľa, Cesnak, Jablká +2“), obchod s ľuďmi,
 * ktorí zoznam založili a dopĺňali, počet a odhad; pod tým všetky recepty, na ktoré sa nakupuje.
 * Košík (začať nákup) len pri nákupoch na dnes, ostatné majú šípku. Zmeškaný nákup má „Mešká 2 dni“ a tlačidlo Na dnes (Vrátiť).
 * Viac zoznamov do toho istého obchodu na ten istý deň → ponuka Spojiť (merge_lists, Vrátiť = unmerge_lists).
 * Podržanie karty otvorí možnosti zoznamu, nový zoznam je v hlavičke a pod zoznamami.
 */
export function ShoppingHub() {
  const { household } = useHousehold();
  const me = useUserId();
  const navigate = useNavigate();
  const toast = useToast();
  const lists = useLists(household.id);
  const stats = useListStats(household.id);
  const sessions = useHubSessions(household.id);
  const names = useProfiles().data;
  const update = useUpdateList(household.id);
  const merge = useMergeLists(household.id);
  const unmerge = useUnmergeLists(household.id);
  const [showEstimate] = useSetting("estimate");
  const [params, setParams] = useSearchParams();
  // „Nový zoznam“ z iných obrazoviek (prepínač zoznamov) otvorí panel rovno tu.
  const [creating, setCreating] = useState(() => params.get("novy") === "1");
  // Nový zoznam (z receptov: navigate("/", { state: { highlight: id } }) alebo /?zvyraznit=<id>)
  // sa krátko rozsvieti so štítkom „Nový“ – ako v prototype N1.
  const location = useLocation();
  const highlight = (location.state as { highlight?: string } | null)?.highlight ?? params.get("zvyraznit");
  const [fresh, setFresh] = useState<{ id: string; at: number } | null>(null);
  useEffect(() => {
    if (!highlight) return;
    setFresh({ id: highlight, at: Date.now() });
    // Aby sa pri návrate späť zoznam nerozsvietil znova.
    if (location.state) navigate(location.pathname, { replace: true, state: null });
  }, [highlight, location.key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (params.has("novy") || params.has("zvyraznit")) setParams({}, { replace: true });
  }, [params, setParams]);
  const plans = useRecipePlans(household.id);
  const g = useTheme().style === "glass";
  const [actionsFor, setActionsFor] = useState<ShoppingList | null>(null);
  const [showEmpty, setShowEmpty] = useState(false);
  const [skipped, setSkipped] = useState<string[]>(readSkipped);

  const people: Person[] = useMemo(() => {
    const all = names ? [...names.entries()].map(([id, name]) => ({ id, name })) : [];
    return all.sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : 0));
  }, [names, me]);

  const { open, history } = useMemo(() => {
    const all = lists.data ?? [];
    const open = all
      .filter((l) => !l.completed_at)
      .sort((a, b) => compareTrips(a, b));
    const history = all.filter((l) => l.completed_at);
    return { open, history };
  }, [lists.data]);

  const sessionByList = new Map((sessions.data ?? []).map((s) => [s.list_id, s]));
  // Prebiehajúce nákupy majú vlastnú sekciu navrchu a v skupinách podľa dňa sa neopakujú.
  const lives = (sessions.data ?? []).filter((s) => open.some((l) => l.id === s.list_id));
  const liveIds = new Set(lives.map((s) => s.list_id));
  const missing = history.filter((l) => l.receipt_state === "LATER").length;
  const nameOf = (id: string) => names?.get(id) ?? t("done.memberFallback");
  const openOf = (l: ShoppingList) => stats.data?.get(l.id)?.open ?? 0;
  // Recepty, na ktoré sa nakupuje (čakajú na uvarenie) – všetky, koľko ich v zozname je.
  const plansOf = (listId: string) => (plans.data ?? []).filter((p) => p.list_id === listId && p.status === "PENDING");

  // Skupiny podľa dňa nákupu: Dnes · Tento týždeň · Zmeškané (najnovšie hore) · Neskôr a bez dňa · prázdne zbalené na konci.
  // Poradie aj skupiny podľa dňa sú spoločné s Domovom (tripOrder.ts).
  const today = isoDay(new Date());
  const isEmpty = (l: ShoppingList) => !sessionByList.get(l.id) && stats.data?.get(l.id)?.open === 0;
  const bucket = (l: ShoppingList) => (sessionByList.get(l.id) ? "today" : isEmpty(l) ? "empty" : tripBucket(l.planned_for));
  const groups: [string, ShoppingList[]][] = ([...TRIP_BUCKETS, "empty"] as const).map((k) => [k, open.filter((l) => !liveIds.has(l.id) && bucket(l) === k)]);

  // Odhady všetkých kariet naraz – karta aj súčet skupiny počítajú z tých istých položiek.
  const priced = open.filter((l) => !liveIds.has(l.id) && openOf(l) > 0);
  const featured = sessions.isSuccess && !lives.length ? priced[0] : undefined;
  const ests = useListEstimates(household.id, priced, showEstimate);
  // súčet skupiny nesie aj pokrytie (koľko položiek má cenu) – čiastočný súčet sa netvári ako celý
  const sumOf = (ls: ShoppingList[]) => {
    const s = { v: 0, priced: 0, n: 0 };
    for (const l of ls) {
      const e = ests.get(l.id);
      if (e) {
        s.v += e.v;
        s.priced += e.priced;
        s.n += e.n;
      }
    }
    return showEstimate && s.priced ? s : null;
  };

  // Viac zoznamov do toho istého obchodu na ten istý deň (rovnaké súkromie, s položkami) → ponuka Spojiť.
  const mergeSets = useMemo(() => {
    const by = new Map<string, ShoppingList[]>();
    for (const l of open) {
      const sk = listStoreKey(l);
      if (!sk || !l.planned_for || liveIds.has(l.id) || openOf(l) === 0) continue;
      const k = `${sk}|${l.planned_for}|${l.is_private ? 1 : 0}`;
      by.set(k, [...(by.get(k) ?? []), l]);
    }
    return [...by.values()].filter((v) => v.length > 1 && !skipped.includes(setKey(v)));
  }, [open, stats.data, sessions.data, skipped]); // eslint-disable-line react-hooks/exhaustive-deps

  const fail = (err: unknown) => toast.show(errorMessage(err), "error");

  function doMerge(set: ShoppingList[]) {
    // Ostane zoznam s najviac položkami (pri zhode starší) – ostatné sa doň presunú.
    const target = [...set].sort((a, b) => openOf(b) - openOf(a) || a.created_at.localeCompare(b.created_at))[0]!;
    const sources = set.filter((l) => l.id !== target.id).map((l) => l.id);
    merge.mutate(
      { target: target.id, sources },
      {
        onSuccess: (undo) => {
          setFresh({ id: target.id, at: Date.now() });
          toast.show(t("hub.merged"), "info", { undo: () => unmerge.mutate({ target: target.id, undo }, { onError: fail }) });
        },
        onError: fail,
      },
    );
  }
  function skipMerge(set: ShoppingList[]) {
    const next = [...skipped, setKey(set)].slice(-30);
    setSkipped(next);
    try {
      localStorage.setItem(SKIP_KEY, JSON.stringify(next));
    } catch {
      /* bez úložiska sa ponuka pri ďalšom otvorení ukáže znova */
    }
  }
  function toToday(l: ShoppingList, title: string) {
    const old = l.planned_for;
    update.mutate(
      { id: l.id, patch: { planned_for: today } },
      {
        onSuccess: () => toast.show(t("hub.movedToday", { name: title }), "info", { undo: () => update.mutate({ id: l.id, patch: { planned_for: old } }, { onError: fail }) }),
        onError: fail,
      },
    );
  }

  const card = (l: ShoppingList) => (
    <ListCard
      key={fresh?.id === l.id ? `${l.id}-${fresh.at}` : l.id}
      list={l}
      featured={featured === l}
      g={g}
      stats={stats.data?.get(l.id)}
      est={showEstimate ? ests.get(l.id) : undefined}
      session={sessionByList.get(l.id)}
      people={participants(l, stats.data?.get(l.id)?.adders ?? [], people)}
      plans={plansOf(l.id)}
      fresh={fresh?.id === l.id && Date.now() - fresh.at < 7000}
      onActions={() => setActionsFor(l)}
      onToday={toToday}
    />
  );

  if (lists.isPending) return <Skeleton kind="page" />;
  if (lists.isError) return <ErrorState error={errorMessage(lists.error)} onRetry={() => lists.refetch()} />;

  return (
    <div className="stack">
      <MkHeader title={t("nav.shopping")} subtitle={tn("home.openCount", open.length)} right={<HelpBtn screen="lists" />}>
        {lives.length > 0 && (
          <>
            <div className="hub-h">
              <b>{t("live.section")}</b>
            </div>
            {lives.map((s) => (
              <LiveShopCard key={s.id} session={s} list={open.find((l) => l.id === s.list_id)!} g={g} mine={s.shopper_id === me} shopper={shortName(nameOf(s.shopper_id))} />
            ))}
          </>
        )}
        {groups.map(([key, items]) => {
          if (!items.length) return null;
          if (key === "empty")
            return (
              <Fragment key={key}>
                <button type="button" className="hub-h tap" onClick={() => setShowEmpty((v) => !v)} aria-expanded={showEmpty}>
                  <b>{tn("hub.gEmpty", items.length)}</b>
                  <I n={showEmpty ? "caret-up" : "caret-down"} w="bold" cls="chev" />
                </button>
                {showEmpty && items.map(card)}
              </Fragment>
            );
          const sum = sumOf(items);
          const sets = mergeSets.filter((s) => s.every((l) => items.includes(l)));
          return (
            <Fragment key={key}>
              <h2 className="hub-h">
                <b>{t(`hub.g.${key}` as Key)}</b>
                <span>
                  {tn("hub.trips", items.length)}
                  {sum != null ? ` · ${estLabel(sum)}` : ""}
                </span>
              </h2>
              {items.map(card)}
              {sets.map((s) => (
                <MergeHint key={setKey(s)} lists={s} g={g} busy={merge.isPending} onMerge={() => doMerge(s)} onSkip={() => skipMerge(s)} />
              ))}
            </Fragment>
          );
        })}
        {history.length > 0 && (
          <button type="button" className={`card row-card tapc histrow${g ? " glass2" : ""}`} onClick={() => navigate("/history")}>
            <span className="th ic">
              <I n="clock-counter-clockwise" />
            </span>
            <div className="grow">
              <div className="t1">{t("ls.history")}</div>
              <div className="meta">
                {tn("ls.historyCount", history.length)}
                {missing ? ` · ${tn("ls.historyMissing", missing)}` : ""}
              </div>
            </div>
            <I n="caret-right" w="bold" cls="chev" />
          </button>
        )}
      </MkHeader>
      {featured ? (
        <ShopAction key={featured.id} list={featured} secondary={<IB n="plus" label={t("ls.newList")} onClick={() => setCreating(true)} />} />
      ) : (
        <ActionBar icon="plus" label={t("ls.newList")} onClick={() => setCreating(true)} />
      )}
      <div className="tab-space" />

      <NewListSheet
        open={creating}
        onClose={() => setCreating(false)}
        householdId={household.id}
        householdName={household.name}
        lists={lists.data ?? []}
        onCreated={(id) => navigate(`/lists/${id}`)}
      />
      <ListMenuSheet list={actionsFor} onClose={() => setActionsFor(null)} />
    </div>
  );
}

/** Odmietnuté ponuky Spojiť (na zariadení) – rovnaká skupina zoznamov sa už neponúkne. */
const SKIP_KEY = "bh.mergeSkip";
const setKey = (ls: ShoppingList[]) => ls.map((l) => l.id).sort().join("+");
function readSkipped(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(SKIP_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Názov zoznamu bez obchodu na začiatku („Lidl · Víkend“ → „Víkend“); samotný obchod („Lidl“) ostane. */
function withoutStore(name: string, store: string | null): string {
  if (!store) return name;
  const n = name.trim();
  const low = n.toLowerCase();
  const s = store.toLowerCase();
  if (low.startsWith(`${s} · `)) return n.slice(store.length + 3).trim() || n;
  return n;
}

/** Karta zoznamu (variant A): deň, názov, náhľad položiek, obchod s ľuďmi, počet a odhad, recepty; zmeškaný = presun na dnes. */
function ListCard({
  list,
  featured,
  g,
  stats,
  est,
  session,
  people,
  plans,
  fresh,
  onActions,
  onToday,
}: {
  list: ShoppingList;
  featured: boolean;
  g: boolean;
  stats?: ListStats;
  est?: Totals;
  session?: Session;
  people: Person[];
  plans: RecipePlan[];
  fresh: boolean;
  onActions: () => void;
  onToday: (l: ShoppingList, title: string) => void;
}) {
  const navigate = useNavigate();
  const toast = useToast();
  const me = useUserId();
  const start = useStartShopping(list.id);
  const sk = listStoreKey(list);
  const store = storeName(sk);
  const trip = useTrip(list, plans, { name: withoutStore(list.name, store), enabled: (stats?.open ?? 0) > 0 });
  const showStore = !!store && trip.title.trim().toLowerCase() !== store.toLowerCase();
  const open = stats?.open ?? 0;
  const lp = useLongPress({ onTap: () => navigate(`/lists/${list.id}`), onLong: onActions });
  const going = !!session && session.shopper_id === me;
  const todayIso = isoDay(new Date());
  const isToday = list.planned_for === todayIso;
  const lateDays = list.planned_for && list.planned_for < todayIso ? Math.round((new Date(`${todayIso}T00:00:00`).getTime() - new Date(`${list.planned_for}T00:00:00`).getTime()) / 86_400_000) : 0;
  const preview = (stats?.preview ?? []).slice(0, 3);
  const more = open - preview.length;
  const stop = { onPointerDown: (e: React.PointerEvent) => e.stopPropagation(), onPointerUp: (e: React.PointerEvent) => e.stopPropagation() };

  async function go() {
    if (session) {
      navigate(`/lists/${list.id}`);
      return;
    }
    try {
      await start.mutateAsync();
      navigate(`/lists/${list.id}`);
    } catch (err) {
      toast.show(errorMessage(err), "error");
    }
  }

  // Pre čítačku celá karta jednou vetou (deň je v dlaždici skrytý).
  const aria = [tripText(trip), list.planned_for ? dayLabel(list.planned_for) : t("trip.noDay"), lateDays > 0 ? tn("hub.late", lateDays) : null, store, tn("shop.itemCount", open)].filter(Boolean).join(", ");

  return (
    <div
      className={`card lcard lca tapc has-hit${featured ? " featured" : ""}${g ? " glass2" : ""}${fresh ? " lhl" : ""}${session ? " lv-card" : ""}${lateDays ? " late" : ""}`}
      {...lp}
      ref={fresh ? (n) => void (n && setTimeout(() => n.scrollIntoView({ block: "center", behavior: "smooth" }), 450)) : undefined}
    >
      {/* Tlačidlo cez celú kartu pre klávesnicu a čítačku (audit A11Y-001). Ťuk a dlhé podržanie rieši karta (lp),
          preto tu len aktivácia bez ukazovateľa (Enter, medzerník, čítačka: detail === 0) – inak by sa otvorilo dvakrát. */}
      <button
        type="button"
        className="hit"
        aria-label={t("ls.openListAria", { name: aria })}
        onClick={(e) => {
          if (e.detail === 0) navigate(`/lists/${list.id}`);
        }}
      />
      <div className="lca-r">
        <DayTile day={list.planned_for} />
        <div className="grow">
          <div className="lca-t">
            <TripName trip={trip} />
          </div>
          <div className="lca-p">
            {open > 0 ? (
              <>
                {preview.join(", ")}
                {more > 0 && <em> {t("hub.more", { n: more })}</em>}
              </>
            ) : stats?.bought ? (
              t("ls.allBought")
            ) : (
              t("ls.stillEmpty")
            )}
          </div>
          <div className="lca-m">
            {showStore && (
              <span className="lca-st">
                <StoreTile k={sk} n={store!} s={18} />
                {store}
              </span>
            )}
            {list.is_private ? (
              <span className="prv" role="img" aria-label={t("trip.onlyMe")}>
                <I n="lock-simple" />
              </span>
            ) : (
              <span role="img" aria-label={t("hub.people", { names: people.map((p) => p.name).join(", ") })}>
                <Avatars people={people.slice(0, 3)} sm />
              </span>
            )}
            <span className="lca-c">
              {list.planned_time ? `${list.planned_time.slice(0, 5)} · ` : ""}
              {tn("shop.itemCount", open)}
              {est?.priced ? ` · ${estLabel(est)}` : ""}
            </span>
          </div>
        </div>
        {(isToday && open > 0 && !featured) || session ? (
          <button
            type="button"
            className={`lgo${going || session ? " going" : ""}`}
            disabled={start.isPending}
            {...stop}
            onClick={(e) => {
              e.stopPropagation();
              void go();
            }}
            aria-label={session ? t("ls.openShopAria", { name: trip.generic ? tripText(trip) : list.name }) : t("ls.startShopAria", { name: trip.generic ? tripText(trip) : list.name })}
          >
            <I n={session ? "play" : "basket"} w="fill" />
          </button>
        ) : lateDays > 0 ? (
          // Zmeškaný nákup: namiesto šípky malé tlačidlo „Na dnes“ (Vrátiť v hláške).
          <button
            type="button"
            className="lca-today"
            {...stop}
            onClick={(e) => {
              e.stopPropagation();
              onToday(list, trip.title);
            }}
            aria-label={t("hub.toTodayAria", { name: trip.title })}
          >
            {t("hub.toToday")}
          </button>
        ) : (
          <I n="caret-right" w="bold" cls="chev" />
        )}
      </div>
      {trip.recipes.length > 0 && (
        <div className="lrec lca-rec">
          {trip.recipes.map((name) => {
            const art = recipeArt("", name);
            return (
              <span key={name} className="rch">
                <E k={art.e} s={18} />
                <span>{name}</span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Ponuka spojiť zoznamy do toho istého obchodu na ten istý deň (pod ich kartami). */
function MergeHint({ lists, g, busy, onMerge, onSkip }: { lists: ShoppingList[]; g: boolean; busy: boolean; onMerge: () => void; onSkip: () => void }) {
  const store = storeName(listStoreKey(lists[0]!)) ?? "";
  const day = lists[0]!.planned_for ? dayLabel(lists[0]!.planned_for) : "";
  return (
    <div className={`lmerge${g ? " glass2" : ""}`} role="group" aria-label={t("hub.merge.sub")}>
      <I n="link" w="bold" cls="lmerge-i" />
      <span className="grow">
        <b>{t("hub.merge.title", { store, day, count: tn("hub.merge.count", lists.length) })}</b>
        <small>{t("hub.merge.sub")}</small>
      </span>
      <button type="button" className="lmerge-go" disabled={busy} onClick={onMerge}>
        {t("hub.merge.go")}
      </button>
      <button type="button" className="lmerge-x" onClick={onSkip} aria-label={t("hub.merge.skip")}>
        <I n="x" w="bold" />
      </button>
    </div>
  );
}

/** Ľudia na karte: kto zoznam založil a kto doň pridal položky (zakladateľ prvý). */
function participants(list: ShoppingList, adders: string[], people: Person[]): Person[] {
  const ids = [...new Set([list.created_by, ...adders].filter((x): x is string => !!x))];
  const found = ids.map((id) => people.find((p) => p.id === id)).filter((p): p is Person => !!p);
  return found.length ? found : people.slice(0, 1);
}
