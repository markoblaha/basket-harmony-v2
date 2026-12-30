/**
 * Dáta pre hlasový nákup: rozbor vety cez AI (so zálohou), predajne domácnosti
 * a uloženie nadiktovaného zoznamu do Nákupu.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { currentHouseholdId } from "@/features/household/current";
import { guessCategory, normalizeName } from "@/lib/categories";
import { listKeys } from "@/features/lists/api";
import { countOf, isCountable, qtyLabel, sameProduct } from "@/features/lists/qty";
import type { RecipeDraft } from "@/features/recipes/api";
import { VOICE_UNITS, type VoiceOp, type VoiceUnit } from "./parse";

/** Položka rozdiktovaného zoznamu (žije v prehliadači, kým nedáš Hotovo). */
export type DraftItem = {
  id: string;
  name: string;
  quantity: number | null;
  unit: VoiceUnit | null;
  categoryId: string | null;
  status: "ok" | "needs_qty" | "unclear";
  suggestions: string[];
  /** Poznámka k položke v zozname (napr. „Na recept: Hovädzí guláš“). */
  note?: string;
  /** Surovina z receptu, ktorý sa v hlasovom režime vybral (id karty receptu). */
  recipeCard?: string;
};

const DEFAULT_STORES = ["Lidl", "Kaufland", "Billa", "Tesco", "Terno", "Coop Jednota"];

/** Predajne, kam domácnosť chodí najčastejšie (podľa bločkov), doplnené o bežné reťazce. */
export function useKnownStores(householdId: string) {
  return useQuery({
    queryKey: ["voice-stores", householdId],
    staleTime: 10 * 60_000,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from("receipts")
        .select("store_name")
        .eq("household_id", householdId)
        .not("store_name", "is", null)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      const counts = new Map<string, { name: string; n: number }>();
      for (const r of data as { store_name: string | null }[]) {
        const name = (r.store_name ?? "").trim();
        if (!name) continue;
        // „LIDL SK v.o.s.“ aj „Lidl“ → jedna predajňa s pekným názvom zo zoznamu bežných reťazcov.
        const known = DEFAULT_STORES.find((s) => normalizeName(name).startsWith(normalizeName(s).split(" ")[0]!));
        const label = known ?? name.split(/\s+/).slice(0, 2).join(" ");
        const key = normalizeName(label);
        const e = counts.get(key) ?? { name: label, n: 0 };
        e.n++;
        counts.set(key, e);
      }
      const top = [...counts.values()].sort((a, b) => b.n - a.n).map((e) => e.name);
      return [...new Set([...top, ...DEFAULT_STORES])].slice(0, 6);
    },
    placeholderData: DEFAULT_STORES,
  });
}

type ServerOp = {
  op: "add" | "change" | "remove" | "done";
  name: string | null;
  target: string | null;
  quantity: number | null;
  unit: string | null;
  delta: number | null;
  category_id: string | null;
  status: "ok" | "needs_qty" | "unclear";
  suggestions: string[];
};

const asUnit = (u: string | null): VoiceUnit | null => (VOICE_UNITS.includes(u as VoiceUnit) ? (u as VoiceUnit) : null);

function fromServer(ops: ServerOp[]): VoiceOp[] {
  const out: VoiceOp[] = [];
  for (const o of ops) {
    if (o.op === "done") out.push({ op: "done" });
    else if (o.op === "remove" && o.target) out.push({ op: "remove", target: o.target });
    else if (o.op === "change" && o.target)
      out.push({ op: "change", target: o.target, quantity: o.quantity, unit: asUnit(o.unit), delta: o.delta, name: o.name });
    else if (o.op === "add" && o.name)
      out.push({
        op: "add",
        name: o.name,
        quantity: o.quantity,
        unit: asUnit(o.unit) ?? (o.quantity && o.quantity % 1 === 0 ? "ks" : null),
        categoryId: o.category_id,
        status: o.status,
        suggestions: o.suggestions ?? [],
      });
  }
  return out;
}

/** Limit AI: AI_LIMIT = veľa viet za krátky čas, AI_MONTH_LIMIT = denný strop celej appky (server AI_GLOBAL_LIMIT; rozpočet domácnosti zrušený 1. 12. 2026). */
export type AiLimit = "AI_LIMIT" | "AI_MONTH_LIMIT";
export const isAiLimit = (code: unknown): code is AiLimit => code === "AI_LIMIT" || code === "AI_MONTH_LIMIT";

