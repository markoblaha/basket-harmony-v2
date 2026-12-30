/**
 * Hlasový režim nad celou appkou: otvorí ho openVoice() (tlačidlo Pridať, mikrofón v zozname). Po uložení človek ostane
 * tam, kde bol; hláška ponúkne Vrátiť a Otvoriť. Vrátené položky sa nestratia – ostanú rozdiktované a dajú sa poslať
 * do iného zoznamu.
 */
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { animateChange } from "@/components/navMotion";
import { useToast } from "@/components/toast";
import { useHousehold } from "@/features/household/HouseholdProvider";
import { dayLabel } from "@/features/lists/dates";
import { useOpenLists } from "@/features/lists/openLists";
import { t, tn } from "@/i18n";
import { errorMessage } from "@/lib/errors";
import { PickSheet } from "@/mockup/PickSheet";
import { saveDraft, useUndoVoiceSave } from "./api";
import { VOICE_EVENT, openVoice, type VoiceOpen } from "./open";
import type { VoiceSaved } from "./VoiceSession";

const load = () => import("@/features/voice/VoiceSession");
/** Načítať vopred (ponuka Pridať sa otvorila) – diktovanie potom začne bez čakania. */
export const preloadVoice = () => void load();
const VoiceSession = lazy(() => load().then((m) => ({ default: m.VoiceSession })));

export function VoiceHost() {
  const { household } = useHousehold();
  const navigate = useNavigate();
  const toast = useToast();
  const { pathname } = useLocation();
  const [voice, setVoice] = useState<VoiceOpen | null>(null);
  const [picking, setPicking] = useState(false);
  const lists = useOpenLists(household.id);
  const undo = useUndoVoiceSave(household.id);

  // „Rozdiktované ostalo … Obnoviť“: v otvorenom diktovaní má tú istú ponuku samo.
  const kept = useRef("");
  useEffect(() => {
    const f = (e: Event) => {
      if (kept.current) toast.drop(kept.current);
      setVoice((e as CustomEvent<VoiceOpen>).detail ?? {});
    };
    window.addEventListener(VOICE_EVENT, f);
    return () => window.removeEventListener(VOICE_EVENT, f);
  }, [toast]);

  function saved({ name, date, r, recipeKeys, draft }: VoiceSaved) {
    setVoice(null);
    const here = pathname === `/lists/${r.listId}`;
    const count = tn("li.items", r.added + r.merged + r.requests);
    const text = r.requests ? tn("voice.savedRequests", r.requests, { name }) : r.created ? t("voice.savedNew", { name, day: dayLabel(date), count }) : t("voice.saved", { name, count });
    const back = () =>
      undo.mutate(
        { r, recipeKeys },
        {
          onSuccess: () => {
            saveDraft(household.id, draft);
            toast.show(t(r.created ? "voice.undoneNew" : "voice.undone"), "info", { action: { label: t("voice.otherList"), run: () => setPicking(true) } });
          },
          onError: (e) => toast.show(errorMessage(e), "error"),
        },
      );
    // Až po zatvorení hlasového režimu, aby sa hláška ukázala nad lištou (nie hore).
    setTimeout(() =>
      toast.show(text, "success", {
        // Žiadosť už odišla nakupujúcemu – o nej rozhodne on.
        undo: r.requests ? undefined : back,
        action: here ? undefined : { label: t("common.open"), run: () => navigate(`/lists/${r.listId}`) },
      }),
    );
  }

  return (
    <>
      {voice && (
        <Suspense fallback={null}>
          {/* Hlasový režim prekrýva lištu – hlášky idú hore. */}
          <div data-notab style={{ display: "contents" }} />
          <VoiceSession
            {...voice}
            onClose={(left) => {
              animateChange("down", () => setVoice(null));
              if (left)
                setTimeout(() =>
                  toast.show((kept.current = tn("voice.kept", left)), "info", { action: { label: t("vx.restore"), run: () => openVoice({ resume: true, listId: voice.listId }) } }),
                );
            }}
            onSaved={saved}
          />
        </Suspense>
      )}
      <PickSheet
        open={picking}
        onClose={() => setPicking(false)}
        title={t("vx.wherePick")}
        rows={lists}
        other={{ id: "new", name: t("ls.newList"), sub: t("vx.keepItems"), icon: "plus" }}
        onPick={(id) => {
          setPicking(false);
          openVoice({ resume: true, listId: id === "new" ? undefined : id });
        }}
      />
    </>
  );
}
