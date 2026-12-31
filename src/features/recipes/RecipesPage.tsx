/**
 * Recepty – prenesené z mockupu 1:1 (prototyp/src/cookbook.jsx Recipes): Kniha receptov (hľadanie, kategórie,
 * rýchly výber, odporúčané, zdroje), Moje (pridať vlastný, obľúbené, pridané vami, naposledy varené)
 * a Plán týždňa (7 dní; chýbajúce suroviny jedným ťuknutím do nákupu).
 */
import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useListTitle } from "@/features/lists/useListTitle";
import { useListEntries } from "./useListEntries";
import { useProducts } from "@/features/analytics/api";
import { useLists } from "@/features/lists/api";
import { dayLabel, isoDay } from "@/features/lists/dates";
import { shortDish } from "@/lib/dishName";
import { errorMessage } from "@/lib/errors";
import { formatDateTime, formatNumber, t, tn, type Key } from "@/i18n";
import { useTheme } from "@/theme/ThemeProvider";
import { E, I, MkHeader, Seg, Tray } from "@/mockup/ui";
import { useHelpFor } from "@/features/help/Help";
import { Btn } from "@/mockup/kit";
import { Skeleton } from "@/components/ui";
import { useFavorites, usePlanRecipes, useRecipePlans, useRecipes } from "./api";
import { VoiceSearch } from "./common";
import { ImportSheet, type RecipeSource } from "./ImportSheet";
import { dayNutrition, interpretQuery, matchesFilters, matchesTerms, recipeTime, recommendations, titleHits, mergeIngredients } from "./logic";
import { EMPTY, activeCount, passes, sortRecipes, useRecipeFilter, type RFilter } from "./filter";
import { RecipeSearchBar } from "./RecipeFilter";
import { MIN_SHOW } from "./catalog";
import { RCATS, RCOLS, RCard, art, clearOnce, homeOf, isCheap, recipeRows, useRecipeFacts } from "./mk";
import { PlanSheet } from "./sheets";
import { SplitSheet, planDays, useSplit, type PlannedMeal } from "./SplitSheet";
import { mealRank, type Meal } from "./split";
import { useSettings } from "@/lib/settings";
import { PlanActions, planDayText, planSortKey } from "./PlanActions";
import type { Recipe } from "./types";

type Tab = "discover" | "mine" | "plan";

/** Počet výsledkov hľadania na jednu stránku (ďalšie cez „Ďalšie recepty“). */
const PAGE = 12;

/** Najkrajšie fotky z knihy pre kartu Ochutnávača (vybrané ručne 30. 11.: jednotný štýl, bez nápisov a log). */
const TASTE_PICKS = [
  "sosovicova_polievka_s_kurkumou_zazvorom",
  "pad_thai_nudle",
  "cucoriedkovy_cheesecake_panvicky",
  "pecene_vykostene_kurca_so_zemlovou_plnkou",
  "krevetovy_salat_s_mangem_a_avokadem",
  "hovadzia_nozina_na_cesnaku_s_pucenymi_zemiak",
  "tvarohovy_cheesecake_jahody",
  "torta_red_velvet",
];

/** Náhodné číslo pre zamiešanie kariet; stredová karta sa nezopakuje dvakrát po sebe (pamätá sa v tejto relácii). */
function tasteSeed(): number {
  let last = -1;
  try {
    last = Number(sessionStorage.getItem("bh.tasteFirst") ?? -1);
  } catch {
    /* bez úložiska stačí náhoda */
  }
  let seed = Math.floor(Math.random() * 1e9);
  if (seed % TASTE_PICKS.length === last) seed += 1;
  try {
    sessionStorage.setItem("bh.tasteFirst", String(seed % TASTE_PICKS.length));
  } catch {
    /* */
  }
  return seed;
}

/** Zamiešanie podľa čísla: prvá položka = seed mod dĺžka, zvyšok premiešaný jednoduchým generátorom. */
function shuffleFrom<T>(items: T[], seed: number): T[] {
  if (!items.length) return items;
  const first = items[seed % items.length]!;
  const rest = items.filter((x) => x !== first);
  let x = seed || 1;
  for (let i = rest.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [rest[i], rest[j]] = [rest[j]!, rest[i]!];
  }
  return [first, ...rest];
}