/** Kód chyby z edge funkcie ({ error: "KÓD" } v odpovedi s chybovým stavom). */
export async function functionErrorCode(error: unknown): Promise<string | null> {
  const res = (error as { context?: { json?: () => Promise<unknown> } } | null)?.context;
  if (!res?.json) return null;
  try {
    const body = (await res.json()) as { error?: unknown } | null;
    // Denný strop AI celej appky (audit N-1) sa pre človeka správa ako vyčerpaná rezerva: do zajtra sa píše ručne.
    if (body?.error === "AI_GLOBAL_LIMIT") return "AI_MONTH_LIMIT";
    return typeof body?.error === "string" ? body.error : null;
  } catch {
    return null;
  }
}

/**
 * Výsledok AI: operácie so zoznamom, jedlá, ktoré chce človek uvariť, a obchod, ak ho povedal.
 * intent "other" = veta nie je nákup (rozhovor, televízor, šum) – nič sa nepridá.
 */
export type Interpretation = { transcript: string; intent: "list" | "other"; ops: VoiceOp[]; cook: string[]; store: string | null };

const draftItems = (items: DraftItem[]) => items.map((i) => ({ name: i.name, qty: i.quantity ? qtyLabel(i.quantity, i.unit) : "-" }));

/** null = nepodarilo sa (bez internetu, chyba); AiLimit = domácnosť vyčerpala limit AI. */
async function callParse(body: Record<string, unknown>, ms: number): Promise<Interpretation | AiLimit | null> {
  try {
    const call = supabase.functions.invoke("parse-voice", { body: { ...body, household_id: currentHouseholdId() } });
    const timeout = new Promise<never>((_, reject) => setTimeout(() => reject(new Error("TIMEOUT")), ms));
    const { data, error } = await Promise.race([call, timeout]);
    if (error) {
      const code = await functionErrorCode(error);
      return isAiLimit(code) ? code : null;
    }
    if (!Array.isArray(data?.ops)) return null;
    return {
      transcript: typeof data.transcript === "string" ? data.transcript.trim() : "",
      intent: data.intent === "other" ? "other" : "list",
      ops: fromServer(data.ops as ServerOp[]),
      // Názov jedla s veľkým písmenom („bábovka“ → „Bábovka“) – AI ho niekedy vráti malým.
      cook: (Array.isArray(data.cook) ? data.cook : [])
        .filter((x: unknown): x is string => typeof x === "string" && !!x.trim())
        .map((x: string) => x.trim()[0]!.toLocaleUpperCase("sk-SK") + x.trim().slice(1))
        .slice(0, 3),
      store: typeof data.store === "string" && data.store.trim() ? data.store.trim() : null,
    };
  } catch {
    return null;
  }
}

/**
 * Veta → operácie od AI (rozumie skloňovaniu, delí vety bez čiarok, pozná tovar na váhu).
 * Hovorenú vetu AI najprv posúdi, či je to vôbec nákup (mikrofón počuje aj rozhovor okolo);
 * napísaný text (typed) je zámerný a nefiltruje sa.
 * Vráti null, ak neodpovie do 8 s (server skúša najviac 7 s) alebo zlyhá – vtedy ostane okamžitý lokálny rozbor.
 */
export function interpretAI(text: string, items: DraftItem[], target: string | null, vocab: string[] = [], typed = false) {
  return callParse({ text, target, items: draftItems(items), vocab: vocab.slice(0, 120), source: typed ? "typed" : "speech" }, 8000);
}

/**
 * Nahrávka → prepis aj operácie naraz (iPhone a appka z plochy, kde prehliadač reč nerozpozná).
 * null = nepodarilo sa (bez internetu, chyba) – obrazovka to ukáže.
 */
export function interpretAudio(audio: { mime: string; data: string }, items: DraftItem[], target: string | null, vocab: string[] = []) {
  // vocab = čo domácnosť často kupuje – podľa toho AI rozhodne nejasne vyslovené slovo.
  return callParse({ audio, target, items: draftItems(items), vocab: vocab.slice(0, 120) }, 15000);
}

