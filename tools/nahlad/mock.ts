/**
 * Náhrada databázy pre náhľad: rovnaké volania ako klient Supabase, údaje len v pamäti stránky (seed.ts).
 * Pravidlá databázových funkcií sú tu napísané zjednodušene v JavaScripte; záväzné sú naďalej tie v supabase/migrations.
 */
import { HID, ITEM, LIST, ME, PLAN, seed, uid, type Db } from "./seed";
import sources from "./sources.json";

type Row = Record<string, any>;
type Res = { data: any; error: any; count?: number };
let db: Db | null = null;
const D = () => (db ??= Object.assign(seed(), { book_sources: sources as Row[] }));
const T = (name: string): Row[] => (D()[name] ??= []);
const now = () => new Date().toISOString();
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return iso(d); };
const copy = <X>(x: X): X => (x === undefined ? x : (JSON.parse(JSON.stringify(x)) as X));
const fail = (code: string): never => { throw Object.assign(new Error(code), { code: "P0001" }); };
/** Krátke čakanie ako pri rýchlom pripojení – nech sú vidno aj stavy počas ukladania. */
const wait = () => new Promise((r) => setTimeout(r, 45));
/** Veci, ktoré bez servera nejdú (fotenie, hlas, upozornenia) – vonkajšia stránka to človeku povie. */
const only = () => { parent.postMessage({ bh: "only" }, "*"); return Object.assign(new Error("PREVIEW_ONLY"), { code: "PREVIEW_ONLY" }); };

const DEFAULTS: Record<string, () => Row> = {
  shopping_lists: () => ({ ...LIST, id: uid("l") }),
  shopping_list_items: () => ({ ...ITEM, id: uid("i") }),
  recipes: () => ({ id: uid("rc") }),
  favorite_tiles: () => ({ id: uid("f"), user_id: ME, position: 0 }),
  recipe_likes: () => ({ user_id: ME }),
  recipe_favorites: () => ({ user_id: ME }),
  recipe_taste: () => ({ id: uid("t"), user_id: ME }),
};
/** Čo v databáze robia spúšťače: kto a kedy položku kúpil. */
function touch(table: string, row: Row, patch: Row) {
  row.updated_at = now();
  if (table === "shopping_list_items" && patch.status) {
    row.purchased_at = patch.status === "OPEN" ? null : now();
    row.purchased_by = patch.status === "OPEN" ? null : ME;
  }
  if (table === "shopping_list_items" && ("quantity" in patch || "unit" in patch) && row.needs) row.qty_manual = true;
}

