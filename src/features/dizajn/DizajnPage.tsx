/**
 * Náhľad nového dizajnu (/dizajn): skutočné dáta testovacej appky (zoznamy, plán, recepty, fotky, výdavky)
 * v novom vizuálnom jazyku s tromi témami. Čítanie dát cez existujúce hooky; odškrtnutie a pridanie
 * sú v náhľade len lokálne (nič sa neukladá), aby sa skúšaním nemenili skutočné zoznamy.
 */
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useProfiles } from "@/features/household/api";
import { useUserId } from "@/features/auth/AuthProvider";
import { useItems, useListStats, useLists, type ShoppingList } from "@/features/lists/api";
import { useListEstimate } from "@/features/lists/estimate";
import { listDay } from "@/features/lists/dates";
import { needOnly } from "@/features/lists/recipeNote";
import { useRecipePlans, useRecipes } from "@/features/recipes/api";
import { art } from "@/features/recipes/mk";
import { planDayText } from "@/features/recipes/PlanActions";
import { formatAmount, scaleIngredients } from "@/features/recipes/logic";
import type { Recipe } from "@/features/recipes/types";
import { useOverview } from "@/features/analytics/api";
import { computePeriod, monthName, thisMonth } from "@/features/analytics/period";
import { category } from "@/lib/categories";
import { E, I } from "@/mockup/ui";
import { emojiFor, eur0, memberColor, storeKeyOf, StoreTile } from "@/mockup/kit";
import { formatDateTime, formatEuro, t, tn } from "@/i18n";
import "./dizajn.css";

type Theme = "noc" | "lan" | "sklo";
type Screen = "home" | "list" | "recipe";
const THEME_KEY = "bh.dz.theme";

const readTheme = (): Theme => {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "lan" || v === "sklo" ? v : "noc";
  } catch {
    return "noc";
  }
};

/** Kruh postupu nákupu (vykreslí sa s animáciou). */
function Ring({ pct, size = 76 }: { pct: number; size?: number }) {
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span className="dz-ring" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="trk" />
        <circle cx={size / 2} cy={size / 2} r={r} className="val" style={{ strokeDasharray: c, strokeDashoffset: c * (1 - pct / 100) } as CSSProperties} />
      </svg>
      <b className="dz-serif">{pct}<small>%</small></b>
    </span>
  );
}

function Avatars({ ids, names }: { ids: string[]; names?: Map<string, string> }) {
  return (
    <span className="dz-avs">
      {ids.slice(0, 3).map((id) => (
        <i key={id} style={{ background: memberColor(id) }}>
          {(names?.get(id) ?? "?").trim().charAt(0).toUpperCase()}
        </i>
      ))}
    </span>
  );
}

