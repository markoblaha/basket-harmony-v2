/** Anglické texty. Typ `Record<Key, string>` zaručí, že nechýba ani jeden kľúč zo slovenčiny. */
import type { sk } from "../sk";
import { enCategories } from "./categories";
import { enCommon } from "./common";
import { enErrors } from "./errors";
import { enMore } from "./more";
import { enVoice } from "./voice";
import { enTrips } from "./trips";
import { enAnalytics } from "./analytics";
import { enLists } from "./lists";
import { enAuth } from "./auth";
import { enReceipts } from "./receipts";
import { enRecipes } from "./recipes";
import { enLs } from "./ls";
import { enAn } from "./an";
import { enHelp } from "./help";
import { enLegal } from "./legal";
import { enPlus } from "./plus";
import { enHealth } from "./health";

export const enModules = [enCommon, enMore, enVoice, enTrips, enAnalytics, enLists, enAuth, enReceipts, enRecipes, enLs, enAn, enHelp, enLegal, enPlus, enHealth, enErrors, enCategories] as const;

export const en: Record<keyof typeof sk, string> = {
  ...enCommon,
  ...enMore,
  ...enVoice,
  ...enTrips,
  ...enAnalytics,
  ...enLists,
  ...enAuth,
  ...enReceipts,
  ...enRecipes,
  ...enLs,
  ...enAn,
  ...enHelp,
  ...enLegal,
  ...enPlus,
  ...enHealth,
  ...enErrors,
  ...enCategories,
};
