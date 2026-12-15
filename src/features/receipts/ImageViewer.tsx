import { useEffect } from "react";
import { Loader2, X } from "../../components/icons";
import { IconButton } from "@/components/ui";
import { t } from "@/i18n";
import { useReceiptImage } from "./api";

/** Celá fotka dokladu na čiernom pozadí. Priblížiš ju dvoma prstami a posúvaš ju ťahaním. */
export function ImageViewer({ path, onClose }: { path: string | null; onClose: () => void }) {
  const image = useReceiptImage(path ?? undefined);
  useEffect(() => {
    if (!path) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [path, onClose]);
  if (!path) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={t("viewer.title")} data-theme-scope="dark" className="fixed inset-0 z-50 flex animate-fade flex-col bg-sunken text-text">
      <div className="flex justify-end p-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <IconButton label={t("common.close")} onClick={onClose} className="text-text active:bg-pressed">
          <X className="size-6" />
        </IconButton>
      </div>
      <div className="min-h-0 flex-1 overflow-auto pb-safe" style={{ touchAction: "pan-x pan-y pinch-zoom" }}>
        {image.data ? (
          <img src={image.data} alt={t("viewer.title")} className="mx-auto w-full max-w-3xl" />
        ) : (
          <div className="flex justify-center py-20 text-text-2">
            {image.isError ? t("viewer.failed") : <Loader2 className="size-6 animate-spin" aria-label={t("common.loading")} />}
          </div>
        )}
      </div>
    </div>
  );
}
