import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Session } from "@supabase/supabase-js";
import { colorScheme } from "nativewind";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

import { clearOverview } from "./data";

export type ThemeChoice = "system" | "light" | "dark";
export type Profile = {
  id: string; full_name: string; grade: number; notify_reminders: boolean; notify_achievements: boolean; theme: ThemeChoice;
};

type AuthValue = {
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  theme: ThemeChoice;
  setTheme: (theme: ThemeChoice) => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: Partial<Omit<Profile, "id" | "grade">>) => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);
const THEME_KEY = "gradio.theme";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [theme, setThemeState] = useState<ThemeChoice>("system");
  const userId = session?.user.id ?? null;

  const applyTheme = useCallback((next: ThemeChoice) => {
    setThemeState(next);
    colorScheme.set(next);
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY)
      .then((saved) => {
        if (saved === "light" || saved === "dark" || saved === "system") applyTheme(saved);
      })
      .catch(() => {});
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setReady(true);
    });
    supabase.auth.getSession().then(({ data: current }) => {
      setSession(current.session);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [applyTheme]);

  const refreshProfile = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from("profiles")
      .select("id, full_name, grade, notify_reminders, notify_achievements, theme")
      .eq("id", userId)
      .maybeSingle();
    if (data) setProfile(data as Profile);
  }, [userId]);

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      clearOverview();
      return;
    }
    void refreshProfile();
  }, [userId, refreshProfile]);

  const value = useMemo<AuthValue>(
    () => ({
      ready,
      session,
      profile,
      theme,
      setTheme: (next) => {
        applyTheme(next);
        AsyncStorage.setItem(THEME_KEY, next).catch(() => {});
        if (userId) void supabase.from("profiles").update({ theme: next }).eq("id", userId);
      },
      refreshProfile,
      updateProfile: async (patch) => {
        if (!userId) return "You are signed out.";
        const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
        if (error) return "We could not save your changes.";
        setProfile((p) => (p ? { ...p, ...patch } : p));
        return null;
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
    }),
    [ready, session, profile, theme, userId, applyTheme, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