export function DizajnPage() {
  const { household } = useHousehold();
  const me = useUserId();
  const navigate = useNavigate();
  const lists = useLists(household.id);
  const stats = useListStats(household.id);
  const plans = useRecipePlans(household.id);
  const recipes = useRecipes(household.id);
  const names = useProfiles().data;
  const period = useMemo(() => computePeriod("month", thisMonth(), "all"), []);
  const ov = useOverview(household.id, period);

  const [theme, setThemeState] = useState<Theme>(readTheme);
  const [screen, setScreen] = useState<Screen>("home");
  const [dir, setDir] = useState<"in" | "back">("in");
  const [sheet, setSheet] = useState(false);
  const setTheme = (v: Theme) => {
    setThemeState(v);
    try {
      localStorage.setItem(THEME_KEY, v);
    } catch {
      /* náhľad funguje aj bez uloženia */
    }
  };
  const go = (s: Screen) => {
    setDir(s === "home" ? "back" : "in");
    setScreen(s);
    window.scrollTo({ top: 0 });
  };

  // Najbližší nákup: s položkami a najskorším dňom.
  const open = useMemo(() => {
    const all = (lists.data ?? []).filter((l) => !l.completed_at);
    const key = (l: ShoppingList) => (l.planned_for ?? "9999") + (l.planned_time ?? "99");
    return all.sort((a, b) => key(a).localeCompare(key(b)) || b.created_at.localeCompare(a.created_at));
  }, [lists.data]);
  const openN = (id: string) => stats.data?.get(id)?.open ?? 0;
  const nextList = open.find((l) => openN(l.id) > 0) ?? open[0];

  // Recept na hlavnú fotku: najbližší naplánovaný s fotkou, inak recept z knihy s fotkou.
  const pending = (plans.data ?? []).filter((p) => p.status === "PENDING");
  const withPic = (r?: Recipe) => !!r && !!art(r).pic;
  const heroPlan = pending.find((p) => withPic(recipes.find(p.recipe_key)));
  const fallback = useMemo(() => recipes.catalog.filter((r) => withPic(r)).slice(0, 12), [recipes.catalog]);
  const hero: Recipe | undefined = heroPlan ? recipes.find(heroPlan.recipe_key) : fallback[0];
  const week = useMemo(() => {
    const planned = pending.map((p) => recipes.find(p.recipe_key)).filter((r): r is Recipe => withPic(r));
    const seen = new Set(planned.map((r) => r.id));
    return [...planned, ...fallback.filter((r) => !seen.has(r.id))].filter((r) => r.id !== hero?.id).slice(0, 6);
  }, [pending, fallback, hero?.id, recipes]);

  const first = (names?.get(me) ?? "").trim().split(/\s+/)[0] || "";
  const h = new Date().getHours();
  const greet = t(h < 11 ? "dz.greetMorning" : h < 18 ? "dz.greetDay" : "dz.greetEvening", { name: first });
  const heroPic = hero ? art(hero) : null;
  const ambient = heroPic?.big ? `pic-${heroPic.big}` : "";

  return (
    <div className={`dz t-${theme}`}>
      {ambient && <div className={`dz-amb ${ambient}`} aria-hidden="true" />}
      {screen === "home" && (
        <Home
          key="home"
          dir={dir}
          greet={greet}
          hero={hero}
          heroDay={heroPlan ? planDayText(heroPlan, heroPlan.list_id ? (lists.data ?? []).find((l) => l.id === heroPlan.list_id)?.planned_for : null) : null}
          nextList={nextList}
          open={open}
          openN={openN}
          adders={(id) => stats.data?.get(id)?.adders ?? []}
          bought={(id) => stats.data?.get(id)?.bought ?? 0}
          names={names}
          week={week}
          spend={ov.data ? { total: ov.data.total, prev: ov.data.prev_total, cats: ov.data.categories } : null}
          onList={() => go("list")}
          onRecipe={() => go("recipe")}
          onTheme={() => setSheet(true)}
          onExit={() => navigate("/")}
          household={household.id}
        />
      )}
      {screen === "list" && nextList && <ListScreen key="list" list={nextList} household={household.id} onBack={() => go("home")} />}
      {screen === "recipe" && hero && <RecipeScreen key="recipe" r={hero} onBack={() => go("home")} />}

      <nav className="dz-nav" aria-label={t("dz.nav")}>
        {(
          [
            ["home", "house", t("dz.navHome")],
            ["list", "basket", t("dz.navList")],
            ["recipe", "cooking-pot", t("dz.navRecipe")],
          ] as const
        ).map(([k, ic, label]) => (
          <button type="button" key={k} className={screen === k ? "on" : ""} onClick={() => go(k)} aria-label={label} aria-current={screen === k ? "page" : undefined}>
            <I n={ic} w={screen === k ? "fill" : "regular"} />
            <span className="lb">{label}</span>
          </button>
        ))}
        <button type="button" onClick={() => setSheet(true)} aria-label={t("dz.navTheme")}>
          <I n="paint-brush" w="regular" />
          <span className="lb">{t("dz.navTheme")}</span>
        </button>
      </nav>

      {sheet && <ThemeSheet theme={theme} onPick={setTheme} onClose={() => setSheet(false)} />}
    </div>
  );
}