/** Čo uloženie spravilo s jedným riadkom – podľa toho ho Vrátiť zruší. */
export type UndoStep = { id: string } & ({ kind: "new" } | { kind: "more"; by: number } | { kind: "was"; quantity: number | null; unit: string | null });
export type SaveResult = { listId: string; added: number; merged: number; requests: number; created: boolean; steps: UndoStep[] };

/**
 * Hotovo → zoznam v Nákupe, presne ako keby ho niekto vyklikal:
 * do existujúceho zoznamu (listId), alebo vždy nový zoznam s daným názvom; položky cez
 * add_item (pravidlá – napr. žiadosť, keď práve nakupuje niekto iný – rozhodne databáza).
 * Rovnaký kusový produkt, ktorý už v zozname je, sa iba navýši.
 */
export function useSaveVoiceList(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      name,
      listId: target,
      date,
      items,
      isPrivate = false,
      storeKey = null,
    }: {
      /** Názov nového zoznamu (pri existujúcom sa nepoužije). */
      name: string;
      listId: string | null;
      date: string;
      items: DraftItem[];
      /** Nový zoznam len pre mňa („Iba ja“). */
      isPrivate?: boolean;
      /** Obchod nového zoznamu (kľúč) – podľa neho sa odhadujú ceny aj pri vlastnom názve. */
      storeKey?: string | null;
    }): Promise<SaveResult> => {
      let listId = target ?? undefined;
      const created = !listId;
      if (!listId) {
        const ins = await supabase.from("shopping_lists").insert({ household_id: householdId, name, planned_for: date, is_private: isPrivate, store_key: storeKey }).select("id").single();
        if (ins.error) throw ins.error;
        listId = ins.data.id;
      }
      // len vlastné položky: surovina z receptov sa nenavyšuje (vlastná je samostatná, v nákupe sú spolu v jednom riadku)
      const open = await supabase.from("shopping_list_items").select("id, name, quantity, unit").eq("list_id", listId).eq("status", "OPEN").is("needs", null).is("recipe_keys", null);
      if (open.error) throw open.error;

      let added = 0;
      let merged = 0;
      let requests = 0;
      const steps: UndoStep[] = [];
      // Najstaršia nadiktovaná položka ide do zoznamu prvá (na obrazovke je navrchu najnovšia).
      for (const it of [...items].reverse()) {
        const existing = open.data.find((o) => sameProduct(o.name, it.name) && isCountable(o.unit) && isCountable(it.unit));
        if (existing) {
          const quantity = countOf(existing.quantity) + countOf(it.quantity);
          const upd = await supabase.from("shopping_list_items").update({ quantity }).eq("id", existing.id);
          if (upd.error) throw upd.error;
          existing.quantity = quantity;
          steps.push({ id: existing.id, kind: "more", by: countOf(it.quantity) });
          merged++;
          continue;
        }
        const { data, error } = await supabase.rpc("add_item", {
          p_list_id: listId,
          p_name: it.name,
          p_quantity: it.quantity ?? undefined,
          p_unit: it.unit ?? undefined,
          p_category_guess: it.categoryId ?? guessCategory(it.name),
          p_note: it.note || undefined,
          // ID rozdiktovanej položky: keby sa ukladanie opakovalo, položka nevznikne dvakrát.
          p_client_op_id: it.id,
        });
        if (error) throw error;
        const r = data as { kind: "ITEM" | "REQUEST"; id: string; merged?: boolean; replaced?: boolean; added?: number; prev_quantity?: number | null; prev_unit?: string | null };
        if (r.kind === "REQUEST") requests++;
        else {
          added++;
          steps.push(
            r.replaced
              ? { id: r.id, kind: "was", quantity: r.prev_quantity ?? null, unit: r.prev_unit ?? null }
              : r.merged
                ? { id: r.id, kind: "more", by: Number(r.added ?? countOf(it.quantity)) }
                : { id: r.id, kind: "new" },
          );
        }
      }
      return { listId, added, merged, requests, created, steps };
    },
    onSuccess: (r) => {
      qc.invalidateQueries({ queryKey: listKeys.lists(householdId) });
      qc.invalidateQueries({ queryKey: listKeys.items(r.listId) });
      qc.invalidateQueries({ queryKey: listKeys.stats(householdId) });
      qc.invalidateQueries({ queryKey: ["frequent"] });
    },
  });
}