const cmp = (a: any, b: any) => (typeof a === "number" && typeof b === "number" ? a - b : String(a).localeCompare(String(b)));
class Query implements PromiseLike<Res> {
  private test: ((r: Row) => boolean)[] = [];
  private sort: { c: string; asc: boolean; nf: boolean }[] = [];
  private cut: [number, number] | null = null;
  private one: "one" | "maybe" | null = null;
  private count = false;
  private op: { k: "select" | "insert" | "update" | "delete" | "upsert"; v?: any } = { k: "select" };
  constructor(private table: string) {}
  select(_c?: string, o?: { count?: string; head?: boolean }) { this.count = !!o?.count; return this; }
  insert(v: any) { this.op = { k: "insert", v }; return this; }
  upsert(v: any) { this.op = { k: "upsert", v }; return this; }
  update(v: any) { this.op = { k: "update", v }; return this; }
  delete() { this.op = { k: "delete" }; return this; }
  eq(c: string, v: any) { this.test.push((r) => r[c] === v); return this; }
  neq(c: string, v: any) { this.test.push((r) => r[c] !== v); return this; }
  gt(c: string, v: any) { this.test.push((r) => r[c] != null && cmp(r[c], v) > 0); return this; }
  gte(c: string, v: any) { this.test.push((r) => r[c] != null && cmp(r[c], v) >= 0); return this; }
  lt(c: string, v: any) { this.test.push((r) => r[c] != null && cmp(r[c], v) < 0); return this; }
  lte(c: string, v: any) { this.test.push((r) => r[c] != null && cmp(r[c], v) <= 0); return this; }
  in(c: string, v: any[]) { this.test.push((r) => v.includes(r[c])); return this; }
  is(c: string, v: any) { this.test.push((r) => (r[c] ?? null) === v); return this; }
  not(c: string, op: string, v: any) { this.test.push((r) => (op === "is" ? (r[c] ?? null) !== v : r[c] !== v)); return this; }
  ilike(c: string, v: string) { const q = v.replace(/%/g, "").toLowerCase(); this.test.push((r) => String(r[c] ?? "").toLowerCase().includes(q)); return this; }
  or(s: string) {
    const parts = s.split(/,(?=\w+\.\w+\.)/).map((x) => /^(\w+)\.(\w+)\.(.*)$/.exec(x)!);
    this.test.push((r) => parts.some(([, c, op, v]) => (op === "eq" ? String(r[c!]) === v : op === "gte" ? r[c!] != null && cmp(r[c!], v) >= 0 : op === "is" ? (r[c!] ?? null) === null : false)));
    return this;
  }
  order(c: string, o?: { ascending?: boolean; nullsFirst?: boolean }) { const asc = o?.ascending ?? true; this.sort.push({ c, asc, nf: o?.nullsFirst ?? !asc }); return this; }
  limit(n: number) { this.cut = [0, n - 1]; return this; }
  range(a: number, b: number) { this.cut = [a, b]; return this; }
  single() { this.one = "one"; return this; }
  maybeSingle() { this.one = "maybe"; return this; }
  private run(): Res {
    const all = T(this.table);
    const hit = (r: Row) => this.test.every((f) => f(r));
    let out: Row[];
    if (this.op.k === "insert" || this.op.k === "upsert") {
      out = [this.op.v].flat().map((v: Row) => ({ ...(DEFAULTS[this.table]?.() ?? { id: uid() }), created_at: now(), updated_at: now(), ...copy(v) }));
      const keyed = ["recipe_likes", "recipe_favorites"].includes(this.table);
      for (const r of out) if (!keyed || !all.some((x) => x.recipe_key === r.recipe_key && x.user_id === r.user_id)) all.push(r);
    } else if (this.op.k === "update") {
      out = all.filter(hit);
      for (const r of out) { Object.assign(r, copy(this.op.v)); touch(this.table, r, this.op.v); }
    } else if (this.op.k === "delete") {
      out = all.filter(hit);
      D()[this.table] = all.filter((r) => !out.includes(r));
      if (this.table === "receipts") for (const l of T("shopping_lists")) if (out.some((r) => r.id === l.receipt_id)) Object.assign(l, { receipt_id: null, receipt_state: "LATER" });
    } else {
      out = all.filter(hit);
      if (this.sort.length)
        out = [...out].sort((a, b) => {
          for (const s of this.sort) {
            const x = a[s.c] ?? null, y = b[s.c] ?? null;
            if (x === y) continue;
            if (x === null || y === null) return (x === null) === s.nf ? -1 : 1;
            const v = cmp(x, y);
            if (v) return s.asc ? v : -v;
          }
          return 0;
        });
    }
    const count = this.count ? out.length : undefined;
    if (this.cut) out = out.slice(this.cut[0], this.cut[1] + 1);
    if (this.one) return { data: copy(out[0] ?? null), error: !out.length && this.one === "one" ? new Error("NOT_FOUND") : null };
    return { data: copy(out), error: null, count };
  }
  then<A = Res, B = never>(ok?: ((v: Res) => A | PromiseLike<A>) | null, no?: ((e: any) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return wait().then((): Res => { try { return this.run(); } catch (error) { return { data: null, error }; } }).then(ok, no);
  }
}

/* ------------------------------------------------------------------ databázové funkcie */
const list = (id: string) => T("shopping_lists").find((l) => l.id === id) ?? fail("NOT_FOUND");
const active = (id: string) => T("shopping_sessions").find((s) => s.list_id === id && s.status === "ACTIVE");
const openItems = (id: string) => T("shopping_list_items").filter((i) => i.list_id === id && i.status === "OPEN");
const drop = (table: string, gone: Row[]) => { D()[table] = T(table).filter((r) => !gone.includes(r)); };
const num = (v: any) => (v === "" || v == null ? null : Number(v));
const keysOf = (needs: any) => (Array.isArray(needs) ? [...new Set(needs.map((n: Row) => n.r))].sort() : null);
const bare = (i: Row) => ({ name: i.name, quantity: i.quantity, unit: i.unit, note: i.note, category_id: i.category_id, recipe_keys: i.recipe_keys, needs: i.needs });
const rounded = (n: number) => Math.round(n * 100) / 100;
/** Bločky a ručné sumy v období: z nich sa počítajú Výdavky. */
const paid = (from?: string, to?: string) => T("receipts").filter((r) => r.total != null && r.purchased_on && (!from || r.purchased_on >= from) && (!to || r.purchased_on <= to));
const linesOf = (rs: Row[]) => { const ids = new Set(rs.map((r) => r.id)); return T("receipt_items").filter((i) => ids.has(i.receipt_id)); };
const total = (rs: Row[]) => rounded(rs.reduce((a, r) => a + Number(r.total), 0));
const groupSum = <X>(xs: X[], k: (x: X) => string, v: (x: X) => number) => { const m = new Map<string, { a: number; n: number }>(); for (const x of xs) { const e = m.get(k(x)) ?? { a: 0, n: 0 }; e.a += v(x); e.n++; m.set(k(x), e); } return m; };
const daily = (rs: Row[]) => [...groupSum(rs, (r) => r.purchased_on, (r) => Number(r.total))].map(([d, e]) => ({ d, a: rounded(e.a) })).sort((a, b) => a.d.localeCompare(b.d));
const months = (rs: Row[]) => [...groupSum(rs, (r) => r.purchased_on.slice(0, 7), (r) => Number(r.total))].map(([m, e]) => ({ month: `${m}-01`, amount: rounded(e.a) })).sort((a, b) => a.month.localeCompare(b.month));

const RPC: Record<string, (p: Row) => any> = {
  add_item(p) {
    const l = list(p.p_list_id);
    const dup = T("shopping_list_items").find((i) => p.p_client_op_id && i.client_op_id === p.p_client_op_id);
    if (dup) return { kind: "ITEM", id: dup.id };
    const name = String(p.p_name ?? "").trim();
    if (!name) fail("VALIDATION");
    l.completed_at = null;
    const unit = p.p_unit?.trim() || null, note = p.p_note?.trim() || null;
    const same = !note && openItems(l.id).find((i) => !i.needs && !i.note && i.name.toLowerCase() === name.toLowerCase() && (i.unit ?? "ks") === (unit ?? "ks"));
    if (same) {
      const added = p.p_quantity ?? 1;
      same.quantity = (same.quantity ?? 1) + added;
      return { kind: "ITEM", id: same.id, merged: true, quantity: same.quantity, unit: same.unit, added };
    }
    const row = { ...ITEM, id: uid("i"), list_id: l.id, name, quantity: p.p_quantity ?? null, unit, note, category_id: p.p_category_id ?? p.p_category_guess ?? "other", client_op_id: p.p_client_op_id ?? null, created_at: now(), updated_at: now() };
    T("shopping_list_items").push(row);
    return { kind: "ITEM", id: row.id };
  },
  start_shopping(p) {
    const s = active(p.p_list_id);
    if (s) return s;
    const row = { id: uid("s"), list_id: list(p.p_list_id).id, household_id: HID, shopper_id: ME, status: "ACTIVE", started_at: now(), ended_at: null, expires_at: new Date(Date.now() + 7_200_000).toISOString(), created_at: now() };
    T("shopping_sessions").push(row);
    return row;
  },
  end_shopping(p) {
    const s = T("shopping_sessions").find((x) => x.id === p.p_session_id) ?? fail("NOT_FOUND");
    if (s.status === "ACTIVE") {
      Object.assign(s, { status: "ENDED", ended_at: now() });
      if (!openItems(s.list_id).length) list(s.list_id).completed_at = now();
    }
    return s;
  },
  finish_shopping(p) {
    const s = T("shopping_sessions").find((x) => x.id === p.p_session_id) ?? fail("NOT_FOUND");
    const l = list(s.list_id);
    let id: string | null = null;
    const left = T("shopping_list_items").filter((i) => i.list_id === l.id && (i.status === "OPEN" || (i.status === "UNAVAILABLE" && i.purchased_at >= s.started_at)));
    if (p.p_unbought === "MOVE" && left.length) {
      id = uid("l");
      T("shopping_lists").push({ ...LIST, id, name: l.name, planned_for: [l.planned_for ?? "", plus(1)].sort().pop(), store_key: l.store_key, created_at: now(), updated_at: now() });
      for (const i of left) if (i.status === "OPEN") i.list_id = id; else T("shopping_list_items").push({ ...i, id: uid("i"), list_id: id, status: "OPEN", purchased_at: null, purchased_by: null });
    }
    RPC.end_shopping!(p);
    return id;
  },
  move_item(p) {
    const it = T("shopping_list_items").find((i) => i.id === p.p_item_id) ?? fail("NOT_FOUND");
    let to = p.p_target_list as string | undefined;
    if (!to) { to = uid("l"); T("shopping_lists").push({ ...LIST, id: to, name: p.p_new_name, planned_for: plus(1), created_at: now(), updated_at: now() }); } else list(to).completed_at = null;
    Object.assign(it, { list_id: to, status: "OPEN", purchased_at: null });
    return to;
  },
  plan_recipes(p) {
    let id = p.p_list_id as string | null;
    const n = { items: 0, skipped: 0, merged: 0 };
    if (!id && p.p_new_list) {
      id = uid("l");
      T("shopping_lists").push({ ...LIST, id, name: p.p_new_list.name, planned_for: p.p_new_list.planned_for || null, note: p.p_new_list.note || null, created_at: now(), updated_at: now() });
    }
    for (const it of p.p_items as Row[]) {
      const cur = it.merge_id && T("shopping_list_items").find((i) => i.id === it.merge_id && i.status === "OPEN");
      if (cur) {
        if (!cur.qty_manual) Object.assign(cur, { quantity: num(it.merge_quantity), unit: it.merge_unit || null });
        Object.assign(cur, { note: it.merge_note || null, ...(it.merge_needs ? { needs: copy(it.merge_needs), recipe_keys: keysOf(it.merge_needs) } : {}) });
        n.merged++;
        continue;
      }
      if (!it.name) { n.skipped++; continue; }
      T("shopping_list_items").push({ ...ITEM, id: uid("i"), list_id: id, name: it.name.trim(), quantity: num(it.quantity), unit: it.unit || null, note: it.note || null, category_id: it.category_id || "other", recipe_keys: it.recipes ?? keysOf(it.needs), needs: copy(it.needs ?? null), created_at: now(), updated_at: now() });
      n.items++;
    }
    for (const r of p.p_recipes as Row[]) {
      const old = T("recipe_plans").filter((x) => x.status === "PENDING" && x.recipe_key === r.key && !x.leftover_of);
      const rest = T("recipe_plans").filter((x) => x.status === "PENDING" && old.some((o) => o.id === x.leftover_of));
      old.forEach((x) => (x.status = "DISMISSED"));
      const pid = uid("pl");
      // navarené dopredu: bez poľa „leftover“ ostáva (pri presune na neskôr sa posunie za deň varenia), inak podľa neho
      for (const x of rest) if ("leftover" in r) x.status = "DISMISSED"; else Object.assign(x, { leftover_of: pid, planned_on: r.day && x.planned_on <= r.day ? iso(new Date(new Date(`${r.day}T12:00:00`).getTime() + 86_400_000)) : x.planned_on });
      T("recipe_plans").push({ ...PLAN, id: pid, recipe_key: r.key, recipe_name: r.name, portions: r.portions, list_id: id, planned_on: r.day || null, home: copy(r.home ?? null), meal: r.meal ?? null, created_at: now() });
      if (r.leftover) RPC.plan_leftover!({ p_plan_id: pid, p_day: r.leftover });
    }
    return { list_id: id, requests: 0, ...n };
  },
  cook_recipe(p) {
    let x = [...T("recipe_plans")].reverse().find((y) => y.recipe_key === p.p_recipe_key && y.status === "PENDING" && !y.leftover_of);
    if (!x) T("recipe_plans").push((x = { ...PLAN, id: uid("pl"), recipe_key: p.p_recipe_key, recipe_name: p.p_recipe_name, portions: p.p_portions, created_at: now() }));
    Object.assign(x, { status: "COOKED", cooked_at: now(), cooked_by: ME, portions: p.p_portions, cook_seconds: p.p_seconds });
    return x.id;
  },
  set_recipe_plan_status(p) { const x = T("recipe_plans").find((y) => y.id === p.p_plan_id) ?? fail("NOT_FOUND"); x.status = p.p_status; },
  remove_recipe_plan(p) {
    const x = T("recipe_plans").find((y) => y.id === p.p_plan_id) ?? fail("NOT_FOUND");
    x.status = "DISMISSED";
    for (const y of T("recipe_plans")) if (y.leftover_of === x.id && y.status === "PENDING") y.status = "DISMISSED";
    const gone = T("shopping_list_items").filter((i) => (p.p_item_ids ?? []).includes(i.id) && i.status === "OPEN");
    drop("shopping_list_items", gone);
    return { removed: gone.map(bare) };
  },
  remove_list_recipe(p) {
    const gone = openItems(p.p_list_id).filter((i) => (p.p_item_ids ?? []).includes(i.id));
    drop("shopping_list_items", gone);
    if (p.p_updates?.length) RPC.plan_recipes!({ p_list_id: p.p_list_id, p_new_list: null, p_items: p.p_updates, p_recipes: [] });
    const mine = T("recipe_plans").filter((x) => x.list_id === p.p_list_id && x.recipe_key === p.p_recipe_key && x.status === "PENDING");
    const off = mine.filter((x) => !x.planned_on || p.p_dismiss), loose = mine.filter((x) => !off.includes(x));
    const res = { removed: gone.map(bare), dismissed: copy(off), detached: copy(loose) };
    off.forEach((x) => (x.status = "DISMISSED"));
    loose.forEach((x) => (x.list_id = null));
    return res;
  },
  set_item_home(p) {
    const it = T("shopping_list_items").find((i) => i.id === p.p_item_id) ?? fail("NOT_FOUND");
    const k = it.needs?.[0]?.k ?? it.name.toLowerCase();
    for (const x of T("recipe_plans")) if (x.list_id === it.list_id && x.status === "PENDING" && keysOf(it.needs)?.includes(x.recipe_key)) x.home = [...(x.home ?? []).filter((h: Row) => h.k !== k), { k, n: it.name }];
    drop("shopping_list_items", [it]);
    return { ...bare(it), k };
  },
  unset_item_home(p) {
    const it = p.p_item;
    T("shopping_list_items").push({ ...ITEM, ...bare(it), id: uid("i"), list_id: p.p_list_id, created_at: now(), updated_at: now() });
    for (const x of T("recipe_plans")) if (x.list_id === p.p_list_id && x.home) x.home = x.home.filter((h: Row) => h.k !== it.k);
  },
  merge_lists(p) {
    const res: Row = { sources: p.p_sources, items: [], plans: [] };
    for (const s of p.p_sources as string[]) {
      for (const i of openItems(s)) { res.items.push({ id: i.id, from: s }); i.list_id = p.p_target; }
      for (const x of T("recipe_plans")) if (x.list_id === s && x.status === "PENDING") { res.plans.push({ id: x.id, from: s }); x.list_id = p.p_target; }
      list(s).is_archived = true;
    }
    return res;
  },
  unmerge_lists(p) {
    for (const s of p.p_undo.sources) list(s).is_archived = false;
    for (const [t, xs] of [["shopping_list_items", p.p_undo.items], ["recipe_plans", p.p_undo.plans]] as const) for (const x of xs) { const r = T(t).find((y) => y.id === x.id); if (r) r.list_id = x.from; }
  },
  set_receipt_later(p) { const l = list(p.p_list_id); if (l.receipt_state !== "ATTACHED") l.receipt_state = p.p_later ? "LATER" : "NONE"; },
  add_trip_expense(p) {
    const l = list(p.p_list_id), name = p.p_store || l.name;
    const r = { id: uid("r"), household_id: HID, category_id: "other", created_at: now(), updated_at: now(), currency: "EUR", discount_total: null, duplicate_of: null, error_text: null, image_checksum: "", image_path: "", items_sum: 0, list_id: l.id, match_score: null, origin: "MANUAL", purchased_on: iso(new Date(l.completed_at ?? now())), purchased_time: null, queued_at: null, read_attempts: 0, read_started_at: null, review_reason: null, source: "APP", status: "OK", store_key: name.toLowerCase(), store_name: name, total: p.p_amount, uploaded_by: ME };
    T("receipts").push(r);
    Object.assign(l, { receipt_id: r.id, receipt_state: "ATTACHED" });
    return r.id;
  },
  frequent_items(p) {
    const m = groupSum(T("shopping_list_items").filter((i) => i.status === "PURCHASED"), (i) => `${i.name}|${i.category_id}`, () => 1);
    return [...m].map(([k, e]) => ({ name: k.split("|")[0], category_id: k.split("|")[1], times: e.n })).sort((a, b) => b.times - a.times).slice(0, p.p_limit ?? 60);
  },
  staple_items(p) { return RPC.frequent_items!({ p_limit: p.p_limit ?? 12 }).filter((x: Row) => x.times >= 3); },
  item_catalog: () => T("catalog"),
  set_pantry(p) { T("households")[0]!.pantry = p.p_keys; },
  set_budget(p) { const b = T("budgets")[0]; if (b) b.amount = p.p_amount; },
  health_data() {
    const trips = T("shopping_lists").filter((l) => l.completed_at).map((l) => ({ d: iso(new Date(l.completed_at)), items: T("shopping_list_items").filter((i) => i.list_id === l.id && i.status === "PURCHASED").map((i) => [i.name, i.category_id]) })).filter((x) => x.items.length);
    return { trips: trips.sort((a, b) => a.d.localeCompare(b.d)), cooked: T("recipe_plans").filter((x) => x.status === "COOKED").map((x) => ({ d: iso(new Date(x.cooked_at)), key: x.recipe_key })) };
  },
  analytics_overview(p) {
    const now_ = paid(p.p_from, p.p_to), prev = paid(p.p_prev_from, p.p_prev_to), lines = linesOf(now_), before = linesOf(prev);
    const cats = groupSum(lines, (i) => i.category_id, (i) => i.line_total), catsB = groupSum(before, (i) => i.category_id, (i) => i.line_total);
    const st = groupSum(now_, (r) => r.store_name, (r) => Number(r.total)), stB = groupSum(prev, (r) => r.store_name, (r) => Number(r.total));
    return {
      total: total(now_), receipts: now_.length, days: new Set(now_.map((r) => r.purchased_on)).size, items: lines.length, discounts: 0, deposits: 0,
      prev_total: total(prev), prev_receipts: prev.length, offset_days: null, prev_cut: p.p_prev_to, prev_to_date: total(prev), daily: daily(now_), prev_daily: daily(prev),
      categories: [...cats].map(([id, e]) => ({ id, amount: rounded(e.a), items: e.n, prev_amount: rounded(catsB.get(id)?.a ?? 0) })).sort((a, b) => b.amount - a.amount),
      stores: [...st].map(([name, e]) => ({ key: name.toLowerCase(), name, amount: rounded(e.a), receipts: e.n, prev_amount: rounded(stB.get(name)?.a ?? 0), last_date: now_.filter((r) => r.store_name === name).map((r) => r.purchased_on).sort().pop() ?? null })).sort((a, b) => b.amount - a.amount),
      months: months(paid()), price_changes: [], restock: [], budgets: [{ category_id: null, amount: T("budgets")[0]?.amount ?? 0, spent: total(now_) }], pending_review: 0, suspect_dates: 0, uncategorized: 0, unnormalized: 0,
    };
  },
  analytics_daily(p) { const r = paid(p.p_from, p.p_to); return { first: paid().map((x) => x.purchased_on).sort()[0] ?? null, days: daily(p.p_store_key ? r.filter((x) => x.store_key === p.p_store_key) : r) }; },
  analytics_products: () => [], analytics_missing_sizes: () => [], analytics_price_store: () => [], list_price_hints: () => [], pack_review: () => [], receipt_match_suggestions: () => [], receipt_match_candidates: () => [],
  estimate_accuracy: () => null, save_list_estimate: () => null, log_voice_live: () => null, log_client_error: () => null, answer_pack: () => null,

  /* ---- len návrh: v databáze zatiaľ neexistujú (pozri dokumentáciu k náhľadu) ---- */
  plan_leftover(p) {
    const x = T("recipe_plans").find((y) => y.id === p.p_plan_id) ?? fail("NOT_FOUND");
    const had = T("recipe_plans").filter((y) => y.leftover_of === x.id && y.status === "PENDING");
    had.forEach((y) => (y.status = "DISMISSED"));
    if (p.p_day) T("recipe_plans").push({ ...PLAN, id: uid("pl"), recipe_key: x.recipe_key, recipe_name: x.recipe_name, portions: x.portions, planned_on: p.p_day, meal: x.meal, leftover_of: x.id, created_at: now() });
  },
  set_taste(p) {
    drop("recipe_taste", T("recipe_taste").filter((x) => x.recipe_key === p.p_recipe_key));
    if (p.p_again != null || p.p_note) T("recipe_taste").push({ id: uid("t"), household_id: HID, recipe_key: p.p_recipe_key, again: p.p_again, note: p.p_note || null, updated_at: now() });
  },
  set_used_up(p) {
    drop("used_up", T("used_up").filter((x) => x.name_key === p.p_name_key && x.bought_on === p.p_bought_on));
    if (p.p_used) T("used_up").push({ household_id: HID, name_key: p.p_name_key, bought_on: p.p_bought_on, created_at: now() });
  },
};

const session = { access_token: "nahlad", refresh_token: "nahlad", token_type: "bearer", expires_in: 3600, user: { id: ME, email: "nina@example.com", app_metadata: {}, user_metadata: { display_name: "Nina" }, aud: "authenticated", created_at: "2026-11-01T10:00:00Z" } };
const channel = { on: () => channel, subscribe: (f?: (s: string) => void) => { setTimeout(() => f?.("SUBSCRIBED"), 50); return channel; }, unsubscribe: async () => "ok", send: async () => "ok", track: async () => "ok", presenceState: () => ({}) };

export const supabase: any = {
  from: (table: string) => new Query(table),
  rpc: (name: string, params: Row = {}) =>
    wait().then((): Res => {
      const f = RPC[name];
      if (!f) return { data: null, error: only() };
      try { return { data: copy(f(params) ?? null), error: null }; } catch (error) { return { data: null, error }; }
    }),
  auth: {
    getSession: async () => ({ data: { session }, error: null }),
    getUser: async () => ({ data: { user: session.user }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signOut: async () => ({ error: only() }), signUp: async () => ({ data: {}, error: only() }), signInWithPassword: async () => ({ data: {}, error: only() }), signInWithOAuth: async () => ({ data: {}, error: only() }), resetPasswordForEmail: async () => ({ error: only() }), updateUser: async () => ({ error: only() }),
  },
  channel: () => channel,
  removeChannel: async () => "ok",
  functions: { invoke: async () => ({ data: null, error: only() }) },
  storage: { from: () => ({ createSignedUrl: async () => ({ data: null, error: only() }), upload: async () => ({ data: null, error: only() }), remove: async () => ({ data: null, error: null }) }) },
};
