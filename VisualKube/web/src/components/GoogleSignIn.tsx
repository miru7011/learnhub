"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "./providers/AuthProvider";
import { errorMessage } from "@/lib/api";

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
const GIS_SRC = "https://accounts.google.com/gsi/client";

let scriptPromise: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if (typeof window === "undefined") return Promise.reject(new Error("no window"));
  if (window.google?.accounts?.id) return Promise.resolve();
  scriptPromise ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = GIS_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => {
      scriptPromise = null;
      reject(new Error("Google 로그인 스크립트를 불러오지 못했습니다."));
    };
    document.head.appendChild(s);
  });
  return scriptPromise;
}

// GIS keeps a single global callback; route it to whichever button mounted last.
let activeHandler: ((cred: string) => void) | null = null;
let initialized = false;

export function GoogleSignIn({ compact = false, onSuccess }: { compact?: boolean; onSuccess?: () => void }) {
  const { loginWithGoogle } = useAuth();
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!CLIENT_ID) return;
    let alive = true;
    activeHandler = async (credential) => {
      try {
        setError(null);
        await loginWithGoogle(credential);
        onSuccess?.();
      } catch (err) {
        setError(errorMessage(err));
      }
    };
    loadGis()
      .then(() => {
        if (!alive || !ref.current || !window.google) return;
        if (!initialized) {
          window.google.accounts.id.initialize({
            client_id: CLIENT_ID,
            callback: (res) => activeHandler?.(res.credential),
            ux_mode: "popup",
            cancel_on_tap_outside: true,
          });
          initialized = true;
        }
        ref.current.innerHTML = "";
        const dark = document.documentElement.dataset.theme === "dark";
        window.google.accounts.id.renderButton(ref.current, {
          type: compact ? "icon" : "standard",
          theme: dark ? "filled_black" : "outline",
          size: "large",
          text: "signin_with",
          shape: compact ? "circle" : "pill",
          locale: "ko",
        });
        setLoaded(true);
      })
      .catch((err: Error) => alive && setError(err.message));
    return () => {
      alive = false;
    };
  }, [compact, loginWithGoogle, onSuccess]);

  if (!CLIENT_ID) {
    return <span className="field-hint">Google 로그인이 설정되지 않았습니다 (NEXT_PUBLIC_GOOGLE_CLIENT_ID).</span>;
  }
  return (
    <div className="google-signin" style={{ minHeight: 44, display: "grid", alignItems: "center" }}>
      <div ref={ref} aria-label="Google 계정으로 로그인" style={{ minHeight: 40 }} />
      {!loaded && !error ? <span className="sr-only">Google 로그인 버튼을 불러오는 중</span> : null}
      {error ? (
        <p className="field-error" role="alert" style={{ margin: "6px 0 0" }}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