/* ------------------------------------------------------------------ Domov */
function Home(p: {
  dir: "in" | "back";
  greet: string;
  hero?: Recipe;
  heroDay: string | null;
  nextList?: ShoppingList;
  open: ShoppingList[];
  openN: (id: string) => number;
  adders: (id: string) => string[];
  bought: (id: string) => number;
  names?: Map<string, string>;
  week: Recipe[];
  spend: { total: number; prev: number; cats: { id: string; amount: number }[] } | null;
  onList: () => void;
  onRecipe: () => void;
  onTheme: () => void;
  onExit: () => void;
  household: string;
}) {
  const nl = p.nextList;
  const est = useListEstimate(p.household, nl ?? { id: "", name: "" }, !!nl);
  const openNow = nl ? p.openN(nl.id) : 0;
  const boughtNow = nl ? p.bought(nl.id) : 0;
  const all = openNow + boughtNow;
  const pct = all ? Math.round((boughtNow / all) * 100) : 0;
  const heroArt = p.hero ? art(p.hero) : null;
  const today = formatDateTime(new Date(), { weekday: "long", day: "numeric", month: "long" });
  const others = p.open.filter((l) => l.id !== nl?.id).slice(0, 6);
  const spendCats = p.spend ? [...p.spend.cats].filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 4) : [];
  const catSum = spendCats.reduce((a, c) => a + c.amount, 0);
  const diff = p.spend && p.spend.prev > 0 ? Math.round(((p.spend.total - p.spend.prev) / p.spend.prev) * 100) : null;

  return (
    <main className={`dz-page dz-${p.dir}`}>
      <header className="dz-top dz-rise">
        <div>
          <div className="dz-over">{today}</div>
          <h1 className="dz-serif dz-greet">{p.greet}</h1>
        </div>
        <button type="button" className="dz-exit" onClick={p.onExit} aria-label={t("dz.exit")}>
          <I n="x" w="bold" />
        </button>
      </header>
      <p className="dz-lead dz-rise" style={{ animationDelay: "40ms" }}>
        {nl ? t("dz.leadShop", { name: nl.name }) : t("dz.leadNone")}
      </p>

      {p.hero && heroArt?.pic ? (
        <section className="dz-hero dz-rise" style={{ animationDelay: "80ms" }}>
          <div className={`dz-hero-ph pic-${heroArt.big ?? heroArt.pic}`} role="img" aria-label={p.hero.name} />
          <div className="dz-hero-scrim" />
          <div className="dz-hero-tx">
            <span className="dz-chip-g">{p.heroDay ?? t("dz.heroTip")}</span>
            <h2 className="dz-serif">{p.hero.name}</h2>
            <div className="dz-hero-meta">
              {p.hero.minutes ? <span><I n="clock" w="regular" />{p.hero.minutes >= 60 ? `${Math.floor(p.hero.minutes / 60)} h${p.hero.minutes % 60 ? ` ${p.hero.minutes % 60} min` : ""}` : t("dz.minutes", { n: p.hero.minutes })}</span> : null}
              <span><I n="users" w="regular" />{tn("rc.portions", p.hero.portions)}</span>
            </div>
            <div className="dz-hero-act">
              <button type="button" className="dz-btn dz-btn-acc" onClick={p.onRecipe}>
                <I n="play" w="fill" />
                {t("dz.cook")}
              </button>
              <button type="button" className="dz-btn dz-btn-glass" onClick={p.onRecipe}>
                {t("dz.recipe")}
                <I n="arrow-right" w="bold" />
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {nl && (
        <section className="dz-card dz-next dz-rise" style={{ animationDelay: "120ms" }}>
          <button type="button" className="dz-hit" onClick={p.onList} aria-label={t("dz.open")} />
          <div className="dz-next-row">
            <Ring pct={pct} />
            <div className="dz-next-tx">
              <div className="dz-over">{t("dz.next")}</div>
              <h3 className="dz-serif">{nl.name}</h3>
              <div className="dz-meta">
                {[listDay(nl), tn("shop.itemCount", openNow), est?.priced ? `~${eur0(est.v)}` : ""].filter(Boolean).join(" · ")}
              </div>
            </div>
          </div>
          <div className="dz-next-foot">
            <Avatars ids={p.adders(nl.id)} names={p.names} />
            <span className="dz-meta">{t("dz.inCart", { done: boughtNow, all })}</span>
          </div>
          <button type="button" className="dz-btn dz-btn-acc dz-btn-block dz-above" onClick={p.onList}>
            <I n="basket" w="fill" />
            {t("dz.start")}
          </button>
        </section>
      )}

      {others.length > 0 && (
        <section className="dz-sec dz-rise" style={{ animationDelay: "160ms" }}>
          <div className="dz-sec-h">
            <h2 className="dz-serif">{t("dz.lists")}</h2>
          </div>
          <div className="dz-hs">
            {others.map((l) => {
              const k = storeKeyOf(l.name);
              const n = p.openN(l.id);
              const b = p.bought(l.id);
              return (
                <div key={l.id} className="dz-card dz-lcard">
                  <div className="dz-lcard-top">
                    {k ? <StoreTile k={k} n={l.name} s={36} /> : <span className="dz-glyph"><I n="basket" w="regular" /></span>}
                    <Avatars ids={p.adders(l.id)} names={p.names} />
                  </div>
                  <h4>{l.name}</h4>
                  <div className="dz-meta">{[listDay(l), tn("shop.itemCount", n)].join(" · ")}</div>
                  <div className="dz-thin"><i style={{ width: `${n + b ? Math.round((b / (n + b)) * 100) : 0}%` }} /></div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {p.week.length > 0 && (
        <section className="dz-sec dz-rise" style={{ animationDelay: "200ms" }}>
          <div className="dz-sec-h">
            <h2 className="dz-serif">{t("dz.week")}</h2>
          </div>
          <div className="dz-hs">
            {p.week.map((r) => {
              const a = art(r);
              return (
                <div key={r.id} className="dz-rcard">
                  <div className={`dz-rph pic-${a.pic}`} role="img" aria-label={r.name} />
                  <h4 className="dz-serif">{r.name}</h4>
                  <div className="dz-meta">{r.minutes ? (r.minutes >= 60 ? `${Math.floor(r.minutes / 60)} h` : t("dz.minutes", { n: r.minutes })) : ""}</div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {p.spend && (
        <section className="dz-card dz-spend dz-rise" style={{ animationDelay: "240ms" }}>
          <div className="dz-over">{t("dz.spend", { month: monthName(new Date().getMonth() + 1) })}</div>
          <div className="dz-serif dz-money">{formatEuro(p.spend.total)}</div>
          {diff !== null ? (
            <span className={`dz-delta ${diff <= 0 ? "ok" : "up"}`}>
              <I n={diff <= 0 ? "trend-down" : "trend-up"} w="bold" />
              {t(diff <= 0 ? "dz.spendLess" : "dz.spendMore", { pct: Math.abs(diff) })}
            </span>
          ) : (
            <span className="dz-meta">{t("dz.spendNone")}</span>
          )}
          {catSum > 0 && (
            <>
              <div className="dz-stack">
                {spendCats.map((c) => (
                  <i key={c.id} style={{ width: `${(c.amount / catSum) * 100}%`, background: `oklch(0.72 0.11 ${category(c.id).hue})` }} />
                ))}
              </div>
              <ul className="dz-legend">
                {spendCats.map((c) => (
                  <li key={c.id}>
                    <i style={{ background: `oklch(0.72 0.11 ${category(c.id).hue})` }} />
                    <span>{category(c.id).name}</span>
                    <b>{formatEuro(c.amount)}</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      <div style={{ height: 120 }} />
    </main>
  );
}

/* ------------------------------------------------------------------ Nákupný zoznam */
function ListScreen({ list, household, onBack }: { list: ShoppingList; household: string; onBack: () => void }) {
  const items = useItems(list.id);
  const est = useListEstimate(household, list, true);
  const [done, setDone] = useState<Set<string>>(() => new Set());
  const [extra, setExtra] = useState<{ id: string; name: string }[]>([]);
  const [draft, setDraft] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  useEffect(() => {
    if (!toast) return;
    const tm = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(tm);
  }, [toast]);

  const openItems = (items.data ?? []).filter((i) => i.status === "OPEN");
  const all = [
    ...openItems.map((i) => ({ id: i.id, name: i.name, cat: i.category_id ?? "other", qty: i.quantity ? formatAmount(Number(i.quantity), i.unit ?? "ks") : "", note: needOnly(i.note ?? "") })),
    ...extra.map((x) => ({ id: x.id, name: x.name, cat: "other", qty: "1 ks", note: "" })),
  ];
  const groups = (() => {
    const m = new Map<string, typeof all>();
    for (const it of all) m.set(it.cat, [...(m.get(it.cat) ?? []), it]);
    return [...m.entries()];
  })();
  const pct = all.length ? Math.round((done.size / all.length) * 100) : 0;
  const toggle = (id: string) =>
    setDone((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const add = () => {
    const name = draft.trim();
    if (!name) return;
    const nm = name.charAt(0).toUpperCase() + name.slice(1);
    setExtra((x) => [...x, { id: `x${Date.now()}`, name: nm }]);
    setDraft("");
    setToast(t("dz.added", { name: nm }));
  };

  return (
    <main className="dz-page dz-in">
      <header className="dz-bar">
        <button type="button" className="dz-round" onClick={onBack} aria-label={t("dz.back")}>
          <I n="caret-left" w="bold" />
        </button>
      </header>
      <div className="dz-lhead dz-rise">
        <div>
          <div className="dz-over">{listDay(list)}</div>
          <h1 className="dz-serif dz-title">{list.name}</h1>
          <div className="dz-meta">{[tn("shop.itemCount", all.length), est?.priced ? `~${eur0(est.v)}` : ""].filter(Boolean).join(" · ")}</div>
        </div>
        <Ring pct={pct} size={84} />
      </div>
      <p className="dz-note dz-rise">{t("dz.localNote")}</p>
      {all.length === 0 && <p className="dz-meta">{t("dz.empty")}</p>}
      {groups.map(([cat, its], gi) => (
        <section key={cat} className="dz-group dz-rise" style={{ animationDelay: `${60 + gi * 40}ms` }}>
          <div className="dz-group-h">
            <span>{category(cat).name}</span>
            <b>{its.length}</b>
          </div>
          <div className="dz-card dz-items">
            {its.map((it) => {
              const on = done.has(it.id);
              return (
                <button type="button" key={it.id} className={`dz-item${on ? " on" : ""}`} onClick={() => toggle(it.id)} aria-pressed={on}>
                  <span className="dz-em">
                    <E k={emojiFor(it.name, it.cat)} s={30} />
                  </span>
                  <span className="dz-item-tx">
                    <span className="nm">{it.name}</span>
                    {it.note ? <span className="sub">{it.note}</span> : null}
                  </span>
                  <span className="dz-qty">{it.qty}</span>
                  <span className={`dz-cb${on ? " on" : ""}`}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <div style={{ height: 180 }} />
      <div className="dz-composer">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={t("dz.addPh")} aria-label={t("dz.addPh")} />
        <button type="button" onClick={add} aria-label={t("dz.addPh")}>
          <I n="plus" w="bold" />
        </button>
      </div>
      {toast && (
        <div className="dz-toast" role="status">
          <I n="check-circle" w="fill" />
          {toast}
        </div>
      )}
    </main>
  );
}

/* ------------------------------------------------------------------ Recept */
function RecipeScreen({ r, onBack }: { r: Recipe; onBack: () => void }) {
  const [portions, setPortions] = useState(r.portions || 4);
  const [tab, setTab] = useState<"ing" | "steps">("ing");
  const a = art(r);
  const ings = scaleIngredients(r, portions).filter((i) => !i.optional);
  return (
    <main className="dz-page dz-in dz-recipe">
      <div className={`dz-rhero pic-${a.big ?? a.pic}`} role="img" aria-label={r.name}>
        <div className="dz-rhero-scrim" />
        <button type="button" className="dz-round dz-round-g" onClick={onBack} aria-label={t("dz.back")}>
          <I n="caret-left" w="bold" />
        </button>
      </div>
      <div className="dz-rbody">
        <div className="dz-over dz-rise">{r.source}</div>
        <h1 className="dz-serif dz-rtitle dz-rise">{r.name}</h1>
        <div className="dz-facts dz-rise">
          {r.minutes ? (
            <span>
              <I n="clock" w="regular" />
              {r.minutes >= 60 ? `${Math.floor(r.minutes / 60)} h${r.minutes % 60 ? ` ${r.minutes % 60} min` : ""}` : t("dz.minutes", { n: r.minutes })}
            </span>
          ) : null}
          <span>
            <I n="list-bullets" w="regular" />
            {tn("rc.ingredientCount", ings.length)}
          </span>
        </div>
        <div className="dz-card dz-portions dz-rise">
          <span>{t("dz.portions")}</span>
          <div className="dz-step">
            <button type="button" onClick={() => setPortions((x) => Math.max(1, x - 1))} aria-label="−">
              <I n="minus" w="bold" />
            </button>
            <b className="dz-serif">{portions}</b>
            <button type="button" onClick={() => setPortions((x) => Math.min(16, x + 1))} aria-label="+">
              <I n="plus" w="bold" />
            </button>
          </div>
        </div>
        <div className="dz-tabs dz-rise">
          <button type="button" className={tab === "ing" ? "on" : ""} onClick={() => setTab("ing")}>
            {t("dz.ingredients")}
          </button>
          <button type="button" className={tab === "steps" ? "on" : ""} onClick={() => setTab("steps")}>
            {t("dz.steps")}
          </button>
          <i className={tab === "steps" ? "r" : ""} />
        </div>
        {tab === "ing" ? (
          <ul className="dz-ings dz-swap" key="ing">
            {ings.map((i, k) => (
              <li key={k}>
                <span className="amt">{i.qty ? formatAmount(i.qty, i.unit) : ""}</span>
                <span className="nm">{i.label || i.food}</span>
              </li>
            ))}
          </ul>
        ) : (
          <ol className="dz-steps dz-swap" key="steps">
            {r.steps.map((s, k) => (
              <li key={k}>
                <span className="n dz-serif">{k + 1}</span>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        )}
        <div style={{ height: 140 }} />
      </div>
    </main>
  );
}

/* ------------------------------------------------------------------ Téma */
function ThemeSheet({ theme, onPick, onClose }: { theme: Theme; onPick: (t: Theme) => void; onClose: () => void }) {
  const items: [Theme, string, string][] = [
    ["noc", t("dz.tNoc"), t("dz.tNocD")],
    ["lan", t("dz.tLan"), t("dz.tLanD")],
    ["sklo", t("dz.tSklo"), t("dz.tSkloD")],
  ];
  return (
    <div className="dz-sheetwrap" role="dialog" aria-label={t("dz.themeTitle")}>
      <button type="button" className="dz-scrim" onClick={onClose} aria-label={t("dz.close")} />
      <div className="dz-sheet">
        <div className="dz-grab" />
        <h2 className="dz-serif">{t("dz.themeTitle")}</h2>
        <div className="dz-themes">
          {items.map(([k, name, desc]) => (
            <button type="button" key={k} className={`dz-theme${theme === k ? " on" : ""}`} onClick={() => onPick(k)} aria-pressed={theme === k}>
              <span className={`dz-sw sw-${k}`} aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="tx">
                <b>{name}</b>
                <span>{desc}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="dz-meta">{t("dz.themeNote")}</p>
      </div>
    </div>
  );
}
