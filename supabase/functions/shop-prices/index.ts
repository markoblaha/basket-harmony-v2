// Ceny, balenia a výživa z e-shopu Košík.sk. Volá ju len databáza (dispatch_shop_prices) s tajným kľúčom.
// Telo: { n } – koľko najdlhšie neoverených druhov (shop_kinds) overiť, najviac 4.
// Berie len fakty (názov, cena, veľkosť, záloha, výživa, alergény), nie fotky ani popisy. Ide pomaly (pauza medzi
// požiadavkami). Keď e-shop neodpovie, staré ceny ostanú a chyba sa zapíše do shop_kinds.error.
import { createClient } from "npm:@supabase/supabase-js@2";

const API = "https://www.kosik.sk/api/front";
const KEEP = 12;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const num = (v: unknown) => {
  const x = Number(String(v ?? "").replace(",", ".").replace(/[^0-9.]/g, ""));
  return Number.isFinite(x) && String(v ?? "").trim() !== "" ? x : null;
};

type Item = {
  id: number; name: string; url: string; price: number; recommendedPrice: number | null; returnablePackagePrice: number | null;
  brand: { name: string } | null; productQuantity: { value: number | null; unit: string | null } | null;
};
const UNIT: Record<string, [string, number]> = { g: ["g", 1], kg: ["g", 1000], ml: ["ml", 1], cl: ["ml", 10], l: ["ml", 1000], ks: ["ks", 1] };

async function get(path: string) {
  const r = await fetch(API + path, { headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; generic-client)" }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP_${r.status}`);
  return await r.json();
}

function rowOf(x: Item) {
  const u = UNIT[x.productQuantity?.unit ?? ""];
  const v = Number(x.productQuantity?.value ?? 0);
  return {
    id: x.id, name: x.name.trim(), brand: x.brand?.name ?? null, url: x.url,
    price: Math.round(x.price * 100) / 100,
    regular_price: Math.round(Math.max(x.recommendedPrice ?? 0, x.price) * 100) / 100,
    size_value: u && v > 0 ? Math.round(v * u[1] * 10) / 10 : null,
    size_unit: u && v > 0 ? u[0] : null,
    deposit: x.returnablePackagePrice ?? 0,
    seen_at: new Date().toISOString(),
  };
}

const NUTRI: [RegExp, string][] = [
  [/nasyten/, "sat"], [/cukr/, "sugar"], [/^tuk/, "fat"], [/sacharid/, "carbs"], [/bielkov/, "protein"], [/^sol/, "salt"], [/vlaknin/, "fiber"],
];
// deno-lint-ignore no-explicit-any
function detailOf(d: any) {
  const nv = d?.nutritionalValues;
  const out: Record<string, number> = {};
  if (Number(nv?.valuesPerGrams) === 100)
    for (const v of nv.values ?? []) {
      const t = plain(String(v.title ?? "")), x = num(v.value);
      if (x == null) continue;
      const key = /energ/.test(t) ? (v.unit === "kcal" ? "kcal" : v.unit === "kJ" ? "kj" : null) : NUTRI.find(([re]) => re.test(t))?.[1];
      if (key && out[key] === undefined) out[key] = x;
    }
  const g = (d?.parameterGroups ?? []).find((p: { title?: string }) => /alerg/.test(plain(p.title ?? "")));
  const allergens = g ? g.items.filter((i: { value?: string }) => /^ano/.test(plain(i.value ?? ""))).map((i: { title: string }) => i.title) : null;
  return { nutrition: Object.keys(out).length ? out : null, allergens, detail_at: new Date().toISOString() };
}

Deno.serve(async (req) => {
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: ok } = await db.rpc("check_worker_secret", { p_secret: req.headers.get("x-worker-secret") });
  if (ok !== true) return json({ error: "FORBIDDEN" }, 403);
  const body = await req.json().catch(() => ({}));
  const n = Math.min(4, Math.max(1, Number(body?.n) || 1));
  const { data: kinds, error } = await db.from("shop_kinds").select("id, slug, inc, exc").order("checked_at", { ascending: true, nullsFirst: true }).limit(n);
  if (error) return json({ error: error.message }, 500);
  // hneď označiť, aby súbežné volanie nebralo tie isté druhy
  await db.from("shop_kinds").update({ checked_at: new Date().toISOString() }).in("id", (kinds ?? []).map((k) => k.id));

  const done: Record<string, number | string> = {};
  for (const k of kinds ?? []) {
    try {
      const page = await get(`/page/products/flexible?vendor=1&slug=${encodeURIComponent(k.slug)}&limit=30&page_display=full&platform=web`);
      const inc = k.inc ? new RegExp(k.inc) : null, exc = k.exc ? new RegExp(k.exc) : null;
      const fit = ((page.products?.items ?? []) as Item[]).filter((x) => x.price > 0 && (!inc || inc.test(plain(x.name))) && !exc?.test(plain(x.name)));
      // bio je drahšia výnimka – berie sa, len keď nič iné nie je
      const usual = fit.filter((x) => !/\bbio\b/.test(plain(x.name)));
      const rows = (usual.length ? usual : fit).map(rowOf);
      // najpredávanejšie aj najlacnejšie (lacnejšia značka rozhoduje o odhade)
      const cheap = [...rows].sort((a, b) => a.regular_price - b.regular_price).slice(0, KEEP / 2);
      const keep = [...new Map([...rows.slice(0, KEEP), ...cheap].map((r) => [r.id, r])).values()];
      if (!keep.length) throw new Error("EMPTY");
      const up = await db.from("shop_products").upsert(keep);
      if (up.error) throw new Error(up.error.message);
      const set = await db.from("shop_kinds").update({ product_ids: keep.map((r) => r.id), error: null }).eq("id", k.id);
      if (set.error) throw new Error(set.error.message);
      done[k.id] = keep.length;

      const { data: todo } = await db.from("shop_products").select("id, url").in("id", keep.map((r) => r.id)).is("detail_at", null);
      for (const p of todo ?? []) {
        await wait(250);
        try {
          const d = await get(`/product/slug${p.url}`);
          await db.from("shop_products").update(detailOf(d.product?.detail)).eq("id", p.id);
        } catch (e) {
          console.error("detail", p.id, String(e)); // skúsi sa pri ďalšom overení druhu
        }
      }
    } catch (e) {
      const msg = String((e as Error).message ?? e).slice(0, 200);
      console.error("shop-prices", k.id, msg);
      await db.from("shop_kinds").update({ error: msg }).eq("id", k.id);
      done[k.id] = msg;
    }
  }
  return json({ done });
});
