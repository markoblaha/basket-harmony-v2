import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { haptic } from "@/components/kit";
import { useToast } from "@/components/toast";
import { useFlip } from "@/components/motion";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useListTitle } from "@/features/lists/useListTitle";
import { useFrequentItems, useLists } from "@/features/lists/api";
import { NewListSheet, type NewListValues } from "@/features/lists/NewListSheet";
import { useOpenLists } from "@/features/lists/openLists";
import { useEstimator } from "@/features/lists/estimate";
import { fmtQty } from "@/features/lists/ListParts";
import { useTheme } from "@/theme/ThemeProvider";
import { E, I, IB } from "@/mockup/ui";
import { HelpBtn } from "@/features/help/Help";
import { useKeyboardHeight } from "@/mockup/Sheet";
import { PickSheet } from "@/mockup/PickSheet";
import { Btn, STORES, eur, listStoreKey, storeKeyOf } from "@/mockup/kit";
import { dayLabel, isoDay, listDay } from "@/features/lists/dates";
import { usePlanRecipes, useSaveRecipe } from "@/features/recipes/api";
import { usePantry } from "@/features/recipes/mk";
import { guessCategory, normalizeName } from "@/lib/categories";
import { formatDateTime, t, tn } from "@/i18n";
import { errorMessage } from "@/lib/errors";
import { getSetting } from "@/lib/settings";
import {
  interpretAI,
  interpretAudio,
  isAiLimit,
  type AiLimit,
  loadDraft,
  saveDraft,
  useKnownStores,
  useSaveVoiceList,
  type Draft,
  type DraftItem,
  type Interpretation,
  type SaveResult,
  type VoicePlan,
} from "./api";
import { cleanStore, isChatter, isVocabEcho, keepSaidWords, parseLocal, splitDay, splitStore, tooLong, type VoiceOp } from "./parse";

/** Názvy od AI zúžené na to, čo zaznelo (pravidlo „appka nič nedomýšľa“). */
const asSaid = (ops: VoiceOp[], text: string): VoiceOp[] =>
  // „v sobotu“ je deň nákupu, nie tovar
  (text ? ops.map((o) => (o.op === "add" ? { ...o, name: keepSaidWords(o.name, text) } : o)) : ops).filter((o) => o.op !== "add" || !!splitDay(o.name).rest);
import { applyOps, catalogOnly, diff, findItem, reconcile, undo, type Effect } from "./engine";
import { isRealDish, recipeCommand, splitCook } from "./recipeVoice";
import { useSpeech } from "./useSpeech";
import { primeAudio, recorderSupported, useRecorder, type StreamSink } from "./useRecorder";
import { LiveTranscriber } from "./live";
import { PlanRow, RecipeCardView, cardItems, cardPlan, cardRows, toggled, useRecipeCards, type Card } from "./VoiceRecipe";

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const hasSpeech = () => {
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
  return !!(w.SpeechRecognition ?? w.webkitSpeechRecognition);
};

/**
 * Ako počúvame: rozpoznávanie reči v prehliadači (Chrome, Android – živý prepis),
 * alebo nahrávanie po vetách s prepisom cez AI (iPhone, appka z plochy, kde prehliadač
 * reč nerozpozná alebo sa pýta pri každej vete).
 */
type Engine = "speech" | "rec" | "none";
// Prednostne nahrávanie – rozpoznávanie reči v prehliadači pri každom spustení a zastavení pípne.
const firstEngine = (): Engine => (recorderSupported() ? "rec" : hasSpeech() ? "speech" : "none");

/** info = údaje nového zoznamu počas diktovania; finish = to isté po „Ďalej“; pick = výber zoznamu (pickEnd po „Ďalej“). */
type Modal = "info" | "finish" | "pick" | "pickEnd" | "unsure" | "recipes" | null;
/** „Hotovo“ počká na poslednú vetu, ktorá sa ešte spracúva – najviac toľkoto. */
const LAST_WORD_MS = 9000;

/**
 * Po toľkých vetách za sebou, ktoré nie sú nákup (rozhovor okolo), sa počúvanie samo pozastaví:
 * nič náhodné nepribudne, AI sa zbytočne nevolá (stojí peniaze a má hodinový limit) a mikrofón nepočúva rozhovor.
 */
const SKIP_LIMIT = 4;

/** Vlna hlasu cez celú šírku panela: tvar je stály, pohyb robí CSS; ticho = nízka. */
const WAVE = Array.from({ length: 41 }, (_, i) => Math.pow(Math.sin(((i + 1) / 42) * Math.PI), 1.4) * (0.42 + 0.58 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.61))));
function Wave({ loud }: { loud: boolean }) {
  return (
    <span className="wave" aria-hidden="true">
      {WAVE.map((k, i) => (
        <i key={i} style={{ "--k": Math.max(0.08, loud ? k : k * 0.35).toFixed(2), "--n": i } as React.CSSProperties} />
      ))}
    </span>
  );
}

/**
 * Hlasový nákup. Otvorí sa z tlačidla Pridať (kam pôjde, je vybrané vopred) alebo zo zoznamu a hneď počúva:
 *  - položky padajú do zoznamu (každá veta sa hneď rozoberie lokálne a o chvíľu spresní cez AI),
 *    upravujú sa hlasom („nie, tri“, „zmaž maslo“) aj ťukom/potiahnutím,
 *  - „chcem uvariť hovädzí guláš“ ukáže až 4 recepty; vybraný recept ponúkne suroviny,
 *    ktoré sa jedným ťuknutím (alebo „pridaj“) pridajú medzi položky,
 *  - do existujúceho zoznamu: Hotovo hneď uloží,
 *  - do nového zoznamu: deň a obchod sa zapíšu do hlavičky, keď zaznejú („v sobotu do Lidla“); čo nezaznelo,
 *    doplní sa v okne Nový zoznam po „Ďalej“. Kým je okno otvorené, mikrofón nepočúva.
 * Rozdiktovaný zoznam sa priebežne ukladá v zariadení a po otvorení pokračuje.
 */
export type VoiceSaved = { name: string; date: string; r: SaveResult; recipeKeys: string[]; /** na Vrátiť: rozdiktované ostane */ draft: Draft };

