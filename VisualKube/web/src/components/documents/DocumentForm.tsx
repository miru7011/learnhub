"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, ApiError, DOCUMENT_CATEGORIES, errorMessage, formatBytes, type ApiDocument } from "@/lib/api";
import { LoginGate, MarkdownEditor } from "@/components/common";
import { useAuth } from "@/components/providers/AuthProvider";

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp,.md,.txt,.docx,.pptx,.xlsx,.zip";
const ALLOWED_EXT = ACCEPT.split(",");

/** Client-side pre-check mirroring the server rules; the server remains the authority. */
export function checkFile(file: File | null): string | null {
  if (!file) return null;
  const ext = `.${file.name.split(".").pop()?.toLowerCase() ?? ""}`;
  if (!ALLOWED_EXT.includes(ext)) return "허용되지 않는 파일 형식입니다 (pdf, png, jpg, webp, md, txt, docx, pptx, xlsx, zip).";
  if (file.size > MAX_FILE_BYTES) return `파일이 너무 큽니다 (${formatBytes(file.size)}). 10MB 이하만 올릴 수 있습니다.`;
  if (file.size === 0) return "빈 파일은 올릴 수 없습니다.";
  return null;
}

function Form({ existing }: { existing: ApiDocument | null }) {
  const router = useRouter();
  const [title, setTitle] = useState(existing?.title ?? "");
  const [summary, setSummary] = useState(existing?.summary ?? "");
  const [body, setBody] = useState(existing?.body ?? "");
  const [category, setCategory] = useState(existing?.category ?? "guide");
  const [tags, setTags] = useState(existing?.tags.join(", ") ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [removeFile, setRemoveFile] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return setError("제목을 2자 이상 입력하세요.");
    const fileErr = checkFile(file);
    if (fileErr) return setError(fileErr);
    const fd = new FormData();
    fd.set("title", title.trim());
    fd.set("summary", summary.trim());
    fd.set("body", body);
    fd.set("category", category);
    fd.set("tags", tags);
    if (file) fd.set("file", file);
    if (existing && removeFile && !file) fd.set("removeFile", "true");
    setBusy(true);
    setError("");
    try {
      const res = await api<{ document: ApiDocument }>(existing ? `/documents/${existing.id}` : "/documents", {
        method: existing ? "PATCH" : "POST",
        form: fd,
        timeoutMs: 120_000,
      });
      router.push(`/documents/${res.document.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <form className="form-grid" onSubmit={submit} noValidate>
      <div className="field">
        <label htmlFor="d-title">
          제목<span aria-hidden="true"> *</span>
        </label>
        <input id="d-title" name="title" className="input" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} required />
      </div>
      <div className="form-row">
        <div className="field">
          <label htmlFor="d-cat">분류</label>
          <select id="d-cat" name="category" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            {DOCUMENT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="d-tags">태그</label>
          <input id="d-tags" name="tags" className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="쉼표로 구분 (최대 10개)" maxLength={340} />
        </div>
      </div>
      <div className="field">
        <label htmlFor="d-summary">요약</label>
        <input id="d-summary" name="summary" className="input" value={summary} maxLength={500} onChange={(e) => setSummary(e.target.value)} placeholder="목록에 보일 한두 문장" />
      </div>
      <MarkdownEditor label="본문" name="body" value={body} onChange={setBody} maxLength={100000} rows={12} />
      <div className="field">
        <label htmlFor="d-file">첨부 파일</label>
        <input
          id="d-file"
          name="file"
          type="file"
          accept={ACCEPT}
          className="input"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            setError(checkFile(f) ?? "");
          }}
        />
        <span className="field-hint">pdf, png, jpg, webp, md, txt, docx, pptx, xlsx, zip · 최대 10MB</span>
        {existing?.file && !file ? (
          <label style={{ display: "flex", gap: 8, alignItems: "center", minHeight: 44 }}>
            <input type="checkbox" checked={removeFile} onChange={(e) => setRemoveFile(e.target.checked)} style={{ width: 18, height: 18 }} />
            기존 첨부({existing.file.name}) 삭제
          </label>
        ) : null}
      </div>
      {error ? (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      ) : null}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="submit" className="btn btn-primary" disabled={busy} data-testid="submit-document">
          {busy ? "저장 중…" : existing ? "변경 저장" : "자료 등록"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => router.back()}>
          취소
        </button>
      </div>
    </form>
  );
}

export function DocumentForm({ id }: { id?: number }) {
  return (
    <LoginGate reason="자료를 등록하거나 고치려면 로그인해야 합니다.">
      {id ? <EditLoader id={id} /> : <Form existing={null} />}
    </LoginGate>
  );
}

function EditLoader({ id }: { id: number }) {
  const { user } = useAuth();
  const [doc, setDoc] = useState<ApiDocument | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api<{ document: ApiDocument }>(`/documents/${id}`)
      .then((r) => setDoc(r.document))
      .catch((err) => setError(err instanceof ApiError && err.status === 404 ? "자료를 찾을 수 없습니다." : errorMessage(err)));
  }, [id]);
  if (error)
    return (
      <p className="alert alert-error" role="alert">
        {error}
      </p>
    );
  if (!doc) return <p className="empty">불러오는 중…</p>;
  if (user && user.id !== doc.userId && user.role !== "admin") return <p className="alert alert-error">작성자 또는 관리자만 수정할 수 있습니다.</p>;
  return <Form existing={doc} />;
}