/**
 * „Vrátiť“ po uložení: nový zoznam sa zruší (archivuje), v existujúcom zmiznú pridané položky a navýšené množstvá sa
 * vrátia. Recepty vybrané pri diktovaní idú preč z plánu. Žiadosť poslaná nakupujúcemu sa vrátiť nedá (rozhodne on).
 */
export function useUndoVoiceSave(householdId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ r, recipeKeys }: { r: SaveResult; recipeKeys: string[] }) => {
      if (recipeKeys.length) {
        const plans = await supabase.from("recipe_plans").select("id").eq("household_id", householdId).eq("list_id", r.listId).eq("status", "PENDING").in("recipe_key", recipeKeys);
        if (plans.error) throw plans.error;
        for (const p of plans.data) {
          const { error } = await supabase.rpc("remove_recipe_plan", { p_plan_id: p.id, p_item_ids: [] });
          if (error) throw error;
        }
      }
      if (r.created) {
        const { error } = await supabase.from("shopping_lists").update({ is_archived: true }).eq("id", r.listId);
        if (error) throw error;
        return;
      }
      const gone = r.steps.filter((s) => s.kind === "new").map((s) => s.id);
      if (gone.length) {
        const { error } = await supabase.from("shopping_list_items").delete().in("id", gone).eq("status", "OPEN");
        if (error) throw error;
      }
      // Od posledného po prvý: jeden riadok sa mohol pri ukladaní zmeniť viackrát.
      for (const s of [...r.steps].reverse()) {
        if (s.kind === "new") continue;
        let patch: { quantity: number | null; unit?: string | null };
        if (s.kind === "was") patch = { quantity: s.quantity, unit: s.unit };
        else {
          const now = await supabase.from("shopping_list_items").select("quantity").eq("id", s.id).maybeSingle();
          if (now.error) throw now.error;
          if (!now.data) continue;
          patch = { quantity: Math.max(0, Number((countOf(now.data.quantity) - s.by).toFixed(3))) || null };
        }
        const { error } = await supabase.from("shopping_list_items").update(patch).eq("id", s.id);
        if (error) throw error;
      }
    },
    onSettled: (_d, _e, { r }) =>
      Promise.all([
        qc.invalidateQueries({ queryKey: listKeys.lists(householdId) }),
        qc.invalidateQueries({ queryKey: listKeys.items(r.listId) }),
        qc.invalidateQueries({ queryKey: listKeys.stats(householdId) }),
        qc.invalidateQueries({ queryKey: ["recipe-plans"] }),
      ]),
  });
}

// ------------------------------------------------------------------ rozpracovaný zoznam

/**
 * store "" = zatiaľ bez obchodu; name = vlastný názov nového zoznamu; targetListId = pridávanie do existujúceho
 * zoznamu; date = YYYY-MM-DD, "" = deň ešte nezaznel.
 */
export type Draft = {
  store: string;
  name?: string;
  date: string;
  targetListId: string | null;
  isPrivate?: boolean;
  items: DraftItem[];
  recipes?: VoicePlan[];
  savedAt: number;
};

/** Recept vybraný v hlasovom režime: po uložení zoznamu čaká v Receptoch na uvarenie. */
export type VoicePlan = { card: string; key: string | null; name: string; portions: number; draft: RecipeDraft | null };
const draftKey = (hid: string) => `bh.voiceDraft.${hid}`;

/** Rozdiktovaný zoznam prežije zatvorenie obrazovky aj obnovenie stránky (24 h). */
export function loadDraft(hid: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(hid));
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    if (!d.items?.length || Date.now() - d.savedAt > 86_400_000) return null;
    return { ...d, store: d.store ?? "", date: d.date ?? "", targetListId: d.targetListId ?? null, recipes: d.recipes ?? [] };
  } catch {
    return null;
  }
}
export function saveDraft(hid: string, d: Draft | null) {
  try {
    if (d && d.items.length) localStorage.setItem(draftKey(hid), JSON.stringify(d));
    else localStorage.removeItem(draftKey(hid));
  } catch {
    /* súkromné okno – nevadí */
  }
}
