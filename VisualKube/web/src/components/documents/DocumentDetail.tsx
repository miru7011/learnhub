"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError, categoryLabel, errorMessage, formatBytes, formatDate, type ApiDocument } from "@/lib/api";
import { useAuth } from "@/components/providers/AuthProvider";
import { UserMarkdown } from "@/components/markdown/UserMarkdown";
import { Avatar } from "@/components/common";

export function DocumentDetail({ id }: { id: number }) {
  const router = useRouter();
  const { user } = useAuth();
  const [doc, setDoc] = useState<ApiDocument | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    api<{ document: ApiDocument }>(`/documents/${id}`)
      .then((r) => setDoc(r.document))
      .catch((err) => setError({ status: err instanceof ApiError ? err.status : 0, message: errorMessage(err) }));
  }, [id]);

  if (error)
    return (
      <div className="empty">
        <p style={{ margin: "0 0 12px" }}>{error.status === 404 ? "자료를 찾을 수 없습니다. 삭제되었거나 주소가 잘못되었습니다." : `자료를 불러오지 못했습니다. ${error.message}`}</p>
        <Link className="btn btn-secondary" href="/documents">
          자료실로
        </Link>
      </div>
    );
  if (!doc) return <p className="empty" aria-busy="true">불러오는 중…</p>;

  const canModify = !!user && (user.id === doc.userId || user.role === "admin");
  const remove = async () => {
    if (!window.confirm("이 자료를 삭제할까요? 목록과 검색에서 사라집니다.")) return;
    try {
      await api(`/documents/${doc.id}`, { method: "DELETE" });
      router.push("/documents");
    } catch (err) {
      setActionError(errorMessage(err));
    }
  };

  return (
    <article className="panel post" aria-labelledby="doc-title">
      <div className="post-head">
        <span className="chip chip-accent">{categoryLabel(doc.category)}</span>
        {doc.tags.map((t) => (
          <Link key={t} href={`/documents?q=${encodeURIComponent(t)}`}>
            #{t}
          </Link>
        ))}
      </div>
      <h1 id="doc-title" style={{ fontSize: "clamp(1.4rem, 1.1rem + 1.2vw, 2rem)", margin: "0 0 8px", lineHeight: 1.3 }}>
        {doc.title}
      </h1>
      {doc.summary ? <p style={{ margin: "0 0 12px", color: "var(--ink-2)", fontSize: "1.05rem" }}>{doc.summary}</p> : null}
      <div className="post-head">
        <Avatar name={doc.author.name} picture={doc.author.picture} />
        <strong style={{ color: "var(--ink)" }}>{doc.author.name}</strong>
        <span>{formatDate(doc.createdAt)}</span>
        {doc.updatedAt !== doc.createdAt ? <span>수정 {formatDate(doc.updatedAt)}</span> : null}
      </div>
      {doc.file ? (
        <div className="panel" style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, marginBottom: 16, flexWrap: "wrap", background: "var(--surface-2)" }}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
            <path d="M14 3v6h6" />
          </svg>
          <span style={{ flex: "1 1 160px", minWidth: 0, overflowWrap: "anywhere" }}>
            <strong>{doc.file.name}</strong> <span style={{ color: "var(--ink-3)", fontSize: "0.88rem" }}>({formatBytes(doc.file.size)})</span>
          </span>
          <a className="btn btn-secondary" href={`/api/documents/${doc.id}/file`} download data-testid="download-file">
            내려받기
          </a>
        </div>
      ) : null}
      {doc.body.trim() ? <UserMarkdown source={doc.body} /> : <p style={{ color: "var(--ink-3)" }}>본문이 없습니다. 첨부 파일을 확인하세요.</p>}
      {actionError ? (
        <p className="alert alert-error" role="alert">
          {actionError}
        </p>
      ) : null}
      {canModify ? (
        <div className="post-actions" style={{ marginTop: 24 }}>
          <Link className="btn btn-secondary" href={`/documents/${doc.id}/edit`}>
            수정
          </Link>
          <button className="btn btn-danger" type="button" onClick={remove}>
            삭제
          </button>
        </div>
      ) : null}
    </article>
  );
}
