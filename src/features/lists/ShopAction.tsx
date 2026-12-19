import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { ActionBar } from "@/components/ActionBar";
import { useToast } from "@/components/toast";
import { t } from "@/i18n";
import { errorMessage } from "@/lib/errors";
import { useStartShopping, type ShoppingList } from "./api";
import { listDay } from "./dates";
import { useListTitle } from "./useListTitle";

export function ShopAction({ list, secondary }: { list: ShoppingList; secondary?: ReactNode }) {
  const navigate = useNavigate();
  const toast = useToast();
  const start = useStartShopping(list.id);
  const title = useListTitle(list.household_id)(list);
  const name = list.planned_for ? `${title} · ${listDay(list)}` : title;

  // Realtime môže vymeniť kartu ešte pred odpoveďou servera. Počkáme aj vtedy, ale nemeníme už otvorenú inú stránku.
  async function go() {
    if (start.isPending) return;
    const screen = window.location.href;
    try {
      await start.mutateAsync();
      if (window.location.href === screen) navigate(`/lists/${list.id}`);
    } catch (error) {
      toast.show(errorMessage(error), "error");
    }
  }

  return (
    <ActionBar icon="basket" label={t("ls.startShopAria", { name })} pending={start.isPending} secondary={secondary} onClick={go}>
      {t("home.goShop")} · {title}
    </ActionBar>
  );
}
