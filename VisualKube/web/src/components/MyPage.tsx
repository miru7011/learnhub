"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { LessonSummary } from "@/lib/content/schema";
import { api, categoryLabel, errorMessage, formatDate, type ApiAnswer, type ApiDocument, type ApiQuestion } from "@/lib/api";
import { progressStats } from "@/lib/progress";
import { useAuth } from "./providers/AuthProvider";
import { useProgress } from "./providers/ProgressProvider";
import { GoogleSignIn } from "./GoogleSignIn";
import { Hepta, ProgressBar } from "./ui";

type Activity = { questions: ApiQuestion[]; answers: (ApiAnswer & { questionTitle: string })[]; documents: ApiDocument[] };

export function MyPage({ lessons }: { lessons: LessonSummary[] }) {
  const { user, loading } = useAuth();
  const { map, quiz, syncing } = useProgress();
  const [result, setResult] = useState<{ userId: number; data?: Activity; error?: string } | null>(null);
  const stats = progressStats(map, lessons.map((l) => l.slug));

  const userId = user?.id ?? null;
  useEffect(() => {
    if (userId === null) return;
    let alive = true;
    api<Activity>("/me/activity")
      .then((data) => alive && setResult({ userId, data }))
      .catch((err) => alive && setResult({ userId, error: errorMessage(err) }));
    return () => {
      alive = false;
    };
  }, [userId]);
  const current = result && result.userId === userId ? result : null;
  const activity = current?.data ?? null;
  const error = current?.error ?? "";

  return (
    <div style={{ display: "grid", gap: 32 }}>
      <section aria-labelledby="me-progress" className="panel" style={{ padding: 20, display: "grid", gap: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
          <h2 id="me-progress" className="section-title" style={{ fontSize: "1.2rem" }}>
            학습 진행률
          </h2>
          <span style={{ color: "var(--ink-3)", fontSize: "0.9rem" }}>
            {syncing ? "계정과 동기화 중" : user ? "계정에 저장됨" : "이 브라우저에만 저장됨"}
          </span>
        </div>
        <div className="stat-grid">
          <div className="panel stat">
            <strong>{stats.percent}%</strong>
            <span>전체 진행률</span>
          </div>
          <div className="panel stat">
            <strong>
              {stats.done}/{stats.total}
            </strong>
            <span>완료한 단계</span>
          </div>
          <div className="panel stat">
            <strong>{quiz.length}</strong>
            <span>퀴즈를 푼 강의</span>
          </div>
        </div>
        <ProgressBar percent={stats.percent} label="전체 학습 진행률" />
        <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 4, gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 260px), 1fr))" }}>
          {lessons.map((l) => {
            const best = quiz.find((q) => q.lessonSlug === l.slug);
            const done = l.slug in map;
            return (
              <li key={l.slug}>
                <Link href={`/learn/${l.slug}`} className="step-link">
                  <Hepta step={l.step} state={done ? "done" : "todo"} />
                  <span style={{ minWidth: 0, flex: 1 }}>{l.title}</span>
                  {best ? (
                    <span className="chip" title="퀴즈 최고 점수">
                      {best.bestScore}/{best.total}
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {loading ? null : !user ? (
        <section className="panel login-gate">
          <strong>로그인하면 기기와 관계없이 진행률이 유지되고, 내 질문과 자료도 여기서 볼 수 있습니다.</strong>
          <GoogleSignIn />
        </section>
      ) : error ? (
        <p className="alert alert-error" role="alert">
          활동 내역을 불러오지 못했습니다. {error}
        </p>
      ) : !activity ? (
        <p className="empty" aria-busy="true">
          활동 내역을 불러오는 중…
        </p>
      ) : (
        <>
          <ActivityList
            title="내 질문"
            empty="아직 작성한 질문이 없습니다."
            items={activity.questions.map((q) => ({ key: q.id, href: `/qna/${q.id}`, title: q.title, meta: `답변 ${q.answerCount} · ${formatDate(q.createdAt)}${q.acceptedAnswerId ? " · 해결됨" : ""}` }))}
          />
          <ActivityList
            title="내 답변"
            empty="아직 작성한 답변이 없습니다."
            items={activity.answers.map((a) => ({ key: a.id, href: `/qna/${a.questionId}`, title: a.questionTitle, meta: `${a.body.slice(0, 60)}${a.body.length > 60 ? "…" : ""} · ${formatDate(a.createdAt)}` }))}
          />
          <ActivityList
            title="내 자료"
            empty="아직 등록한 자료가 없습니다."
            items={activity.documents.map((d) => ({ key: d.id, href: `/documents/${d.id}`, title: d.title, meta: `${categoryLabel(d.category)} · ${formatDate(d.createdAt)}` }))}
          />
        </>
      )}
    </div>
  );
}

function ActivityList({ title, empty, items }: { title: string; empty: string; items: { key: number; href: string; title: string; meta: string }[] }) {
  return (
    <section aria-label={title}>
      <h2 className="section-title" style={{ fontSize: "1.15rem", marginBottom: 10 }}>
        {title} <span style={{ color: "var(--ink-3)", fontWeight: 600 }}>{items.length}</span>
      </h2>
      {items.length === 0 ? (
        <p className="empty" style={{ padding: 20 }}>
          {empty}
        </p>
      ) : (
        <ul className="list">
          {items.map((i) => (
            <li key={i.key}>
              <Link className="list-item" href={i.href}>
                <span className="list-item__title">{i.title}</span>
                <span className="list-item__meta">{i.meta}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
