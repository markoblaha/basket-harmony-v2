/**
 * Všetko, čo vedie z tlačidla Pridať: vejár (AddFan) a okná, ktoré otvára. Tlačidlo len pridáva – obrazovku pod sebou
 * neprepína (okrem fotenia bločku, ktoré je na celú plochu, a nového zoznamu, ktorý sa hneď otvorí).
 *
 * Mikrofón a výber súboru sa spúšťajú priamo tu, v obsluhe dotyku: iPhone ich z oneskoreného kódu nepustí.
 */
import { lazy, Suspense, useRef, useState, type ChangeEvent } from "react";
import { useNavigate } from "react-router";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { useLists } from "@/features/lists/api";
import { useOpenLists } from "@/features/lists/openLists";
import { giveScanFiles } from "@/features/lists/scanFiles";
import { MAX_PAGES } from "@/features/receipts/api";
import type { RecipeSource } from "@/features/recipes/ImportSheet";
import { openVoice } from "@/features/voice/open";
import { primeAudio } from "@/features/voice/useRecorder";
import { preloadVoice } from "@/features/voice/VoiceHost";
import { t } from "@/i18n";
import { PickSheet } from "@/mockup/PickSheet";
import { AddFan, type Origin } from "./AddFan";
import type { Act } from "./menu";

const imports = {
  list: () => import("@/features/lists/NewListSheet"),
  sum: () => import("./SumSheet"),
  recipe: () => import("@/features/recipes/ImportSheet"),
};
const NewListSheet = lazy(() => imports.list().then((m) => ({ default: m.NewListSheet })));
const SumSheet = lazy(() => imports.sum().then((m) => ({ default: m.SumSheet })));
const ImportSheet = lazy(() => imports.recipe().then((m) => ({ default: m.ImportSheet })));
/** Ponuka sa otvorila: okná sa pripravia, aby sa po ťuknutí ukázali hneď. */
const preload = () => {
  preloadVoice();
  Object.values(imports).forEach((f) => void f());
};

type Win = "list" | "sum" | "recipe" | "more";

export function AddHub({ button }: { /** obrazovka má spodnú lištu, teda aj tlačidlo */ button: boolean }) {
  const { household } = useHousehold();
  const navigate = useNavigate();
  const lists = useOpenLists(household.id);
  const query = useLists(household.id);
  const all = query.data ?? [];
  const [win, setWin] = useState<Win | null>(null);
  // Okno sa vykreslí až pri prvom otvorení a potom ostane (kvôli animácii odchodu).
  const [used, setUsed] = useState<Partial<Record<Win, number>>>({});
  const [recipe, setRecipe] = useState<{ source: RecipeSource; files?: File[] }>({ source: "photo" });
  const from = useRef<Origin | undefined>(undefined);
  const receiptFiles = useRef<HTMLInputElement>(null);
  const recipePhoto = useRef<HTMLInputElement>(null);
  const recipeShot = useRef<HTMLInputElement>(null);

  const show = (w: Win) => {
    setUsed((u) => ({ ...u, [w]: (u[w] ?? 0) + 1 }));
    setWin(w);
  };
  const shut = () => setWin(null);
  const choose = (el: HTMLInputElement | null) => {
    if (!el) return;
    el.value = "";
    el.click();
  };
  const dictate = (id: string) => {
    primeAudio();
    openVoice({ listId: id === "new" ? undefined : id, from: from.current });
  };

  const run = (act: Act, at: Origin) => {
    from.current = at;
    if (act === "to:more") return show("more");
    if (act.startsWith("to:")) return dictate(act.slice(3));
    if (act === "list") return show("list");
    if (act === "sum") return show("sum");
    if (act === "scan") return void navigate("/scan");
    if (act === "upload") return choose(receiptFiles.current);
    if (act === "rphoto") return choose(recipePhoto.current);
    if (act === "rshot") return choose(recipeShot.current);
    setRecipe({ source: act === "rlink" ? "link" : "text" });
    show("recipe");
  };
  const picked = (e: ChangeEvent<HTMLInputElement>, then: (files: File[]) => void) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) then(files);
  };
  const recipeFrom = (source: RecipeSource) => (files: File[]) => {
    setRecipe({ source, files });
    show("recipe");
  };

  return (
    <>
      {button && <AddFan lists={lists} loading={query.isPending} onRun={run} onOpen={preload} />}
      <input
        ref={receiptFiles}
        type="file"
        accept="image/*,application/pdf"
        multiple
        hidden
        onChange={(e) =>
          picked(e, (files) => {
            giveScanFiles(files.slice(0, MAX_PAGES));
            navigate("/scan");
          })
        }
      />
      <input ref={recipePhoto} type="file" accept="image/*" capture="environment" hidden onChange={(e) => picked(e, recipeFrom("photo"))} />
      <input ref={recipeShot} type="file" accept="image/*" multiple hidden onChange={(e) => picked(e, recipeFrom("shot"))} />
      <PickSheet
        open={win === "more"}
        onClose={shut}
        title={t("plus.voiceWhere")}
        rows={lists}
        other={{ id: "new", name: t("ls.newList"), sub: t("plus.newSub"), icon: "plus" }}
        onPick={(id) => {
          shut();
          dictate(id);
        }}
      />
      <Suspense fallback={null}>
        {used.list && (
          <NewListSheet key={used.list} open={win === "list"} onClose={shut} householdId={household.id} householdName={household.name} lists={all} onCreated={(id) => navigate(`/lists/${id}`)} />
        )}
        {used.sum && <SumSheet open={win === "sum"} onClose={shut} householdId={household.id} />}
        {used.recipe && <ImportSheet key={used.recipe} open={win === "recipe"} onClose={shut} source={recipe.source} files={recipe.files} only />}
      </Suspense>
    </>
  );
}
