"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { useAuth } from "./providers/AuthProvider";
import { GoogleSignIn } from "./GoogleSignIn";
import { UserMarkdown } from "./markdown/UserMarkdown";

/** Renders children only for logged-in users; otherwise explains why and offers Google sign-in. */
export function LoginGate({ children, reason }: { children: React.ReactNode; reason: string }) {
  const { user, loading, unavailable } = useAuth();
  if (loading) return <p className="empty" aria-busy="true">로그인 상태를 확인하는 중…</p>;
  if (user) return <>{children}</>;
  return (
    <div className="panel login-gate" data-testid="login-gate">
      <strong style={{ fontSize: "1.1rem" }}>로그인이 필요합니다</strong>
      <p style={{ margin: 0, color: "var(--ink-2)" }}>{reason} Google 계정으로 로그인하면 바로 이어서 할 수 있습니다.</p>
      {unavailable ? <p className="alert alert-error">API 서버에 연결하지 못했습니다. 서버가 실행 중인지 확인하세요.</p> : null}
      <GoogleSignIn />
    </div>
  );
}

/** Markdown textarea with a sanitized preview tab. */
export function MarkdownEditor({
  label,
  value,
  onChange,
  maxLength,
  required,
  rows = 10,
  name,
  hint,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength: number;
  required?: boolean;
  rows?: number;
  name: string;
  hint?: string;
}) {
  const [tab, setTab] = useState<"write" | "preview">("write");
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <div className="tabs" role="tablist" aria-label={`${label} 편집 방식`}>
        <button type="button" role="tab" aria-selected={tab === "write"} onClick={() => setTab("write")}>
          작성
        </button>
        <button type="button" role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")}>
          미리보기
        </button>
      </div>
      {tab === "write" ? (
        <textarea id={id} name={name} className="textarea" value={value} onChange={(e) => onChange(e.target.value)} maxLength={maxLength} required={required} rows={rows} aria-describedby={`${id}-hint`} />
      ) : (
        <div className="preview-box" aria-live="polite">
          {value.trim() ? <UserMarkdown source={value} /> : <p style={{ color: "var(--ink-3)", margin: 0 }}>미리 볼 내용이 없습니다.</p>}
        </div>
      )}
      <span id={`${id}-hint`} className="field-hint">
        {hint ?? "마크다운을 쓸 수 있습니다. 코드는 ```yaml 처럼 언어를 적어 주세요."} ({value.length.toLocaleString()}/{maxLength.toLocaleString()}자)
      </span>
    </div>
  );
}

export function Pagination({ page, totalPages, hrefFor }: { page: number; totalPages: number; hrefFor: (p: number) => string }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pagination" aria-label="페이지">
      {page > 1 ? (
        <Link className="btn btn-secondary" href={hrefFor(page - 1)} rel="prev">
          이전
        </Link>
      ) : null}
      <span aria-current="page">
        {page} / {totalPages}
      </span>
      {page < totalPages ? (
        <Link className="btn btn-secondary" href={hrefFor(page + 1)} rel="next">
          다음
        </Link>
      ) : null}
    </nav>
  );
}

export function Avatar({ name, picture }: { name: string; picture: string | null }) {
  return picture ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img className="avatar" src={picture} alt="" referrerPolicy="no-referrer" style={{ width: 28, height: 28 }} />
  ) : (
    <span className="avatar" aria-hidden="true" style={{ width: 28, height: 28 }}>
      {name.slice(0, 1)}
    </span>
  );
}
