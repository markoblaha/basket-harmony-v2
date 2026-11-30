/**
 * Kto je prihlásený. Supabase si prihlásenie pamätá v prehliadači; tu len
 * počúvame jeho zmeny (prihlásenie, odhlásenie, obnovenie tokenu, obnova hesla)
 * a sprístupníme ich celej aplikácii.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { clearCache, isNetworkError } from "@/lib/offlineCache";
import { bigClear } from "@/lib/bigCache";
import { supabase } from "@/lib/supabase";

type AuthState = {
  loading: boolean;
  session: Session | null;
  user: User | null;
  /** true po kliknutí na odkaz z e-mailu "zabudnuté heslo" */
  passwordRecovery: boolean;
  clearPasswordRecovery: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

/**
 * Prihlásenie uložené v telefóne – prečítané hneď, bez čakania na server. Keď prihlásenie prepadlo (appka otvorená
 * po hodine a viac), getSession() ho najprv obnovuje cez sieť; v obchode so slabým signálom to trvalo sekundy a appka
 * zatiaľ ukazovala prázdnu obrazovku. Používateľ je známy hneď (id sa nemení), údaje sa ukážu z pamäte telefónu a
 * dopyty na server počkajú, kým knižnica prihlásenie obnoví. Ak obnovenie zlyhá (odhlásený inde), príde SIGNED_OUT.
 */
function storedSession(): Session | null {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !/^sb-.+-auth-token$/.test(k)) continue;
      const v = JSON.parse(localStorage.getItem(k) ?? "null") as Session | null;
      if (v?.user?.id && v.refresh_token) return v;
    }
  } catch {
    /* nedostupná pamäť – počká sa na server */
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [initial] = useState(storedSession);
  const [loading, setLoading] = useState(!initial);
  const [session, setSession] = useState<Session | null>(initial);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      // Bez signálu obnovenie prihlásenia zlyhá sieťovou chybou – uložené prihlásenie vtedy ostáva (appka funguje
      // z pamäte a obnoví ho neskôr sama). Odhlásiť len keď server prihlásenie naozaj odmietol.
      if (!data.session && error && initial && isNetworkError(error)) {
        setLoading(false);
        return;
      }
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      // Po odhlásení zmažeme všetky údaje z pamäte, aby ich nevidel ďalší používateľ.
      if (event === "SIGNED_OUT") {
        queryClient.clear();
        clearCache();
        void bigClear();
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient, initial]);

  return (
    <AuthContext.Provider
      value={{
        loading,
        session,
        user: session?.user ?? null,
        passwordRecovery,
        clearPasswordRecovery: () => setPasswordRecovery(false),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth mimo AuthProvider");
  return ctx;
}

export function useUserId(): string {
  const { user } = useAuth();
  // Kód (nie veta) – errorMessage ho preloží na „Prihlás sa“ v jazyku appky.
  if (!user) throw new Error("NOT_AUTHENTICATED");
  return user.id;
}
