"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { LessonSummary } from "@/lib/content/schema";
import { api, ApiError, errorMessage, formatDate, type ApiAnswer, type ApiQuestion } from "@/lib/api";
import { useAuth } from "@/components/providers/AuthProvider";
import { UserMarkdown } from "@/components/markdown/UserMarkdown";
import { Avatar, LoginGate, MarkdownEditor } from "@/components/common";

type Detail = { question: ApiQuestion; answers: ApiAnswer[] };

function AnswerItem({
  answer,
  accepted,
  canAccept,
  onAccept,
  onChanged,
  onDeleted,
}: {
  answer: ApiAnswer;
  accepted: boolean;
  canAccept: boolean;
  onAccept: (id: number | null) => Promise<void>;
  onChanged: (a: ApiAnswer) => void;
  onDeleted: (id: number) => void;
}) {
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(answer.body);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = !!user && (user.id === answer.userId || user.role === "admin");

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await api<{ answer: ApiAnswer }>(`/answers/${answer.id}`, { method: "PATCH", json: { body } });
      onChanged(res.answer);
      setEditing(false);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!window.confirm("이 답변을 삭제할까요? 삭제하면 목록에서 사라집니다.")) return;
    try {
      await api(`/answers/${answer.id}`, { method: "DELETE" });
      onDeleted(answer.id);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <li className="panel post answer" data-accepted={accepted} data-testid={`answer-${answer.id}`}>
      <div className="post-head">
        <Avatar name={answer.author.name} picture={answer.author.picture} />
        <strong style={{ color: "var(--ink)" }}>{answer.author.name}</strong>
        <span>{formatDate(answer.createdAt)}</span>
        {accepted ? <span className="chip chip-ok">채택된 답변</span> : null}
      </div>
      {editing ? (
        <div style={{ display: "grid", gap: 8 }}>
          <MarkdownEditor label="답변 수정" name="answer-edit" value={body} onChange={setBody} maxLength={10000} rows={6} />
          <div className="post-actions">
            <button className="btn btn-primary" type="button" onClick={save} disabled={busy || !body.trim()}>
              저장
            </button>
            <button className="btn btn-ghost" type="button" onClick={() => setEditing(false)}>
              취소
            </button>
          </div>
        </div>
      ) : (
        <UserMarkdown source={answer.body} />
      )}
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
      {!editing && (canAccept || mine) ? (
        <div className="post-actions">
          {canAccept ? (
            <button className={accepted ? "btn btn-secondary" : "btn btn-ok"} type="button" onClick={() => onAccept(accepted ? null : answer.id)} data-testid={`accept-${answer.id}`}>
              {accepted ? "채택 취소" : "이 답변 채택"}
            </button>
          ) : null}
          {mine ? (
            <>
              <button className="btn btn-ghost" type="button" onClick={() => setEditing(true)}>
                수정
              </button>
              <button className="btn btn-danger" type="button" onClick={remove}>
                삭제
              </button>
            </>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export function QuestionDetail({ id, lessons }: { id: number; lessons: LessonSummary[] }) {
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState<Detail | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [editing, setEditing] = useState(false);
  const [edit, setEdit] = useState({ title: "", body: "" });
  const loadedFor = useRef<number | null>(null);

  useEffect(() => {
    if (loadedFor.current === id) return; // StrictMode double-invoke would count two views
    loadedFor.current = id;
    api<Detail>(`/questions/${id}`)
      .then(setData)
      .catch((err) => setError({ status: err instanceof ApiError ? err.status : 0, message: errorMessage(err) }));
  }, [id]);

  if (error) {
    return (
      <div className="empty">
        <p style={{ margin: "0 0 12px" }}>{error.status === 404 ? "질문을 찾을 수 없습니다. 삭제되었거나 주소가 잘못되었습니다." : `질문을 불러오지 못했습니다. ${error.message}`}</p>
        <Link className="btn btn-secondary" href="/qna">
          Q&amp;A 목록으로
        </Link>
      </div>
    );
  }
  if (!data) return <p className="empty" aria-busy="true">불러오는 중…</p>;

  const { question, answers } = data;
  const lesson = lessons.find((l) => l.slug === question.lessonSlug);
  const isOwner = !!user && user.id === question.userId;
  const canModify = !!user && (isOwner || user.role === "admin");

  const accept = async (answerId: number | null) => {
    try {
      const res = await api<{ question: ApiQuestion }>(`/questions/${id}/accept`, { method: "POST", json: { answerId } });
      setData((d) => d && { ...d, question: { ...d.question, acceptedAnswerId: res.question.acceptedAnswerId } });
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };
  const postAnswer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answer.trim()) return setFormError("답변 내용을 입력하세요.");
    setBusy(true);
    setFormError("");
    try {
      const res = await api<{ answer: ApiAnswer }>(`/questions/${id}/answers`, { method: "POST", json: { body: answer } });
      setData((d) => d && { question: { ...d.question, answerCount: d.question.answerCount + 1 }, answers: [...d.answers, res.answer] });
      setAnswer("");
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const saveQuestion = async () => {
    try {
      const res = await api<{ question: ApiQuestion }>(`/questions/${id}`, { method: "PATCH", json: { title: edit.title, body: edit.body } });
      setData((d) => d && { ...d, question: { ...d.question, ...res.question } });
      setEditing(false);
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };
  const deleteQuestion = async () => {
    if (!window.confirm("이 질문을 삭제할까요? 답변도 함께 보이지 않게 됩니다.")) return;
    try {
      await api(`/questions/${id}`, { method: "DELETE" });
      router.push("/qna");
    } catch (err) {
      setFormError(errorMessage(err));
    }
  };

  return (
    <>
      <article className="panel post" aria-labelledby="question-title">
        <div className="post-head">
          {lesson ? (
            <Link className="chip chip-accent" href={`/learn/${lesson.slug}`}>
              Step {lesson.step}. {lesson.title}
            </Link>
          ) : null}
          {question.acceptedAnswerId ? <span className="chip chip-ok">해결됨</span> : null}
          <span>조회 {question.viewCount}</span>
        </div>
        {editing ? (
          <div style={{ display: "grid", gap: 12 }}>
            <div className="field">
              <label htmlFor="edit-title">제목</label>
              <input id="edit-title" className="input" value={edit.title} maxLength={200} onChange={(e) => setEdit((s) => ({ ...s, title: e.target.value }))} />
            </div>
            <MarkdownEditor label="내용" name="edit-body" value={edit.body} onChange={(v) => setEdit((s) => ({ ...s, body: v }))} maxLength={20000} />
            <div className="post-actions">
              <button className="btn btn-primary" type="button" onClick={saveQuestion} disabled={edit.title.trim().length < 2 || !edit.body.trim()}>
                저장
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setEditing(false)}>
                취소
              </button>
            </div>
          </div>
        ) : (
          <>
            <h1 id="question-title" style={{ fontSize: "clamp(1.35rem, 1.1rem + 1vw, 1.8rem)", margin: "0 0 12px", lineHeight: 1.35 }}>
              {question.title}
            </h1>
            <div className="post-head">
              <Avatar name={question.author.name} picture={question.author.picture} />
              <strong style={{ color: "var(--ink)" }}>{question.author.name}</strong>
              <span>{formatDate(question.createdAt)}</span>
              {question.updatedAt !== question.createdAt ? <span>(수정됨)</span> : null}
            </div>
            <UserMarkdown source={question.body} />
          </>
        )}
        {canModify && !editing ? (
          <div className="post-actions">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => {
                setEdit({ title: question.title, body: question.body });
                setEditing(true);
              }}
            >
              수정
            </button>
            <button className="btn btn-danger" type="button" onClick={deleteQuestion}>
              삭제
            </button>
          </div>
        ) : null}
      </article>

      <section aria-labelledby="answers-title" style={{ marginTop: 28 }}>
        <h2 id="answers-title" className="section-title" style={{ fontSize: "1.2rem", marginBottom: 12 }}>
          답변 {answers.length}
        </h2>
        {answers.length === 0 ? (
          <p className="empty">아직 답변이 없습니다. 알고 있는 내용을 나눠 주세요.</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {answers.map((a) => (
              <AnswerItem
                key={a.id}
                answer={a}
                accepted={question.acceptedAnswerId === a.id}
                canAccept={isOwner}
                onAccept={accept}
                onChanged={(na) => setData((d) => d && { ...d, answers: d.answers.map((x) => (x.id === na.id ? na : x)) })}
                onDeleted={(aid) =>
                  setData(
                    (d) =>
                      d && {
                        question: { ...d.question, answerCount: d.question.answerCount - 1, acceptedAnswerId: d.question.acceptedAnswerId === aid ? null : d.question.acceptedAnswerId },
                        answers: d.answers.filter((x) => x.id !== aid),
                      },
                  )
                }
              />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="answer-form-title" style={{ marginTop: 28 }}>
        <h2 id="answer-form-title" className="section-title" style={{ fontSize: "1.2rem", marginBottom: 12 }}>
          답변 작성
        </h2>
        <LoginGate reason="답변을 작성하려면 로그인해야 합니다.">
          <form onSubmit={postAnswer} className="form-grid" noValidate>
            <MarkdownEditor label="답변" name="answer" value={answer} onChange={setAnswer} maxLength={10000} rows={6} required />
            {formError ? (
              <p className="alert alert-error" role="alert">
                {formError}
              </p>
            ) : null}
            <div>
              <button className="btn btn-primary" type="submit" disabled={busy} data-testid="submit-answer">
                {busy ? "등록 중…" : "답변 등록"}
              </button>
            </div>
          </form>
        </LoginGate>
      </section>
    </>
  );
}
