"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, type ApiUser } from "@/lib/api";

interface AuthState {
  user: ApiUser | null;
  loading: boolean;
  /** Set when /api/auth/me failed for a reason other than "not logged in". */
  unavailable: boolean;
  loginWithGoogle(credential: string): Promise<void>;
  logout(): Promise<void>;
  refresh(): Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const res = await api<{ user: ApiUser | null }>("/auth/me", { timeoutMs: 8_000 });
      setUser(res.user);
      setUnavailable(false);
    } catch {
      setUser(null);
      setUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    api<{ user: ApiUser | null }>("/auth/me", { timeoutMs: 8_000 })
      .then((res) => {
        if (!alive) return;
        setUser(res.user);
        setUnavailable(false);
      })
      .catch(() => alive && setUnavailable(true))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  const loginWithGoogle = useCallback(async (credential: string) => {
    const res = await api<{ user: ApiUser }>("/auth/google", { method: "POST", json: { credential } });
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      window.google?.accounts.id.disableAutoSelect();
    }
  }, []);

  const value = useMemo(() => ({ user, loading, unavailable, loginWithGoogle, logout, refresh }), [user, loading, unavailable, loginWithGoogle, logout, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
