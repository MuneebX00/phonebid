"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";
import { roleHome } from "./labels";
import type { Profile, Role } from "./types";

interface AuthState {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const supabase = getSupabase();
    try {
      const { data } = await supabase.auth.getSession();
      const u = data.session?.user ?? null;
      let p: Profile | null = null;
      if (u) {
        const { data: row } = await supabase.from("profiles").select("*").eq("id", u.id).maybeSingle();
        p = (row as Profile) ?? null;
      }
      setUser(u);
      setProfile(p);
      return p;
    } catch {
      setUser(null);
      setProfile(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => refresh(), 0);
    const { data } = getSupabase().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        // defer: never await Supabase calls inside this callback
        setTimeout(() => refresh(), 0);
      }
    });
    return () => {
      clearTimeout(first);
      data.subscription.unsubscribe();
    };
  }, [refresh]);

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    setUser(null);
    setProfile(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile, loading, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Client-side guard: no session -> /login, wrong role -> own dashboard. */
export function useRequireRole(role: Role) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user || !profile) router.replace("/login");
    else if (profile && profile.role !== role) router.replace(roleHome(profile.role));
  }, [loading, user, profile, role, router]);

  const ready = !loading && !!user && !!profile && profile.role === role;
  return { ready, user, profile, missingProfile: !loading && !!user && !profile };
}
