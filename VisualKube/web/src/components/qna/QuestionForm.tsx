"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { LessonSummary } from "@/lib/content/schema";
import { api, errorMessage, type ApiQuestion } from "@/lib/api";
import { LoginGate, MarkdownEditor } from "@/components/common";

export function QuestionForm({ lessons, initialLesson }: { lessons: LessonSummary[]; initialLesson: string }) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [lesson, setLesson] = useState(initialLesson);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return setError("제목을 2자 이상 입력하세요.");
    if (!body.trim()) return setError("내용을 입력하세요.");
    setBusy(true);
    setError("");
    try {
      const res = await api<{ question: ApiQuestion }>("/questions", { method: "POST", json: { title: title.trim(), body, lessonSlug: lesson || null } });
      router.push(`/qna/${res.question.id}`);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <LoginGate reason="질문을 작성하려면 로그인해야 합니다.">
      <form className="form-grid" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="q-lesson">관련 강의</label>
          <select id="q-lesson" className="select" value={lesson} onChange={(e) => setLesson(e.target.value)}>
            <option value="">선택 안 함 (일반 질문)</option>
            {lessons.map((l) => (
              <option key={l.slug} value={l.slug}>
                Step {l.step}. {l.title}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="q-title">
            제목<span aria-hidden="true"> *</span>
          </label>
          <input id="q-title" name="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} required placeholder="예: Pod가 계속 Pending 상태에 머물러요" />
        </div>
        <MarkdownEditor label="내용" name="body" value={body} onChange={setBody} maxLength={20000} required hint="어떤 명령을 실행했고 어떤 결과가 나왔는지 함께 적으면 답을 받기 쉽습니다." />
        {error ? (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        ) : null}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="submit" className="btn btn-primary" disabled={busy} data-testid="submit-question">
            {busy ? "등록 중…" : "질문 등록"}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => router.back()}>
            취소
          </button>
        </div>
      </form>
    </LoginGate>
  );
}