export function RecipesPage() {
  const { household } = useHousehold();
  useHelpFor("recipes");
  const navigate = useNavigate();
  const toast = useToast();
  const g = useTheme().style === "glass";
  const [params, setParams] = useSearchParams();
  const sec = (params.get("t") as Tab | null) ?? "discover";
  const setSec = (v: Tab) => setParams(v === "discover" ? {} : { t: v }, { replace: true });
  const recipes = useRecipes(household.id);
  // Karta Ochutnávača: ručne vybrané najkrajšie fotky z knihy (TASTE_PICKS). Pri každom otvorení stránky sa zamiešajú –
  // na kartách je zakaždým iný výber a stredová karta sa neopakuje (len vzhľad, ťuk otvorí Ochutnávač).
  const [seed] = useState(() => tasteSeed());
  const shots = useMemo(() => {
    const picked = TASTE_PICKS.map((id) => recipes.find(id)).filter((r): r is NonNullable<typeof r> => !!r?.book?.photos);
    const rest = recipes.catalog.filter((r) => r.book?.photos && !picked.includes(r));
    const pool = [...picked, ...rest].slice(0, TASTE_PICKS.length);
    return shuffleFrom(pool, seed).slice(0, 5).map((r) => ({ id: r.id, big: art(r).big! }));
  }, [recipes.catalog, recipes.find, seed]);
  const favs = useFavorites(household.id).data ?? new Set<string>();
  const plans = useRecipePlans(household.id).data ?? [];
  const lists = useLists(household.id).data ?? [];
  const listName = useListTitle(household.id);
  const products = useProducts(household.id).data;
  const planRecipes = usePlanRecipes(household.id);
  const settings = useSettings();
  const { facts, est, isHome } = useRecipeFacts(household.id, recipes.all, recipes.find);
  const [q, setQ] = useState(() => params.get("q") ?? "");
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const [more, setMore] = useState(0);
  const [voice, setVoice] = useState(false);
  const [importing, setImporting] = useState<RecipeSource | null>(null);
  const [planDay, setPlanDay] = useState<string | null>(null);
  // panel akcií naplánovaného receptu
  const [planOpen, setPlanOpen] = useState<string | null>(null);

  const open = (r: Recipe, list: Recipe[]) => navigate(`/recipes/r/${encodeURIComponent(r.id)}`, { state: { ids: list.map((x) => x.id) } });
  const card = (r: Recipe, list: Recipe[], wide?: boolean) => <RCard key={r.id} r={r} wide={wide} fav={favs.has(r.id)} fact={facts.get(r.id)} onOpen={() => open(r, list)} />;

  // Hľadanie v knihe: „niečo rýchle s kuracím“ → filtre + slová. Appka si recepty nevymýšľa.
  // Filter receptov (bod 13) platí aj tu: so zapnutým filtrom sa namiesto knihy ukážu recepty, ktoré mu vyhovujú.
  const [rf, setRf] = useRecipeFilter();
  const filtering = activeCount(rf) > 0;
  const q0 = useMemo(() => {
    const { terms, filters } = interpretQuery(query);
    const pool = query.trim() ? recipes.all.filter((r) => matchesFilters(r, filters) && matchesTerms(r, terms)) : recipes.all;
    return { terms, filters, pool };
  }, [query, recipes.all]);
  const results = useMemo(() => {
    if (!query.trim() && !filtering) return null;
    const { terms, filters, pool } = q0;
    const strong = sortRecipes(pool.filter((r) => passes(r, rf)), rf.sort, (r) => facts.peek(r.id), query.trim() ? (r) => titleHits(r, terms) : undefined);
    if (strong.length || !query.trim()) return { miss: false, list: strong.slice(0, PAGE + more * PAGE), total: strong.length };
    const loose = recipes.all.filter((r) => matchesFilters(r, filters) || terms.some((w) => matchesTerms(r, [w])));
    return { miss: true, list: loose.slice(0, 4), total: loose.length };
  }, [q0, query, filtering, rf, more, recipes.all, facts]);
  const filterCount = (f: RFilter) => q0.pool.filter((r) => passes(r, f)).length;
  const backToBook = () => {
    setQ("");
    run("");
    setRf(EMPTY);
  };
  const run = (v: string) => {
    setQuery(v.trim());
    setMore(0);
  };
  // Hľadá už počas písania (krátko po poslednom písmene), nielen po stlačení „Hľadať“.
  useEffect(() => {
    if (q.trim() === query) return;
    const id = window.setTimeout(() => run(q.trim().length >= 2 ? q : ""), 350);
    return () => window.clearTimeout(id);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  // Plán týždňa
  const today = new Date();
  // Na deň môže byť viac jedál (raňajky, obed, večera…); recept, ktorý sa v knihe nenašiel, ostáva v pláne pod svojím názvom.
  const days = planDays(today).map((x) => ({
    ...x,
    meals: plans
      .filter((p) => p.status === "PENDING" && p.planned_on === x.k)
      .sort((a, b) => mealRank(a.meal) - mealRank(b.meal) || a.created_at.localeCompare(b.created_at))
      .map((p) => ({ p, r: recipes.find(p.recipe_key) })),
  }));
  const target = lists
    .filter((l) => !l.completed_at)
    .sort((a, b) => (a.planned_for ?? "9999").localeCompare(b.planned_for ?? "9999"))[0];
  const planned = days.flatMap((x) => x.meals).filter((x): x is PlannedMeal => !!x.r);
  // Ešte bez nákupu – tie sa dajú rozdeliť do nákupov; recept, ktorého suroviny už sú v nákupe, sa neponúka druhýkrát.
  const loose = planned.filter((x) => !x.p.list_id || !lists.some((l) => l.id === x.p.list_id));
  // Naplánované bez dňa (napr. suroviny pridané do nákupu) a neuvarené z minulých dní – aby nič nečakalo nevidno.
  const todayK = isoDay(today);
  const undated = plans.filter((p) => p.status === "PENDING" && !p.planned_on);
  const overdue = plans.filter((p) => p.status === "PENDING" && !!p.planned_on && p.planned_on < todayK);
  const [moving, setMoving] = useState<{ id: string; key: string } | null>(null);
  // Naplánované (deň v pláne alebo suroviny v nákupe) – hore v Knihe, najbližšie prvé
  const listDay = (id: string | null) => (id ? lists.find((l) => l.id === id)?.planned_for : null);
  const pending = plans
    .filter((p) => p.status === "PENDING")
    .sort((a, b) => planSortKey(a, listDay(a.list_id)).localeCompare(planSortKey(b, listDay(b.list_id))));
  // Suroviny naplánovaných receptov spolu (rovnaká surovina viacerých receptov = jeden riadok), bez toho, čo mám doma.
  const plannedCart = loose.map((x) => ({ recipeId: x.r.id, portions: x.p.portions }));
  const missingRows = mergeIngredients(plannedCart, recipes.find).filter((row) => !row.sources.every((s) => isHome(s.recipeId, row)));
  const planEntries = useListEntries(household.id, target?.id);
  const split = useSplit(loose);
  const [splitOpen, setSplitOpen] = useState(false);
  const addPlanned = async () => {
    if (!target) return;
    let items: Awaited<ReturnType<typeof planEntries>>;
    try {
      items = await planEntries(missingRows, plannedCart);
    } catch (e) {
      return toast.show(errorMessage(e), "error");
    }
    planRecipes.mutate(
      {
        listId: target.id,
        newList: null,
        items,
        recipes: loose.map((x) => ({ key: x.r.id, name: x.r.name, portions: x.p.portions, day: x.p.planned_on, meal: x.p.meal, home: homeOf(recipeRows(x.r, x.p.portions, recipes.find, est, isHome)) })),
      },
      {
        onSuccess: () => {
          setSplitOpen(false);
          clearOnce(loose.map((x) => x.r.id));
          toast.show(t("rk.planAdded", { items: tn("rk.ingredients", missingRows.length), name: listName(target) }), "success");
          navigate("/", { state: { fresh: { list: target.id, recipe: loose[0]?.r.id ?? null } } });
        },
        onError: (e) => toast.show(errorMessage(e), "error"),
      },
    );
  };

  // Odporúčania podľa nákupov porovnávajú celú knihu s kúpenými vecami (drahé) – vo voľnom čase po vykreslení.
  const [recom, setRecom] = useState<Recipe[]>([]);
  useEffect(() => {
    const ric = typeof requestIdleCallback === "function";
    const run = () => setRecom(recommendations(recipes.catalog, (products ?? []).slice(0, 80).map((p) => p.name), 6).map((x) => x.recipe));
    const id = ric ? requestIdleCallback(run, { timeout: 2000 }) : window.setTimeout(run, 300);
    return () => (ric ? cancelIdleCallback(id) : clearTimeout(id));
  }, [recipes.catalog, products]);
  const favList = recipes.all.filter((r) => favs.has(r.id));
  const cooked = [...new Map(plans.filter((p) => p.status === "COOKED").sort((a, b) => (b.cooked_at ?? "").localeCompare(a.cooked_at ?? "")).map((p) => [p.recipe_key, p])).values()]
    .map((p) => recipes.find(p.recipe_key))
    .filter((r): r is Recipe => !!r)
    .slice(0, 6);
  const lastCooked = cooked[0];
  const sources = [...new Set(recipes.mine.map((r) => r.source || t("rk.srcMine")))];
  // Počty pre dlaždice a skratky – raz za zmenu knihy, nie pri každom písmene v hľadaní. „Lacné“ potrebuje cenu
  // každého receptu: ukáže sa, keď sa ceny dopočítajú vo voľnom čase (dovtedy skratka bez čísla).
  const catTiles = useMemo(
    () =>
      RCATS.map((c) => {
        const list = recipes.all.filter(c.test);
        return { c, n: list.length, pic: list.map((r) => art(r).pic).find(Boolean) };
      }),
    [recipes.all],
  );
  const mosaic = useMemo(() => [...new Set(catTiles.filter((x) => x.c.id !== "all" && x.pic).map((x) => x.pic!))].filter((_, i) => [1, 2, 4, 8, 11].includes(i)), [catTiles]);
  const colCounts = useMemo(
    () => RCOLS.map((c) => ({ c, n: c.test ? recipes.catalog.filter(c.test).length : facts.done ? recipes.catalog.filter((r) => isCheap(facts.get(r.id))).length : null })),
    [recipes.catalog, facts],
  );

  return (
    <div className="stack">
      <MkHeader title={t("recipes.title")} sub={sec === "mine" ? t("rk.mine") : sec === "plan" ? t("rk.plan") : recipes.isPending ? "" : tn("rk.recipes", recipes.all.length)}>
        <Seg<Tab>
          items={[
            ["discover", t("rk.book")],
            ["mine", t("rk.mine")],
            ["plan", t("rk.plan")],
          ]}
          value={sec}
          onChange={setSec}
        />
      </MkHeader>
      {sec === "discover" && <RecipeSearchBar q={q} onQ={(v) => {
            setQ(v);
            if (!v) run("");
          }} onSubmit={() => run(q)} onVoice={() => setVoice(true)} placeholder={t("rf.searchPh")} count={filterCount} />}
      <div className="bhm bhm-list">
        <div className="body">
          {sec === "discover" && (
            <>
              {results ? (
                <>
                  <div className="h2">
                    {results.miss ? t("rk.similar") : t("rk.resultsN", { n: formatNumber(results.total) })}
                    <button type="button" className="a" onClick={backToBook}>
                      {t("rk.backToBook")}
                    </button>
                  </div>
                  {results.miss && (
                    <div className="card wish">
                      <span className="wi">
                        <I n="book-open-text" />
                      </span>
                      <div className="grow">
                        <div className="t1">{t("rk.missT", { q: query })}</div>
                        <p className="meta">{t("rk.missText")}</p>
                      </div>
                    </div>
                  )}
                  <div className="rgrid2">
                    {results.list.map((r, i) => (
                      <div key={r.id} className="rin" style={{ "--d": `${(i % 4) * 90}ms` } as React.CSSProperties}>
                        {card(r, results.list)}
                      </div>
                    ))}
                  </div>
                  {!results.miss && results.total > results.list.length && (
                    <Btn cls="soft full" onClick={() => setMore((m) => m + 1)}>
                      <I n="magnifying-glass" />
                      {t("rk.more")}
                    </Btn>
                  )}
                </>
              ) : (
                <>
                  {/* Ochutnávač – hlavný vstup stránky (pokyn majiteľa 30. 11.): veľká karta so striedajúcimi sa fotkami
                      receptov, nad naplánovanými. Kým sa kniha načítava, drží si miesto (nič neposkočí). */}
                  {recipes.isPending ? (
                    <div className="tentry thero sk" aria-hidden="true" />
                  ) : (
                    shots.length > 0 && (
                      <button type="button" className="tentry thero" onClick={() => navigate("/recipes/taste")}>
                        {/* rozmazaná fotka stredovej karty – farebné svetlo pozadia */}
                        <span className="th-amb" aria-hidden="true">
                          <i className={`pic-${shots[0]!.big}`} />
                        </span>
                        {/* balíček kariet: 1 = stred, 2–3 vedľa, 4–5 vzadu */}
                        <span className="th-ph" aria-hidden="true">
                          {shots.map((p) => (
                            <i key={p.id} className={`pic-${p.big}`} />
                          ))}
                        </span>
                        <span className="te-tx">
                          <b>{t("rk.tasteT")}</b>
                          <small>{t("rk.tasteHero")}</small>
                        </span>
                        <span className="te-go">
                          <I n="play" />
                        </span>
                      </button>
                    )
                  )}
                  {pending.length > 0 && (
                    <Tray>
                      <div className="h2">
                        {t("rk.plannedSec")}
                        <button type="button" className="a" onClick={() => setSec("plan")}>
                          {t("rk.plan")}
                        </button>
                      </div>
                      <div className="rpl" role="list">
                        {pending.map((p) => {
                          const r = recipes.find(p.recipe_key);
                          const a = art(r ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
                          const list = p.list_id ? lists.find((l) => l.id === p.list_id) : undefined;
                          const d = p.planned_on || list?.planned_for;
                          const late = !!d && d < todayK;
                          return (
                            <button type="button" role="listitem" key={p.id} className={`rpl-c${g ? " glass2" : ""}`} onClick={() => setPlanOpen(p.id)} aria-label={t("rk.paAria", { name: p.recipe_name })}>
                              <span className={`rpl-ph${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} s={44} />}</span>
                              <span className="rpl-tx">
                                <b>{p.recipe_name}</b>
                                <small className={late ? "late" : undefined}>
                                  <I n="calendar-blank" />
                                  {planDayText(p, list?.planned_for)}
                                </small>
                                {list && (
                                  <small>
                                    <I n="basket" />
                                    {list.name.trim() === p.recipe_name.trim() ? t("rk.ingInSame") : listName(list)}
                                  </small>
                                )}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </Tray>
                  )}
                  {/* Kým sa kniha načítava (prvé spustenie ~3 s), len „Načítavam…“ – inak prázdne nadpisy a „0 receptov“,
                      potom by sa nad ne vložil Ochutnávač a kategórie a všetko by skočilo (CLS 0,29, audit PERFORMANCE-007). */}
                  {recipes.isPending ? (
                    <Skeleton kind="cards" />
                  ) : (
                  <>
                  <Tray>
                  <div className="h2">{t("rk.cats")}</div>
                  <div className="cgrid">
                    {catTiles
                      .filter(({ c, n }) => n >= (c.id === "all" ? 1 : MIN_SHOW))
                      .map(({ c, n, pic }) => (
                        <button type="button" key={c.id} className={`ctile ${c.id === "all" ? "gl-all" : pic ? `pic-${pic}` : `bg-${c.bg}`}`} onClick={() => navigate(`/recipes/c/cat/${c.id}`)}>
                          {/* „Všetky recepty“ nesmie mať rovnakú fotku ako posledná kategória – pás fotiek z viacerých */}
                          {c.id === "all" ? (
                            <em className="gl-mos" aria-hidden="true">
                              {mosaic.map((x) => (
                                <i key={x} className={`pic-${x}`} />
                              ))}
                            </em>
                          ) : (
                            !pic && <E k={c.e} />
                          )}
                          <span>
                            <b>{t(`rk.cat.${c.id}` as Key)}</b>
                            <small>{tn("rk.recipes", n)}</small>
                          </span>
                        </button>
                      ))}
                  </div>
                  </Tray>
                  <Tray>
                  <div className="h2">{t("rk.quick")}</div>
                  <div className="chips">
                    {colCounts
                      .filter(({ n }) => n !== 0)
                      .map(({ c, n }) => (
                        <button type="button" key={c.id} className="chip" onClick={() => navigate(`/recipes/c/col/${c.id}`)}>
                          <E k={c.e} />
                          {t(`rk.col.${c.id}` as Key)}
                          {n !== null && <span className="cn">{n}</span>}
                        </button>
                      ))}
                  </div>
                  </Tray>
                  {recom.length > 0 && (
                    <Tray>
                      <div className="h2">{t("rk.recommend")}</div>
                      <div className="rrow">{recom.map((r) => card(r, recom, true))}</div>
                    </Tray>
                  )}
                  <Tray solo>
                  <div className="h2">{t("rk.sources")}</div>
                  <div className={`lst${g ? " glass2" : ""}`}>
                    <button type="button" className="row tap" onClick={() => navigate("/recipes/c/cat/all")}>
                      <span className="th ic">
                        <I n="books" />
                      </span>
                      <div className="tx">
                        <b>{t("rk.srcBook")}</b>
                        <span className="sub">{tn("rk.recipes", recipes.catalog.length)}</span>
                      </div>
                      <I n="caret-right" w="bold" cls="chev" />
                    </button>
                    {sources.map((s) => (
                      <button type="button" key={s} className="row tap" onClick={() => navigate(`/recipes/c/src/${encodeURIComponent(s)}`)}>
                        <span className="th ic">
                          <I n={s.includes(".") ? "globe" : "cooking-pot"} />
                        </span>
                        <div className="tx">
                          <b>{s}</b>
                          <span className="sub">{tn("rk.recipes", recipes.mine.filter((r) => (r.source || t("rk.srcMine")) === s).length)}</span>
                        </div>
                        <I n="caret-right" w="bold" cls="chev" />
                      </button>
                    ))}
                  </div>
                  </Tray>
                  </>
                  )}
                </>
              )}
            </>
          )}

          {sec === "mine" && (
            <>
              <div className={`card addrec${g ? " glass2" : ""}`}>
                <div className="t1">{t("rk.addOwn")}</div>
                <div className="ar3">
                  <button type="button" onClick={() => setImporting("photo")}>
                    <I n="camera" />
                    {t("rk.addPhoto")}
                    <small>{t("rk.addPhotoS")}</small>
                  </button>
                  <button type="button" onClick={() => setImporting("link")}>
                    <I n="link" />
                    {t("rk.addLink")}
                    <small>{t("rk.addLinkS")}</small>
                  </button>
                  <button type="button" onClick={() => setImporting("text")}>
                    <I n="file-text" />
                    {t("rk.addText")}
                    <small>{t("rk.addTextS")}</small>
                  </button>
                </div>
              </div>
              {lastCooked && (
                <Tray>
                  <div className="h2">{t("rk.cooked")}</div>
                  <button type="button" className="gl-last" onClick={() => open(lastCooked, cooked)}>
                    <i className={art(lastCooked).pic ? `pic-${art(lastCooked).big ?? art(lastCooked).pic}` : `bg-${art(lastCooked).bg}`} />
                    <span>
                      <b>{lastCooked.name}</b>
                      <small>{recipeTime(lastCooked)}</small>
                    </span>
                  </button>
                  {cooked.length > 1 && <div className="rgrid2">{cooked.slice(1).map((r) => card(r, cooked))}</div>}
                </Tray>
              )}
              {favList.length > 0 && (
                <Tray>
                  <div className="h2">
                    {t("rk.favs")} <span className="cnt">{favList.length}</span>
                  </div>
                  <div className="rgrid2">{favList.map((r) => card(r, favList))}</div>
                </Tray>
              )}
              {recipes.mine.length > 0 && (
                <Tray>
                  <div className="h2">
                    {t("rk.own")} <span className="cnt">{recipes.mine.length}</span>
                  </div>
                  <div className="rgrid2">{recipes.mine.map((r) => card(r, recipes.mine))}</div>
                </Tray>
              )}
              {(!favList.length || !recipes.mine.length) && (
                <Tray solo>
                  <div className="h2">{t("rk.emptyYet")}</div>
                  <div className={`lst${g ? " glass2" : ""}`}>
                    {favList.length === 0 && (
                      <div className="gl-none">
                        <I n="heart" />
                        <div>
                          <b>{t("rk.favs")}</b>
                          <small>{t("rk.favsEmpty")}</small>
                        </div>
                      </div>
                    )}
                    {recipes.mine.length === 0 && (
                      <div className="gl-none">
                        <I n="camera" />
                        <div>
                          <b>{t("rk.own")}</b>
                          <small>{t("rk.ownEmpty")}</small>
                        </div>
                      </div>
                    )}
                  </div>
                </Tray>
              )}
            </>
          )}

          {sec === "plan" && (
            <>
              <p className="meta">{t("rk.planIntro")}</p>
              <div className={`lst weekl${g ? " glass2" : ""}`}>
                {days.map((x) => {
                  const dayc = (
                    <span className="dayc">
                      <b>{x.i === 0 ? t("rk.today") : formatDateTime(x.d, { weekday: "short" })}</b>
                      <small>{x.d.getDate()}.</small>
                    </span>
                  );
                  if (!x.meals.length)
                    return (
                      <button type="button" key={x.k} className="row tap" onClick={() => setPlanDay(x.k)}>
                        {dayc}
                        <div className="tx">
                          <span className="sub plan-empty">
                            <I n="plus" w="bold" />
                            {t("rk.pick")}
                          </span>
                        </div>
                      </button>
                    );
                  const kcal = settings.nutrition ? dayNutrition(x.meals.map((m) => m.r)) : null;
                  return (
                    <Fragment key={x.k}>
                      {x.meals.map(({ p, r }, mi) => {
                        const a = art(r ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
                        const miss = r ? recipeRows(r, p.portions, recipes.find, est, isHome).filter((y) => !y.home).length : 0;
                        const inList = !!p.list_id && lists.some((l) => l.id === p.list_id);
                        const state = inList ? t("rk.inTrip") : !r ? "" : miss ? t("rk.missN", { n: miss }) : t("rk.allHome");
                        return (
                          <div key={p.id} className={`row${x.i === 0 && mi === 0 ? " gl-hero" : ""}${mi ? " wk-more" : ""}`}>
                            <button type="button" className="rmain" onClick={() => setPlanOpen(p.id)} aria-haspopup="dialog">
                              {mi ? <span className="dayc" aria-hidden="true" /> : dayc}
                              <span className={`th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                              <div className="tx">
                                <b>{shortDish(p.recipe_name)}</b>
                                <span className="sub">{[p.meal ? t(`meal.${p.meal as Meal}`) : "", r ? recipeTime(r) : "", state].filter(Boolean).join(" · ")}</span>
                              </div>
                            </button>
                            {mi === x.meals.length - 1 && (
                              <button type="button" className="wk-add" onClick={() => setPlanDay(x.k)} aria-label={t("rk.addMealAria", { day: x.i === 0 ? t("date.today") : formatDateTime(x.d, { weekday: "long" }) })}>
                                <I n="plus" w="bold" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                      {kcal && <p className="wk-n">{t("rk.dayNutri", { kcal: formatNumber(kcal.kcal), prot: formatNumber(kcal.protein) })}</p>}
                    </Fragment>
                  );
                })}
              </div>
              {[
                { title: t("rk.noDay"), rows: undated },
                { title: t("rk.overdue"), rows: overdue },
              ]
                .filter((sct) => sct.rows.length > 0)
                .map((sct) => (
                  <Tray solo key={sct.title}>
                    <div className="h2 sm">{sct.title}</div>
                    <div className={`lst weekl undated${g ? " glass2" : ""}`}>
                      {sct.rows.map((p) => {
                        const r = recipes.find(p.recipe_key);
                        const a = art(r ?? { id: p.recipe_key, name: p.recipe_name, mine: false });
                        const list = p.list_id ? lists.find((l) => l.id === p.list_id) : undefined;
                        const miss = r ? recipeRows(r, p.portions, recipes.find, est, isHome).filter((x) => !x.home).length : 0;
                        const sub = [
                          p.planned_on ? t("rk.wasOn", { day: formatDateTime(`${p.planned_on}T12:00:00`, { weekday: "short", day: "numeric", month: "numeric" }) }) : null,
                          list ? (list.name.trim() === p.recipe_name.trim() ? t("rk.ingInSame") : t("rk.ingIn", { name: listName(list) })) : r ? (miss ? t("rk.missN", { n: miss }) : t("rk.allHome")) : null,
                        ]
                          .filter(Boolean)
                          .join(" · ");
                        return (
                          <div key={p.id} className="row">
                            <button type="button" className="rmain" onClick={() => setPlanOpen(p.id)} aria-haspopup="dialog">
                              <span className={`th${a.pic ? ` pic-${a.pic}` : ` bg-${a.bg}`}`}>{!a.pic && <E k={a.e} />}</span>
                              <div className="tx">
                                <b>{p.recipe_name}</b>
                                {sub && <span className="sub">{sub}</span>}
                              </div>
                            </button>
                            <Btn cls="soft sm" label={t("rk.setDay")} onClick={() => setMoving({ id: p.id, key: p.recipe_key })}>
                              <I n="calendar-blank" />
                              <span className="bl">{t("rk.setDay")}</span>
                            </Btn>
                          </div>
                        );
                      })}
                    </div>
                  </Tray>
                ))}
              {missingRows.length > 0 && split.trips.length > 0 && (
                <div className={`card dockc${g ? " glass2" : ""}`}>
                  <div className="grow">
                    <div className="t1">{t("rk.planMissing", { items: tn("rk.ingredients", missingRows.length) })}</div>
                    <div className="meta">{tn("sl.dock", split.trips.length, { days: split.trips.map((x) => dayLabel(x.day)).join(", ") })}</div>
                  </div>
                  <Btn cls="pri sm" onClick={() => setSplitOpen(true)}>
                    {t("sl.open")}
                  </Btn>
                </div>
              )}
              {missingRows.length === 0 && planned.length > 0 && (
                <p className="vnote">
                  <I n="check-circle" />
                  {t(planned.length > loose.length ? "rk.planAllSet" : "rk.planAllHome")}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {voice && (
        <VoiceSearch
          onClose={() => setVoice(false)}
          onResult={(v) => {
            setVoice(false);
            setQ(v);
            run(v);
          }}
        />
      )}
      <ImportSheet open={!!importing} source={importing ?? "photo"} onClose={() => setImporting(null)} />
      <PlanSheet open={!!planDay} day={planDay} onClose={() => setPlanDay(null)} />
      <SplitSheet open={splitOpen} onClose={() => setSplitOpen(false)} meals={loose} onAll={target && split.trips.length > 1 ? () => void addPlanned() : undefined} allLabel={target ? t("sl.all", { name: listName(target) }) : undefined} />
      <PlanSheet open={!!moving} rid={moving?.key} planId={moving?.id} onClose={() => setMoving(null)} />
      <PlanActions planId={planOpen} onClose={() => setPlanOpen(null)} />
    </div>
  );
}