export function VoiceSession({
  onClose,
  onSaved,
  listId,
  resume = false,
  from,
}: {
  onClose: (left: number) => void;
  onSaved: (s: VoiceSaved) => void;
  /** Položky pôjdu do tohto zoznamu (bez neho nový zoznam). */
  listId?: string;
  /** Pokračovať v rozdiktovanom; mikrofón čaká na ťuknutie. */
  resume?: boolean;
  /** Miesto, z ktorého obrazovka vyrastie (bublina tlačidla Pridať). */
  from?: { x: number; y: number };
}) {
  const { household } = useHousehold();
  const stores = useKnownStores(household.id).data ?? [];
  const shownName = useListTitle(household.id);
  // Čo domácnosť často kupuje – AI podľa toho rozhodne nejasne vyslovené slovo.
  const frequent = useFrequentItems(household.id).data;
  const vocabRef = useRef<string[]>([]);
  vocabRef.current = (frequent ?? []).map((f) => f.name);
  const listsQ = useLists(household.id);
  const lists = listsQ.data ?? [];
  const openLists = useOpenLists(household.id);
  const save = useSaveVoiceList(household.id);
  const saveRecipe = useSaveRecipe(household.id);
  const planRecipes = usePlanRecipes(household.id);
  const { keys: pantry } = usePantry();
  const cards = useRecipeCards(household.id);
  const toast = useToast();
  const today = isoDay(new Date());
  const estimator = useEstimator(household.id);
  const estRef = useRef(estimator);
  estRef.current = estimator;
  const g = useTheme().style === "glass";

  // Hlas začína vždy prázdny. Neuložený zoznam z minula sa obnoví len ťuknutím na „Obnoviť“ (alebo `resume`).
  const [prev, setPrev] = useState(() => loadDraft(household.id));
  /** Obchod nového zoznamu ("" = zatiaľ neviem). */
  const [store, setStore] = useState("");
  /** Vlastný názov nového zoznamu ("" = podľa obchodu, inak „Nákup“). */
  const [listName, setListName] = useState("");
  /** Deň nového zoznamu ("" = ešte nezaznel; okno Nový zoznam ponúkne Zajtra). */
  const [date, setDate] = useState("");
  const [targetListId, setTargetListId] = useState<string | null>(listId ?? null);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [plans, setPlans] = useState<VoicePlan[]>([]);
  const [flash, setFlash] = useState<Record<string, number>>({});
  /** Viditeľná oprava na 3 s („~~plzeň~~ → Pilsner Urquell“, „~~1 ks~~ → 6 ks“). */
  const [fixes, setFixes] = useState<Record<string, { from: string; to: string; at: number }>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [sheet, setSheet] = useState(0);
  const [typing, setTyping] = useState(false);
  // Mikrofón sa po otvorení zapne sám, ak to nastavenie (Viac → Nastavenia) nevypne.
  const [listening, setListening] = useState(() => !resume && getSetting("micAutostart"));
  const [said, setSaid] = useState("");
  /** Posledná veta, ktorú appka nepridala (rozhovor, šum) – ukáže sa s „Pridať aj tak“. */
  const [skipped, setSkipped] = useState("");
  /** Mikrofón sa sám pozastavil, lebo okolo sa len rozprávalo (SKIP_LIMIT viet za sebou). */
  const [autoPaused, setAutoPaused] = useState(false);
  /** Domácnosť vyčerpala limit AI – hlas stojí, píše sa (lokálny rozbor funguje aj bez AI). */
  const [limited, setLimited] = useState<AiLimit | null>(null);
  const skipRun = useRef(0);
  const [refining, setRefining] = useState(0);
  /** To isté ako `refining`, ale platí hneď (Hotovo podľa neho čaká na poslednú vetu). */
  const inflight = useRef(0);
  const track = useCallback((d: 1 | -1) => {
    inflight.current += d;
    setRefining((r) => r + d);
  }, []);
  const [ending, setEnding] = useState(false);
  /** Nahrávky na serveri, ktoré ešte nemajú výsledok – v zozname ich ukazuje karta „Spracúvam…“. */
  const [pendingAudio, setPendingAudio] = useState(0);
  const [busy, setBusy] = useState(false);
  /** Nový zoznam „Iba ja“ (vybrané v „Kam pridávať?“). */
  const [priv, setPriv] = useState(false);
  const [engine, setEngine] = useState<Engine>(firstEngine);

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const plansRef = useRef(plans);
  plansRef.current = plans;
  const selRef = useRef(selected);
  selRef.current = selected;
  const seq = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  // Nové karty „dopadnú“ samé (anim-drop); ostatné sa k novému miestu plynulo dokĺžu.
  const cardsBox = useRef<HTMLDivElement>(null);
  useFlip(cardsBox, { enter: false });
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const target = targetListId ? (lists.find((l) => l.id === targetListId) ?? null) : null;
  /** Netreba sa pýtať: zoznam existuje, alebo je známy deň aj obchod (či názov). */
  const ready = target ? true : !!(listName.trim() || store) && !!date;
  const draftNow = (items: DraftItem[], recipes: VoicePlan[]): Draft => ({ store, name: listName, date, targetListId, isPrivate: priv, items, recipes, savedAt: Date.now() });

  // Rozdiktovaný zoznam priebežne ukladáme, aby ho nič nezmazalo (ani obnovenie stránky).
  // Kým je prázdny, neuložený zoznam z minula ostáva (dá sa obnoviť); prvá nová položka ho nahradí.
  useEffect(() => {
    if (!items.length && !plans.length) {
      if (!prev) saveDraft(household.id, null);
      return;
    }
    saveDraft(household.id, draftNow(items, plans));
    if (prev) setPrev(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store, listName, date, targetListId, priv, items, plans, household.id]);

  // ---------------------------------------------------------------- zmeny zoznamu

  /** Nový stav zoznamu: zmenené karty znova „dopadnú“ (ako v prototype), nové pribudnú hore. */
  const present = useCallback((next: DraftItem[]) => {
    const before = itemsRef.current;
    const d = diff(before, next);
    const now = Date.now();
    const fx: Record<string, { from: string; to: string; at: number }> = {};
    const label = (c: DraftItem) => estRef.current.resolve(c.name)?.label ?? c.name;
    for (const id of d.changed) {
      const o = before.find((x) => x.id === id)!;
      const n = next.find((x) => x.id === id)!;
      if (label(o) !== label(n)) fx[id] = { from: label(o), to: label(n), at: now };
      else if (fmtQty(o.quantity, o.unit) !== fmtQty(n.quantity, n.unit)) fx[id] = { from: fmtQty(o.quantity, o.unit), to: fmtQty(n.quantity, n.unit), at: now };
    }
    for (const id of d.added) {
      const n = next.find((x) => x.id === id)!;
      if (normalizeName(label(n)) !== normalizeName(n.name)) fx[id] = { from: n.name.toLowerCase(), to: label(n), at: now };
    }
    if (Object.keys(fx).length) {
      setFixes((f) => ({ ...f, ...fx }));
      timers.current.push(setTimeout(() => setFixes((f) => ({ ...f })), 3100));
    }
    itemsRef.current = next;
    setItems(next);
    if (d.changed.length) {
      setFlash((f) => {
        const n = { ...f };
        for (const id of d.changed) n[id] = (n[id] ?? 0) + 1;
        return n;
      });
    }
  }, []);

  const patch = useCallback(
    (id: string, p: Partial<DraftItem>) => present(itemsRef.current.map((i) => (i.id === id ? { ...i, ...p } : i))),
    [present],
  );

  const removeCard = useCallback(
    (id: string) => {
      const base = itemsRef.current;
      const idx = base.findIndex((c) => c.id === id);
      const c = base[idx];
      if (!c) return;
      present(base.filter((x) => x.id !== id));
      if (selRef.current === id) setSelected(null);
      toast.show(t("voice.removed", { name: c.name }), "info", {
        undo: () => {
          const n = [...itemsRef.current];
          n.splice(Math.min(idx, n.length), 0, c);
          present(n);
        },
      });
    },
    [present, toast],
  );


  const showRemoved = useCallback(
    (eff: Effect) => {
      for (const r of eff.removed) {
        toast.show(t("voice.removed", { name: r.item.name }), "info", {
          undo: () => {
            const n = [...itemsRef.current];
            n.splice(Math.min(r.index, n.length), 0, r.item);
            present(n);
          },
        });
      }
    },
    [present, toast],
  );

  // ---------------------------------------------------------------- recepty

  /** Suroviny vybraného receptu → položky (hore), recept čaká na uloženie. */
  const addRecipe = useCallback(
    (card: Card) => {
      const add = cardItems(card, pantry);
      const plan = cardPlan(card);
      if (!add.length || !plan) return;
      present([...add, ...itemsRef.current.filter((i) => i.recipeCard !== card.id)]);
      setPlans((p) => [...p.filter((x) => x.card !== card.id), plan]);
      cards.update(card.id, (c) => ({ ...c, status: "added" }));
      haptic(16);
      toast.show(tn("voice.rc.added", add.length, { name: plan.name }), "success", {
        undo: () => {
          present(itemsRef.current.filter((i) => i.recipeCard !== card.id));
          setPlans((p) => p.filter((x) => x.card !== card.id));
          cards.update(card.id, (c) => ({ ...c, status: "ready" }));
        },
      });
    },
    [present, cards, toast, pantry],
  );

  /** Zmeniť výber: suroviny z receptu sa vrátia späť a karta sa znova otvorí. */
  const editRecipe = useCallback(
    (cardId: string) => {
      present(itemsRef.current.filter((i) => i.recipeCard !== cardId));
      setPlans((p) => p.filter((x) => x.card !== cardId));
      cards.update(cardId, (c) => ({ ...c, status: "ready" }));
    },
    [present, cards],
  );

  const dropRecipe = useCallback(
    (cardId: string) => {
      present(itemsRef.current.filter((i) => i.recipeCard !== cardId));
      setPlans((p) => p.filter((x) => x.card !== cardId));
      cards.remove(cardId);
    },
    [present, cards],
  );

  const activeCard = () => cards.ref.current.find((c) => c.status !== "added" && c.status !== "error");

  /** Povely ku karte receptu („ten druhý“, „na šesť porcií“, „bez cibule“, „pridaj“). */
  const runCommand = useCallback(
    (text: string): boolean => {
      const card = activeCard();
      if (!card) return false;
      const rows = cardRows(card);
      const cmd = recipeCommand(
        text,
        card.options.map((o) => o.name),
        rows.map((r) => r.buy.name),
      );
      if (!cmd) return false;
      haptic(10);
      if (cmd.kind === "pick") cards.pick(card.id, cmd.index);
      else if (cmd.kind === "portions") cards.update(card.id, (c) => ({ ...c, portions: cmd.n }));
      else if (cmd.kind === "without" || cmd.kind === "with") {
        const key = rows[cmd.index]!.key;
        cards.update(card.id, (c) => ({ ...c, off: toggled(c, pantry, key, cmd.kind === "without") }));
      } else if (cmd.kind === "add") {
        if (card.sel == null) toast.show(t("voice.rc.pickFirst"));
        else addRecipe(card);
      } else if (cmd.kind === "cancel") dropRecipe(card.id);
      return true;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cards, addRecipe, dropRecipe, toast, pantry],
  );

  // ---------------------------------------------------------------- uloženie

  /** `o` = hodnoty z okna, ktoré sa práve potvrdilo (stav sa prekreslí až potom). */
  async function finish(o?: { listId: string } | (NewListValues & { store: string })) {
    const all = itemsRef.current;
    if (!all.length || busy) return;
    const toList = o ? ("listId" in o ? o.listId : null) : (target?.id ?? null);
    const n = o && !("listId" in o) ? o : { name: listName, store, storeKey: storeKeyOf(store), date, isPrivate: priv };
    const existing = toList ? lists.find((l) => l.id === toList) : undefined;
    const name = existing ? shownName(existing) : n.name.trim() || n.store || t("voice.defaultListName");
    const day = existing ? (existing.planned_for ?? "") : n.date;
    setModal(null);
    setBusy(true);
    try {
      // Recepty od AI sa uložia medzi Moje recepty – v Receptoch potom čakajú na uvarenie.
      let ps = plansRef.current;
      for (const p of ps) {
        if (p.key || !p.draft) continue;
        const id = await saveRecipe.mutateAsync(p.draft);
        ps = ps.map((x) => (x.card === p.card ? { ...x, key: id, draft: null } : x));
        plansRef.current = ps;
        setPlans(ps);
      }
      // Názvy podľa pravidla „appka nič nedomýšľa“ (plzeň → Pilsner Urquell), kategória z katalógu.
      const named = all.map((c) => {
        const r = estRef.current.resolve(c.name);
        return r ? { ...c, name: r.label, categoryId: r.category } : c;
      });
      const r = await save.mutateAsync({
        name,
        listId: toList,
        date: day,
        items: named,
        isPrivate: n.isPrivate,
        storeKey: n.storeKey ?? storeKeyOf(n.store),
      });
      const recipes = ps.filter((p) => p.key).map((p) => ({ key: p.key!, name: p.name, portions: p.portions }));
      if (recipes.length) {
        // Položky už sú v zozname; ak by sa nepodarilo zapísať plán receptu, povieme to, ale zoznam ostane.
        await planRecipes.mutateAsync({ listId: r.listId, newList: null, items: [], recipes }).catch((e) => toast.show(errorMessage(e), "error"));
      }
      saveDraft(household.id, null);
      haptic(22);
      onSaved({
        name,
        date: day,
        r,
        recipeKeys: recipes.map((x) => x.key),
        // Nové ID: databáza podľa nich spozná opakované uloženie a po Vrátiť by tie isté položky nepridala.
        draft: { ...draftNow(all.map((i) => ({ ...i, id: crypto.randomUUID() })), ps), store: n.store, name: n.name, date: existing ? "" : day, targetListId: null },
      });
    } catch (err) {
      setBusy(false);
      toast.show(errorMessage(err), "error");
    }
  }
  function create(force: "" | "recipes" | "unsure" = "") {
    if (!items.length || busy) return;
    const pendingRecipe = cards.cards.some((c) => c.status !== "added" && c.sel != null);
    if (pendingRecipe && !force) return setModal("recipes");
    if (items.some((c) => c.status === "unclear") && force !== "unsure") return setModal("unsure");
    // Čo o novom zozname nezaznelo (deň, obchod), doplní sa v okne Nový zoznam.
    if (!ready) return openModal("finish");
    void finish();
  }
  const createRef = useRef(create);
  createRef.current = create;
  /** Hotovo / Ďalej: posledná veta sa ešte len spracúva alebo práve znie – najprv sa dokončí, aby nič nechýbalo. */
  function done() {
    if (!items.length || busy || ending) return;
    if (inflight.current || waiting.current.length || hearing) return setEnding(true);
    create();
  }

  // ---------------------------------------------------------------- vety

  /** Limit AI domácnosti: mikrofón sa zastaví (nestojí peniaze) a otvorí sa písanie; jasná správa prečo. */
  const hitLimit = useCallback((code: AiLimit) => {
    setLimited(code);
    setListening(false);
    setTyping(true);
  }, []);

  /** Veta nebola nákup: ukáže sa ako nepridaná; po SKIP_LIMIT takých vetách za sebou sa počúvanie pozastaví. */
  const skip = useCallback((text: string) => {
    setSkipped(text);
    if (++skipRun.current < SKIP_LIMIT) return;
    skipRun.current = 0;
    setListening(false);
    setAutoPaused(true);
  }, []);

  /** Bez AI (výpadok): vyzerá slovo ako tovar? Pozná ho katalóg domácnosti alebo zoznam kategórií. */
  const productLike = useCallback((name: string) => !!estRef.current.resolve(name) || guessCategory(name) !== "other", []);

  /**
   * Veta (živý prepis alebo napísaný text): hneď lokálny rozbor, súčasne AI, ktorá výsledok spresní.
   * Mikrofón počúva stále, takže hovorená veta môže byť aj rozhovor okolo – vtedy rozhodne AI, či je to nákup,
   * a z rozhovoru sa nepridá nič. Napísaný text (typed) je zámerný a nefiltruje sa.
   */
  const apply = useCallback(
    (text: string, typed = false) => {
      const day = splitDay(text);
      const sp = splitStore(day.rest, stores);
      sp.store = cleanStore(sp.store);
      /** Deň a obchod z vety do hlavičky nového zoznamu. */
      const place = () => {
        if (targetListId) return;
        if (sp.store) setStore(sp.store);
        if (day.day) setDate(day.day);
      };
      // Šum a samé výplňové slová („hm“, „dobre“, „ďakujem“) – netreba ani AI.
      if (!typed && isChatter(text)) {
        skip(text);
        return;
      }
      // Obchod a deň z hovorenej vety platia hneď len pri samotnom „v sobotu do Lidla“; inak až keď AI potvrdí nákup
      // („bol som včera v Bille“ ani „zajtra prídu rodičia“ nie je cieľ zoznamu).
      if (typed || !sp.rest) place();
      if (!sp.rest) {
        if (sp.store || day.day) haptic(10);
        return;
      }
      if (runCommand(sp.rest)) return;
      const mine = ++seq.current;
      const cook = splitCook(sp.rest);
      // Recept z napísanej vety hneď; z hovorenej až keď AI potvrdí, že chce variť („urobím ti čaj“ nie je recept).
      if (typed) for (const dish of cook.cook) cards.addQuery(dish, mine);
      let rest = cook.rest;

      // „nie, tri“ / „nie 250 g“ = oprava vybranej alebo poslednej (najvyššej) karty.
      const correction = /^nie\b[\s,]*/i.exec(rest);
      if (correction) rest = rest.slice(correction[0].length);
      const before = itemsRef.current;
      const sel = selRef.current ? before.find((c) => c.id === selRef.current) : undefined;
      // „ešte jedno mlieko“ pridáva (navýši rovnakú položku), aj keď je nejaká karta vybraná.
      const more = /^(este|ešte)\s+(jeden|jedno|jednu|jedna|jedny)\s+\S/i.test(rest);
      let target = more ? null : (sel?.name ?? (correction ? (before[0]?.name ?? null) : null));
      let ops: VoiceOp[] = rest ? parseLocal(rest, target) : [];
      // samotné množstvo („250 g“, „tri“) → oprava poslednej karty; iné slová ju nepremenujú („prosím“ nie je názov)
      if (rest && !target && !ops.length && before[0] && !cook.cook.length) {
        const fix = parseLocal(rest, before[0].name);
        if (fix.some((o) => o.op === "change" && (o.quantity != null || o.delta != null))) {
          target = before[0].name;
          ops = fix;
        }
      }
      const notIn = (list: VoiceOp[], items: DraftItem[]) =>
        list.filter((o): o is Extract<VoiceOp, { op: "remove" }> => o.op === "remove" && !findItem(items, o.target));
      if (typed) for (const m of notIn(ops, before)) toast.show(t("voice.notInList", { name: m.target }));
      const local = applyOps(before, ops);
      // Rýchla cesta: hovorená veta je len tovar, ktorý domácnosť pozná z nákupov („mlieko, chlieb a maslo“) –
      // hneď do zoznamu, bez AI (rýchlejšie a lacnejšie). Všetko ostatné posúdi AI nižšie.
      // Rovnako oprava množstva vybranej alebo poslednej položky („nie, tri“, „pol kila“) – je jednoznačná.
      const quickFix =
        !!target && ops.length === 1 && ops[0]!.op === "change" && ops[0]!.name == null &&
        (ops[0]!.quantity != null || ops[0]!.delta != null) && rest.trim().split(/\s+/).length <= 4;
      if (!typed && quickFix) {
        skipRun.current = 0;
        present(local.items);
        haptic(10);
        if (sel) setSelected(null);
        return;
      }
      if (!typed && !target && !correction && !cook.cook.length && catalogOnly(rest, ops, (nm) => !!estRef.current.resolve(nm))) {
        skipRun.current = 0;
        place();
        present(local.items);
        haptic(10);
        return;
      }
      // Napísaný text: miestny rozbor sa ukáže hneď, keď každú novú položku pozná katalóg domácnosti
      // (inak „pol kila mletého mäsa“ → „Mletého“, „Mäsa“ – počká sa na AI).
      // Hovorená veta čaká na AI vždy: až ona povie, či je to vôbec nákup („ale to je“, „ty kokos“ nie sú položky).
      const known = (name: string) => !!estRef.current.resolve(name) && name.trim().split(/\s+/).length <= 3;
      const sure = typed && ops.every((o) => o.op !== "add" || known(o.name));
      const held = local.understood && !sure;
      if (local.understood && !held) {
        skipRun.current = 0;
        present(local.items);
        haptic(10);
        showRemoved(local);
        if (sel && target) setSelected(null);
      }
      // Karta „Spracúvam vetu…“ len pri napísanom texte; pri reči stačí stav „Rozumiem vete…“ (rozhovor nebliká v zozname).
      if (held && typed) setPendingAudio((p) => p + 1);
      if (local.done && !local.added.length && !local.merged.length && !local.removed.length) return;
      // Len jedlo bez položiek z napísanej vety – AI netreba, recepty sa už načítavajú.
      if (typed && !rest && cook.cook.length) return;

      track(1);
      // Zoznam „často kupujete“ (pokyn „podobne znejúce slovo = ten produkt“) patrí len k nahrávke, kde sa
      // slovo môže zle počuť. Pri texte sa nič zle počuť nedá – inak AI zmenila „chlieb“ na „Rožky“.
      void interpretAI(sp.rest, before, target, [], typed).then((res) => {
        // Limit AI: veta sa spracuje ako bez AI (napísaný text celý, z reči len to, čo vyzerá ako tovar).
        if (isAiLimit(res)) hitLimit(res);
        const ai = isAiLimit(res) ? null : res;
        track(-1);
        if (held && typed) setPendingAudio((p) => p - 1);
        if (!ai) {
          // AI neodpovedala (bez internetu, chyba): z hovorenej vety sa pridá len to, čo vyzerá ako tovar.
          if (held) {
            const safe = typed ? ops : ops.filter((o) => (o.op === "add" ? productLike(o.name) : o.op !== "remove" || o.target.split(/\s+/).length <= 3));
            const eff = applyOps(itemsRef.current, safe);
            if (eff.understood) {
              skipRun.current = 0;
              place();
              present(eff.items);
              showRemoved(eff);
            } else if (!typed) skip(text);
          }
          if (!typed) for (const dish of cook.cook) cards.addQuery(dish, mine);
          if (typed && !local.understood && !cook.cook.length && seq.current === mine) toast.show(t("voice.notUnderstood"));
          return;
        }
        if (!typed && ai.intent === "other") {
          // Rozhovor, televízor, šum: nič sa nepridá a okamžitý miestny rozbor (ak sa ukázal) sa vráti späť.
          if (!held && local.understood) present(undo(itemsRef.current, local));
          skip(text);
          return;
        }
        const aiStore = cleanStore(ai.store);
        if (!typed) place();
        if (aiStore && !targetListId) setStore((s) => s || aiStore);
        cards.confirmCook(mine, ai.cook.filter(isRealDish));
        if (held) {
          // Napísaný text: keď AI nič nevráti, ostane miestny rozbor. Hovorená veta: rozhoduje AI
          // (a celá veta ako názov položky nie je tovar).
          const aiOps = asSaid(ai.ops.length || !typed ? ai.ops : ops, sp.rest).filter((o) => typed || o.op !== "add" || !tooLong(o.name));
          if (!typed) for (const m of notIn(aiOps, itemsRef.current)) toast.show(t("voice.notInList", { name: m.target }));
          const eff = applyOps(itemsRef.current, aiOps);
          if (eff.understood) {
            skipRun.current = 0;
            present(eff.items);
            haptic(10);
            showRemoved(eff);
            if (sel && target) setSelected(null);
          } else if (!typed && !ai.cook.length && !ai.store) skip(text);
          return;
        }
        if (!ai.ops.length && local.understood) return;
        const r = reconcile(itemsRef.current, local, asSaid(ai.ops, sp.rest));
        present(r.items);
      });
    },
    [stores, targetListId, present, toast, runCommand, cards, showRemoved, productLike, skip, hitLimit, track],
  );

  /** Nahrávka (iPhone): prepis aj rozbor prišiel naraz z AI. */
  const applyAudio = useCallback(
    (res: Interpretation, target: string | null) => {
      if (res.transcript) setSaid(res.transcript);
      const resStore = cleanStore(res.store);
      const day = splitDay(res.transcript);
      if (res.transcript && runCommand(splitStore(day.rest, stores).rest || res.transcript)) return;
      // Rozhovor, televízor, šum (aj ozvena slovníka) – nič sa nepridá, veta sa len ukáže ako nepridaná.
      if (res.intent === "other" || isChatter(res.transcript)) {
        if (res.transcript) skip(res.transcript);
        return;
      }
      if (resStore && !targetListId) setStore(resStore);
      if (day.day && !targetListId) setDate(day.day);
      const mine = ++seq.current;
      for (const dish of res.cook.filter(isRealDish)) cards.addQuery(dish, mine);
      if (!res.ops.length) {
        if (!res.cook.length && !res.store && !day.day && res.transcript) skip(res.transcript);
        return;
      }
      const eff = applyOps(itemsRef.current, asSaid(res.ops, res.transcript).filter((o) => o.op !== "add" || !tooLong(o.name)));
      if (eff.understood) {
        skipRun.current = 0;
        present(eff.items);
        haptic(10);
      }
      showRemoved(eff);
      if (target && eff.understood) setSelected(null);
    },
    [stores, targetListId, runCommand, cards, present, showRemoved, skip],
  );

  // Úseky nahrávky idú na server hneď (súbežne), výsledky sa však použijú v poradí, ako zazneli.
  // Po jednom by každá ďalšia veta čakala aj na všetky predchádzajúce.
  const chain = useRef<Promise<void>>(Promise.resolve());
  const audioRef = useRef(applyAudio);
  audioRef.current = applyAudio;
  const onSegment = useCallback(
    (wav: string) => {
      track(1);
      setPendingAudio((p) => p + 1);
      const before = itemsRef.current;
      const sel = selRef.current ? (before.find((c) => c.id === selRef.current)?.name ?? null) : null;
      const answer = interpretAudio({ mime: "audio/wav", data: wav }, before, sel, vocabRef.current);
      chain.current = chain.current.then(async () => {
        const res = await answer;
        track(-1);
        setPendingAudio((p) => p - 1);
        if (isAiLimit(res)) return hitLimit(res);
        if (!res) return toast.show(t("voice.audioFailed"));
        if (!res.transcript && !res.ops.length && !res.cook.length) return;
        audioRef.current(res, sel);
      });
    },
    [toast, hitLimit, track],
  );

  const onFinal = useCallback(
    (text: string) => {
      setSaid(text);
      setSkipped("");
      apply(text);
    },
    [apply],
  );

  const speech = useSpeech(onFinal);

  // Živý prepis (Gemini Live): reč ide priebežne na server, text sa ukazuje počas hovorenia a hotová veta
  // prejde rovnakým rozborom ako písaný text. Keď sa spojenie nepodarí, nahrávanie posiela vety po kúskoch.
  const [liveText, setLiveText] = useState("");
  const [liveOk, setLiveOk] = useState(true);
  const finalRef = useRef(onFinal);
  finalRef.current = onFinal;
  const lt = useRef<LiveTranscriber | null>(null);
  const segRef = useRef(onSegment);
  segRef.current = onSegment;
  // Vety odoslané živo, na ktorých prepis ešte čakáme: pri výpadku spojenia pôjdu ako nahrávka (nič sa nestratí).
  const waiting = useRef<{ at: number; wav: () => string }[]>([]);
  if (!lt.current)
    lt.current = new LiveTranscriber({
      onInterim: (x) => setLiveText(x),
      onFinal: (x) => {
        setLiveText("");
        waiting.current.shift();
        // Ozvena slovníka (model pri šume vypísal výrazy zo slovníka) nie je reč – zahodí sa.
        if (isVocabEcho(x, lt.current?.vocab ?? [])) return;
        finalRef.current(x);
      },
      onDown: () => {
        setLiveText("");
        resend();
      },
    });
  /** Vety, na ktorých živý prepis sa už nedočkáme (výpadok, pauza, Hotovo), idú na server ako nahrávka. */
  function resend() {
    const lost = waiting.current.filter((w) => Date.now() - w.at < 8000);
    waiting.current = [];
    for (const w of lost) {
      const wav = w.wav();
      if (wav) segRef.current(wav);
    }
  }
  const sink = useRef<StreamSink | null>(null);
  sink.current = liveOk
    ? {
        active: () => !!lt.current?.open,
        push: (d, r) => lt.current?.push(d, r),
        end: (wav) => {
          lt.current?.end();
          // Šum bez slov server neprepíše – staré čakajúce vety (bez prepisu do 8 s) sa zahodia.
          waiting.current = [...waiting.current.filter((w) => Date.now() - w.at < 8000), { at: Date.now(), wav }];
        },
      }
    : null;
  const rec = useRecorder(onSegment, sink);

  // Prehliadač reč zakázal (napr. appka z plochy) → prepneme na nahrávanie, ak sa dá.
  useEffect(() => {
    if (engine === "speech" && speech.error === "denied") setEngine(recorderSupported() ? "rec" : "none");
    if (engine === "speech" && speech.error === "unavailable" && recorderSupported()) setEngine("rec");
  }, [engine, speech.error]);

  const blocked = engine === "none" || (engine === "rec" && !!rec.error) || (engine === "speech" && speech.error === "denied");

  // Mikrofón počúva, kým nie je pozastavený, neukladá sa a nie je otvorené okno (vtedy sa rozhoduje, nie diktuje).
  const hush = busy || ending || !!modal;
  useEffect(() => {
    const on = listening && !hush && !blocked;
    if (engine === "speech") {
      rec.stop();
      if (on) speech.start();
      else speech.stop();
    } else if (engine === "rec") {
      speech.stop();
      if (on) {
        rec.start();
        if (liveOk)
          lt.current?.connect().catch((e: unknown) => {
            const code = e instanceof Error ? e.message : "";
            if (isAiLimit(code)) hitLimit(code);
            // Bez živého prepisu ďalej (pôvodné posielanie viet) – hlas nesmie prestať fungovať.
            else setLiveOk(false);
          });
      } else {
        rec.stop();
        lt.current?.close();
        setLiveText("");
        resend();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine, listening, hush, blocked]);

  // Hotovo čakalo na poslednú vetu: je spracovaná (alebo trvá pridlho) → pokračuje sa.
  useEffect(() => {
    if (!ending) return;
    const go = () => {
      setEnding(false);
      createRef.current();
    };
    if (!inflight.current) return go();
    const tm = setTimeout(go, LAST_WORD_MS);
    return () => clearTimeout(tm);
  }, [ending, refining]);

  useEffect(() => {
    if (blocked) setTyping(true);
  }, [blocked]);
  useEffect(() => {
    if (listening) {
      setAutoPaused(false);
      skipRun.current = 0;
    }
  }, [listening]);

  // Medzi vetami: spojenie sa obnoví (token platí 6 minút, po výpadku signálu sa pripojí znova).
  useEffect(() => {
    if (engine !== "rec" || !liveOk || !listening || hush || rec.hearing) return;
    lt.current?.connect().catch((e: unknown) => {
      const code = e instanceof Error ? e.message : "";
      if (isAiLimit(code)) hitLimit(code);
    });
  }, [engine, liveOk, listening, hush, rec.hearing, hitLimit]);
  useEffect(() => () => lt.current?.close(), []);

  // ---------------------------------------------------------------- zatvorenie, zahodenie

  function close() {
    speech.stop();
    rec.stop();
    lt.current?.close();
    onClose(itemsRef.current.length);
  }
  /** Okno Nový zoznam sa pri každom otvorení naplní tým, čo už zaznelo (nový kľúč = nové hodnoty). */
  function openModal(m: "info" | "finish" | "pick") {
    if (m !== "pick") setSheet((x) => x + 1);
    setModal(m);
  }
  /** Zatvorenie okna. iPhone pustí mikrofón znova len z ťuknutia, preto sa zvuk pripraví hneď tu. */
  const closeModal = () => {
    if (listening) primeAudio();
    setModal(null);
  };

  /** „Obnoviť“: vráti neuložený zoznam z minula (položky, recepty aj údaje nového zoznamu). */
  function restore() {
    const d = prev;
    if (!d) return;
    setPrev(null);
    setStore(cleanStore(d.store) ?? "");
    setListName(d.name ?? "");
    setDate(d.date && d.date >= today ? d.date : "");
    setPriv(!!d.isPrivate);
    if (!listId && d.targetListId && lists.some((l) => l.id === d.targetListId && !l.completed_at)) setTargetListId(d.targetListId);
    setPlans(d.recipes ?? []);
    present(d.items);
    haptic(10);
  }
  useEffect(() => {
    if (resume) restore();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Escape v okne zatvorí okno (rieši si to samo), nie celé diktovanie.
      if (modal === "recipes" || modal === "unsure") closeModal();
      else if (!modal) close();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKey);
    };
  });

  // ---------------------------------------------------------------- zobrazenie (mockup voicetalk.jsx)

  const n = items.length;
  const unsureCount = items.filter((c) => c.status === "unclear").length;
  const active = activeCard();
  const openCards = cards.cards.filter((c) => c.status !== "added");
  const orphanPlans = plans.filter((p) => !cards.cards.some((c) => c.id === p.card && c.status !== "added"));
  const empty = n === 0 && !openCards.length && !plans.length && !pendingAudio;
  const pendingRecipes = cards.cards.filter((c) => c.status !== "added" && c.sel != null);

  const hearing = engine === "rec" ? rec.hearing : !!speech.interim;
  const live = engine === "speech" ? speech.interim : liveText;
  // iPhone mikrofón zapol, ale zvuk appky pustí až po ťuknutí – ťuk kamkoľvek ho rozbehne.
  const stalled = engine === "rec" && listening && rec.stalled;
  const kb = useKeyboardHeight(true);
  const shown = (c: DraftItem) => estimator.resolve(c.name)?.label ?? c.name;
  const tStore = target ? listStoreKey(target) : storeKeyOf(store);
  // Nový zoznam má v hlavičke jeden riadok s tým, čo už zaznelo („Lidl · sobota 2. 1.“). Vlastný názov len keď ho človek zadal.
  const own = listName.trim();
  const dayText = !date ? "" : own && store && own !== store ? dayLabel(date) : longDay(date);
  const bits = [own, store !== own ? store : "", dayText].filter(Boolean);
  const missing = !own && !store ? t("vx.askStore") : !date ? t("vx.askDay") : "";
  const headline = bits.join(" · ");
  /** V cieľovom zozname práve nakupuje niekto iný – položky mu prídu ako žiadosť. */
  const others = !!target && !!openLists.find((l) => l.id === target.id)?.others;
  const selItem = selected ? items.find((c) => c.id === selected) : undefined;
  const now = Date.now();
  const [txt, setTxt] = useState("");
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (typing) inp.current?.focus();
  }, [typing]);
  const send = (e: FormEvent) => {
    e.preventDefault();
    const v = txt.trim();
    if (!v) return;
    setTxt("");
    setSaid(v);
    setSkipped("");
    setAutoPaused(false);
    apply(v, true);
  };
  /** „Pridať aj tak“: nepridaná veta sa spracuje ako napísaná (bez posudzovania, či je to nákup). */
  const addSkipped = () => {
    const v = skipped;
    setSkipped("");
    haptic(10);
    apply(v, true);
  };
  const micOn = listening && !blocked;
  // Prstenec mikrofónu dýcha podľa skutočnej hlasitosti (premenná --lvl priamo na prvku, bez prekresľovania).
  const orb = useRef<HTMLButtonElement>(null);
  const level = rec.level;
  useEffect(() => {
    const el = orb.current;
    if (!el) return;
    if (!micOn || engine !== "rec" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--lvl", "0");
      return;
    }
    let raf = 0;
    let v = 0;
    const tick = () => {
      v = v * 0.7 + level.current * 0.3;
      el.style.setProperty("--lvl", v.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [micOn, engine, level]);

  return (
    <div className="bhm bhm-full bhm-voice" style={{ "--kb": `${kb}px` } as CSSProperties}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("voice.open")}
        className={`vx${g ? " g2" : ""}${from ? " from" : ""}`}
        style={from ? ({ "--ox": `${from.x}px`, "--oy": `${from.y}px` } as CSSProperties) : undefined}
        onClickCapture={() => {
          if (stalled) rec.wake();
        }}
      >
        {g && (
          <div className="bgl">
            <div className="bgb pic-kari_p" />
            <div className="veil" />
            <div className="veil" />
          </div>
        )}
        <div className="vx-top">
          <IB n="x" cls="vx-ib" label={t("voice.closeKeep")} onClick={close} />
          <button
            type="button"
            className="vx-target"
            onClick={() => openModal(target ? "pick" : "info")}
            aria-label={target ? t("vx.toAria", { name: shownName(target) }) : t("vx.newAria", { what: headline || t("vx.dayStore") })}
          >
            <span key={target?.id ?? headline}>
              <small>{target ? t("vx.addingTo") : t("ls.newList")}</small>
              <b>
                {target ? (
                  shownName(target)
                ) : headline ? (
                  <>
                    {headline.charAt(0).toUpperCase() + headline.slice(1)}
                    {missing && <i> · {missing}</i>}
                  </>
                ) : (
                  <i>{t("vx.dayStore")}</i>
                )}
              </b>
            </span>
            {target?.planned_for && <em>{listDay(target)}</em>}
            <I n={target ? "caret-down" : "pencil-simple"} w="bold" />
          </button>
          <HelpBtn screen="m-voice" cls="vx-ib" />
        </div>
        {prev && n === 0 && !plans.length && (
          <div className="vx-rest">
            <I n="arrow-counter-clockwise" w="bold" />
            <span className="grow">{tn("vx.prevDraft", prev.items.length)}</span>
            <button type="button" onClick={restore}>
              {t("vx.restore")}
            </button>
          </div>
        )}
        <div
          className="vx-list"
          ref={cardsBox}
          aria-live="polite"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          {empty ? (
            <div className="vx-empty">
              <b>{t("vx.emptyT")}</b>
              <span>{t(target ? "vx.emptyS" : "vx.emptyNew")}</span>
              {/* Príklady sú len text – ťuk na ne nič nepridá (predtým sa omylom pridávali do zoznamu). */}
              <div className="vx-exl">
                <small>{t("vx.tryLabel")}</small>
                {[t("vx.ex1"), t("vx.ex2"), t("vx.ex3")].map((x) => (
                  <p key={x}>„{x}“</p>
                ))}
              </div>
            </div>
          ) : (
            <>
              {n > 0 && <div className="vx-cnt">{t("vx.cnt", { items: tn("li.items", n) })}</div>}
              {pendingAudio > 0 && (
                <div className="vxi" role="status">
                  <span className="th">
                    <span className="think-l">
                      <span />
                      <span />
                      <span />
                    </span>
                  </span>
                  <div className="grow">
                    <b>{tn("voice.pending", pendingAudio)}</b>
                    <small>{t("voice.pendingSub")}</small>
                  </div>
                </div>
              )}
              {openCards.map((c) => (
                <RecipeCardView
                  key={c.id}
                  card={c}
                  active={c.id === active?.id}
                  onPick={(i) => cards.pick(c.id, i)}
                  onPortions={(p) => cards.update(c.id, (x) => ({ ...x, portions: p }))}
                  onToggle={(key) => cards.update(c.id, (x) => ({ ...x, off: toggled(x, pantry, key) }))}
                  onAdd={() => addRecipe(c)}
                  onClose={() => dropRecipe(c.id)}
                  onRetry={() => cards.retry(c.id)}
                  onRetryDetail={(o) => cards.retryDetail(c.id, o)}
                />
              ))}
              {orphanPlans.map((p) => (
                <PlanRow
                  key={p.card}
                  plan={p}
                  count={items.filter((i) => i.recipeCard === p.card).length}
                  onEdit={cards.cards.some((c) => c.id === p.card) ? () => editRecipe(p.card) : undefined}
                  onRemove={() => dropRecipe(p.card)}
                />
              ))}
              {items.map((c) => {
                const name = shown(c);
                const e = estimator.est({ name, quantity: c.quantity, unit: c.unit }, tStore);
                const unsure = c.status === "unclear" && c.suggestions.length > 0;
                const fx = fixes[c.id] && now - fixes[c.id]!.at < 3000 ? fixes[c.id] : null;
                const bump = flash[c.id] ?? 0;
                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    className={`vxi${selected === c.id ? " sel" : ""}${unsure ? " unsure" : ""}`}
                    style={bump ? { animation: `${bump % 2 ? "mk-vxbumpA" : "mk-vxbumpB"} .55s cubic-bezier(.3,1.5,.5,1)` } : undefined}
                    onClick={() => setSelected((x) => (x === c.id ? null : c.id))}
                    onKeyDown={(ev) => ev.key === "Enter" && setSelected((x) => (x === c.id ? null : c.id))}
                  >
                    <span className="th">
                      <E k={estimator.emoji(name, c.categoryId)} />
                    </span>
                    <div className="grow">
                      <b>{unsure ? t("vx.unsure", { name }) : name}</b>
                      {unsure ? (
                        <div className="vx-opts">
                          {c.suggestions.map((sg) => (
                            <button
                              type="button"
                              key={sg}
                              onClick={(ev) => {
                                ev.stopPropagation();
                                patch(c.id, { name: sg, categoryId: guessCategory(sg), status: "ok", suggestions: [] });
                                haptic(10);
                              }}
                            >
                              {sg}
                            </button>
                          ))}
                        </div>
                      ) : fx ? (
                        <small key={fx.at} className="vx-fix">
                          <s>{fx.from}</s> → {fx.to}
                        </small>
                      ) : e ? (
                        <small>~{eur(e.v)}</small>
                      ) : null}
                    </div>
                    <span className="q">{fmtQty(c.quantity, c.unit)}</span>
                  </div>
                );
              })}
            </>
          )}
        </div>
        <div className="vx-bot">
          {selItem && (
            <div className="vx-qq">
              {(selItem.unit === "kg" ? [0.25, 0.5, 1, 2] : selItem.unit === "l" ? [0.5, 1, 2, 3] : [1, 2, 3, 6]).map((q) => (
                <button
                  type="button"
                  key={q}
                  className={Math.abs((selItem.quantity ?? 1) - q) < 0.001 ? "on" : ""}
                  onClick={() => {
                    patch(selItem.id, { quantity: q, unit: selItem.unit ?? "ks", status: "ok" });
                    setSelected(null);
                  }}
                >
                  {fmtQty(q, selItem.unit ?? "ks")}
                </button>
              ))}
            </div>
          )}
          <div className={`vx-heard${selItem ? " edit" : ""} st-${selItem ? "edit" : live || hearing ? "hear" : refining > 0 ? "think" : micOn ? "listen" : "pause"}`} aria-live="polite">
            <small>
              {selItem
                ? t("vx.editing", { name: shown(selItem) })
                : live || hearing
                  ? t("vx.hearing")
                  : refining > 0
                    ? t("vx.thinking")
                    : micOn
                      ? t("vx.listening")
                      : t("vx.paused")}
            </small>
            {blocked ? (
              <p className="vx-note">
                <I n="warning-circle" />
                {engine === "none" ? t("voice.unsupportedText") : isIOS() ? t("voice.blockedTextIos") : t("voice.blockedText")}
              </p>
            ) : limited && !micOn ? (
              <p className="vx-note" role="status">
                <I n="warning-circle" />
                {t(limited === "AI_MONTH_LIMIT" ? "voice.limitMonth" : "voice.limitHour")}
              </p>
            ) : stalled ? (
              <span className="dim">{t("voice.tapToStart")}</span>
            ) : live ? (
              <>
                <span className="gl-said">
                  {live}
                  <i>…</i>
                </span>
                <Wave loud />
              </>
            ) : selItem ? (
              <span className="dim">{t("vx.editHint")}</span>
            ) : hearing || (micOn && !(said && skipped === said)) ? (
              <>
                {/* posledná veta ostáva napísaná, aby bolo vidieť, čo appka počula */}
                {said && skipped !== said ? <span className="gl-said">{said}</span> : null}
                <Wave loud={hearing || !!said} />
              </>
            ) : autoPaused && !micOn ? (
              <span className="dim">{t("vx.autoPaused")}</span>
            ) : said && skipped === said ? (
              <span className="vx-skip">
                <span className="dim">„{said}“</span>
                <span className="vx-skip-row">
                  <em>{t("vx.skipped")}</em>
                  <button type="button" onClick={addSkipped}>
                    {t("vx.addAnyway")}
                  </button>
                </span>
              </span>
            ) : said ? (
              <span>{said}</span>
            ) : (
              <span className="dim">{t("vx.pausedHint")}</span>
            )}
          </div>
          {engine === "rec" && import.meta.env.MODE === "staging" && showDiag() && <MicDiag diag={rec.diag} />}
          {typing && (
            <form className="vx-kbd" onSubmit={send}>
              <input
                ref={inp}
                value={txt}
                onChange={(e) => setTxt(e.target.value)}
                placeholder={selItem ? t("vx.kbdPhEdit") : t("vx.kbdPh")}
                autoComplete="off"
                enterKeyHint="send"
                maxLength={300}
                aria-label={t("vx.kbdAria")}
              />
              <button type="submit" disabled={!txt.trim()} aria-label={t("vx.add")}>
                <I n="arrow-up" w="bold" />
              </button>
            </form>
          )}
          <div className="vx-ctrl">
            {selItem ? (
              <button type="button" className="vx-side" onClick={() => setSelected(null)}>
                {t("vx.cancelEdit")}
              </button>
            ) : (
              <button type="button" className={`vx-side${typing ? " on" : ""}`} onClick={() => setTyping((x) => !x)}>
                <I n="keyboard" />
                {t("vx.type")}
              </button>
            )}
            <button
              type="button"
              ref={orb}
              className={`vx-orb${micOn ? " on" : ""}${selItem ? " edit" : ""}${hearing ? " hear" : ""}`}
              disabled={blocked || limited === "AI_MONTH_LIMIT"}
              onClick={() => {
                if (blocked || stalled || limited === "AI_MONTH_LIMIT") return;
                haptic(8);
                // Krátkodobý limit: ďalší pokus po chvíli (server znova rozhodne).
                if (limited) setLimited(null);
                if (!listening) primeAudio();
                setListening((l) => !l);
              }}
              aria-label={listening ? t("vx.pause") : t("vx.listen")}
              aria-pressed={micOn}
            >
              {/* Hlas nedostupný (vyčerpaná rezerva, bez povolenia mikrofónu): bledý mikrofón, nie „pauza“. */}
              <I n={micOn || blocked || limited === "AI_MONTH_LIMIT" ? "microphone" : "pause"} />
            </button>
            {selItem ? (
              <button type="button" className="vx-side dng" onClick={() => removeCard(selItem.id)}>
                <I n="trash" />
                {t("vx.del")}
              </button>
            ) : (
              <button type="button" className="vx-done" onClick={done} disabled={!n || busy || ending}>
                {busy || ending ? t("voice.saving") : t(ready ? (n ? "vx.doneN" : "vx.done") : n ? "vx.nextN" : "vx.next", { n })}
              </button>
            )}
          </div>
          {!blocked && limited !== "AI_MONTH_LIMIT" && <p className="vx-cap">{selItem ? t("vx.capEdit") : others ? t("vx.capRequest") : n && !ready ? t("vx.capNext") : micOn ? (n ? t("vx.capOnItems") : t("vx.capOn")) : t("vx.capOff")}</p>}
        </div>

        {sheet > 0 && (
          <NewListSheet
            key={sheet}
            open={modal === "info" || modal === "finish"}
            onClose={closeModal}
            householdId={household.id}
            householdName={household.name}
            lists={lists}
            initial={{ name: own || (tStore ? "" : store), storeKey: storeKeyOf(store), date: date || null, isPrivate: priv }}
            doneLabel={modal === "finish" ? (title) => tn("vx.createWith", n, { name: title || t("voice.defaultListName") }) : () => t("vx.goOn")}
            onExisting={openLists.length ? () => setModal(modal === "finish" ? "pickEnd" : "pick") : undefined}
            onDone={(v) => {
              const shop = v.storeKey ? STORES[v.storeKey]!.n : "";
              setListName(v.name);
              setStore(shop);
              setDate(v.date);
              setPriv(v.isPrivate);
              if (modal !== "finish") return closeModal();
              setModal(null);
              void finish({ ...v, store: shop });
            }}
          />
        )}
        <PickSheet
          open={modal === "pick" || modal === "pickEnd"}
          onClose={closeModal}
          title={t("vx.wherePick")}
          current={target?.id ?? "new"}
          rows={openLists.map((l) => ({ ...l, extra: l.recipes.length && l.recipes[0] !== l.name ? t("vx.forRecipe", { names: l.recipes.join(", ") }) : undefined }))}
          other={{ id: "new", name: t("ls.newList"), sub: n ? t("vx.keepItems") : t("plus.newSub"), icon: "plus" }}
          onPick={(id) => {
            const end = modal === "pickEnd";
            setTargetListId(id === "new" ? null : id);
            if (!end) return closeModal();
            if (id === "new") return openModal("finish");
            // „Ďalej“ → existujúci zoznam: kam je jasné, uloží sa hneď (hláška má Vrátiť).
            setModal(null);
            void finish({ listId: id });
          }}
        />
        {(modal === "recipes" || modal === "unsure") && (
          <div className="vx-panel" role="dialog" aria-modal="true">
            <div className="vx-scrim" onClick={closeModal} />
            <div className="vx-sheet">
              <span className="grab" onClick={closeModal} />
              {modal === "recipes" ? (
                <>
                  <h2>{t("voice.rc.pendingTitle")}</h2>
                  <p className="meta">{t("voice.rc.pendingText", { names: pendingRecipes.map((c) => c.options[c.sel!]?.name ?? c.query).join(", ") })}</p>
                  <Btn cls="pri full big" onClick={() => {
                    for (const c of pendingRecipes) addRecipe(c);
                    setModal(null);
                    timers.current.push(setTimeout(() => createRef.current("recipes")));
                  }}>
                    {t("voice.rc.addThem")}
                  </Btn>
                  <Btn cls="soft full" onClick={() => create("recipes")}>
                    {t("voice.rc.withoutThem")}
                  </Btn>
                </>
              ) : (
                <>
                  <h2>{tn("voice.unsureTitle", unsureCount)}</h2>
                  <p className="meta">{t("voice.unsureText")}</p>
                  <Btn cls="pri full big" onClick={() => create("unsure")}>
                    {t("voice.createAnyway")}
                  </Btn>
                  <Btn
                    cls="soft full"
                    onClick={() => {
                      closeModal();
                      setSelected(items.find((c) => c.status === "unclear")?.id ?? null);
                    }}
                  >
                    {t("voice.refine")}
                  </Btn>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** Deň do hlavičky nového zoznamu: „zajtra“, „sobota 2. 1.“ */
function longDay(day: string): string {
  const near = dayLabel(day);
  return /\d/.test(near) ? formatDateTime(new Date(`${day}T00:00`), { weekday: "long", day: "numeric", month: "numeric" }) : near;
}

/** Len v testovacej appke: čo mikrofón naozaj dáva (hlasitosť vs. prah reči) – na odhalenie tichého mikrofónu. */
/**
 * Kontrolný riadok mikrofónu (len testovacia appka a len na požiadanie): zapne ho adresa s ?diag=1,
 * vypne ?diag=0 – voľba sa pamätá v zariadení (bh.diag), aby fungovala aj v appke z plochy.
 */
function showDiag(): boolean {
  try {
    const q = new URLSearchParams(location.search).get("diag");
    if (q === "1") localStorage.setItem("bh.diag", "1");
    if (q === "0") localStorage.removeItem("bh.diag");
    return localStorage.getItem("bh.diag") === "1";
  } catch {
    return false;
  }
}

function MicDiag({ diag }: { diag: { current: string } }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const id = setInterval(() => setText(diag.current), 400);
    return () => clearInterval(id);
  }, [diag]);
  return text ? <div className="v-diag">{text}</div> : null;
}
