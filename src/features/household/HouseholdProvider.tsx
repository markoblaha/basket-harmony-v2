/**
 * Aktuálna domácnosť. Databáza dovoľuje byť vo viacerých domácnostiach;
 * aplikácia vždy pracuje s jednou vybranou (zapamätá si ju v prehliadači).
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { errorMessage, isAuthError } from "@/lib/errors";
import { signOutHere } from "@/features/auth/api";
import { ErrorState, Skeleton } from "@/components/ui";
import { useHouseholds, type Household } from "./api";
import { setCurrentHouseholdId } from "./current";

const STORAGE_KEY = "bh.householdId";

type HouseholdState = {
  household: Household;
  households: Household[];
  select: (id: string) => void;
};

const HouseholdContext = createContext<HouseholdState | null>(null);

export function rememberHousehold(id: string) {
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    /* súkromný režim prehliadača – nevadí */
  }
}

function readStored(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function HouseholdProvider({ children }: { children: ReactNode }) {
  const households = useHouseholds();
  const location = useLocation();
  const [selected, setSelected] = useState<string | null>(readStored);

  const household = useMemo(() => {
    const list = households.data ?? [];
    return list.find((h) => h.id === selected) ?? list[0] ?? null;
  }, [households.data, selected]);

  setCurrentHouseholdId(household?.id ?? null);
  useEffect(() => {
    if (household) rememberHousehold(household.id);
  }, [household]);

  // Studený štart: rovnaká kostra ako na obrazovkách (nie bodky a potom kostra).
  if (households.isPending) return <Skeleton kind="page" />;
  if (households.isError) {
    // Zrušená/vypršaná relácia: odhlásiť v zariadení → AuthProvider otvorí prihlásenie (inak slepá ulička so „Skúsiť znova“).
    const signIn = isAuthError(households.error) ? () => void signOutHere() : undefined;
    return <ErrorState error={errorMessage(households.error)} onRetry={() => households.refetch()} onSignIn={signIn} />;
  }
  if (!household) {
    // Ešte nie je v žiadnej domácnosti -> úvodné nastavenie.
    return <Navigate to="/onboarding" replace state={{ from: location.pathname }} />;
  }

  return (
    <HouseholdContext.Provider value={{ household, households: households.data, select: setSelected }}>
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHousehold() {
  const ctx = useContext(HouseholdContext);
  if (!ctx) throw new Error("useHousehold mimo HouseholdProvider");
  return ctx;
}
