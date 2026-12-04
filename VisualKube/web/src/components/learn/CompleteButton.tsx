"use client";

import Link from "next/link";
import { useState } from "react";
import { useProgress } from "@/components/providers/ProgressProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage } from "@/lib/api";

export function CompleteButton({ slug, next }: { slug: string; next: { slug: string; title: string } | null }) {
  const { isDone, complete, uncomplete, ready } = useProgress();
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const done = isDone(slug);

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      if (done) await uncomplete(slug);
      else await complete(slug);
    } catch (err) {
      setError(`서버에 저장하지 못했습니다 (이 기기에는 저장됨): ${errorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="complete-row">
      <div style={{ minWidth: 0, flex: "1 1 240px" }}>
        <strong style={{ display: "block" }}>{done ? "이 단계를 완료했습니다" : "다 읽고 실습까지 마쳤나요?"}</strong>
        <span style={{ fontSize: "0.88rem", color: "var(--ink-3)" }}>
          {user ? "진행률은 계정에 저장됩니다." : "로그인하지 않으면 이 브라우저에만 저장됩니다."}
        </span>
        {error ? (
          <p className="field-error" role="alert" style={{ margin: "4px 0 0" }}>
            {error}
          </p>
        ) : null}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className={done ? "btn btn-ok" : "btn btn-primary"} onClick={toggle} disabled={busy || !ready} aria-pressed={done} data-testid="complete-button">
          {done ? (
            <>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M5 12l5 5L20 7" />
              </svg>
              학습 완료됨
            </>
          ) : (
            "학습 완료"
          )}
        </button>
        {done && next ? (
          <Link className="btn btn-secondary" href={`/learn/${next.slug}`}>
            다음 단계로
          </Link>
        ) : null}
      </div>
    </div>
  );
}
