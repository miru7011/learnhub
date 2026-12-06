"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, errorText } from "@/lib/api";

export interface SessionUser {
  id: number;
  email: string;
  name: string;
  picture: string | null;
  role: "user" | "admin";
}

interface AuthValue {
  user: SessionUser | null;
  loading: boolean;
  loginWithGoogle: (credential: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api<{ user: SessionUser | null }>("/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  const loginWithGoogle = useCallback(async (credential: string) => {
    const r = await api<{ user: SessionUser }>("/auth/google", { method: "POST", json: { credential } });
    setUser(r.user);
  }, []);
  const logout = useCallback(async () => {
    await api("/auth/logout", { method: "POST" });
    setUser(null);
  }, []);
  const value: AuthValue = { user, loading, loginWithGoogle, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("AuthProvider가 없습니다.");
  return ctx;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (cfg: { client_id: string; callback: (res: { credential: string }) => void; ux_mode?: string }) => void;
          renderButton: (el: HTMLElement, cfg: Record<string, string>) => void;
        };
      };
    };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";

export function GoogleSignIn() {
  const { user, loading, loginWithGoogle, logout } = useAuth();
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!CLIENT_ID || user || loading) return;
    let alive = true;
    const paint = () => {
      if (!alive || !ref.current || !window.google) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        ux_mode: "popup",
        callback: async (res) => {
          try {
            setError(null);
            await loginWithGoogle(res.credential);
          } catch (err) {
            setError(errorText(err));
          }
        },
      });
      ref.current.innerHTML = "";
      // phones: the full "Google 계정으로 로그인" pill (~200px) pushes the header past 360–430px → icon-only button
      const narrow = window.matchMedia("(max-width: 639px)").matches;
      window.google.accounts.id.renderButton(
        ref.current,
        narrow
          ? { type: "icon", theme: "outline", size: "large", shape: "circle", locale: "ko" }
          : { theme: "outline", size: "medium", shape: "pill", locale: "ko", text: "signin_with" },
      );
    };
    if (window.google?.accounts?.id) {
      paint();
      return () => {
        alive = false;
      };
    }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = paint;
    script.onerror = () => setError("Google 로그인 버튼을 불러오지 못했습니다.");
    document.head.appendChild(script);
    return () => {
      alive = false;
    };
  }, [user, loading, loginWithGoogle]);

  if (loading) return <span className="user-chip">…</span>;
  if (user) {
    return (
      <button type="button" className="icon-btn" onClick={() => logout().catch((err) => setError(errorText(err)))}>
        {user.name} · 로그아웃
      </button>
    );
  }
  return (
    <div>
      <div ref={ref} />
      {error ? <p className="error">{error}</p> : null}
    </div>
  );
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "dark" ? "dark" : "light");
  }, []);
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={theme === "dark" ? "밝은 화면으로 전환" : "어두운 화면으로 전환"}
      onClick={() => {
        const next = theme === "dark" ? "light" : "dark";
        document.documentElement.dataset.theme = next;
        localStorage.setItem("lh-theme", next);
        setTheme(next);
      }}
    >
      {theme === "dark" ? "밝게" : "어둡게"}
    </button>
  );
}
