"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./api";
import { roleHome } from "./labels";
import type { Profile, Role, Shop } from "./types";

interface AuthState {
  user: Profile | null;
  profile: Profile | null;
  shop: Shop | null;
  loading: boolean;
  refresh: () => Promise<Profile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [shop, setShop] = useState<Shop | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await api<{ user: Profile | null; shop: Shop | null }>("/api/auth/me");
      setUser(me.user);
      setShop(me.shop);
      return me.user;
    } catch {
      setUser(null);
      setShop(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => refresh(), 0);
    return () => clearTimeout(first);
  }, [refresh]);

  const signOut = useCallback(async () => {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    setUser(null);
    setShop(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, profile: user, shop, loading, refresh, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Client-side guard: no session -> /login, wrong role -> own dashboard. Server routes enforce roles too. */
export function useRequireRole(role: Role) {
  const { user, profile, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!profile) router.replace("/login");
    else if (profile.role !== role) router.replace(roleHome(profile.role));
  }, [loading, profile, role, router]);

  const ready = !loading && !!profile && profile.role === role;
  return { ready, user, profile };
}
