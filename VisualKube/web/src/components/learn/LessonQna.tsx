"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, errorMessage, formatDate, type ApiQuestion, type Paged } from "@/lib/api";

/** Latest questions attached to this lesson. */
export function LessonQna({ slug }: { slug: string }) {
  const [data, setData] = useState<Paged<ApiQuestion> | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const ctrl = new AbortController();
    api<Paged<ApiQuestion>>(`/questions?lesson=${encodeURIComponent(slug)}&pageSize=5`, { signal: ctrl.signal })
      .then(setData)
      .catch((err) => !ctrl.signal.aborted && setError(errorMessage(err)));
    return () => ctrl.abort();
  }, [slug]);

  return (
    <section aria-labelledby="lesson-qna-title" style={{ marginTop: 8 }}>
      <div className="section-head" style={{ marginBottom: 12 }}>
        <h2 id="lesson-qna-title" className="section-title" style={{ fontSize: "1.25rem" }}>
          이 강의의 질문
        </h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {data && data.total > 5 ? (
            <Link className="btn btn-ghost" href={`/qna?lesson=${slug}`}>
              전체 {data.total}개 보기
            </Link>
          ) : null}
          <Link className="btn btn-secondary" href={`/qna/new?lesson=${slug}`} data-testid="ask-question">
            질문하기
          </Link>
        </div>
      </div>
      {error ? (
        <p className="alert alert-error" role="alert">
          질문 목록을 불러오지 못했습니다. {error}
        </p>
      ) : !data ? (
        <p className="empty" aria-busy="true">
          질문을 불러오는 중…
        </p>
      ) : data.items.length === 0 ? (
        <p className="empty">아직 이 강의에 대한 질문이 없습니다. 궁금한 점을 처음으로 남겨 보세요.</p>
      ) : (
        <ul className="list">
          {data.items.map((q) => (
            <li key={q.id}>
              <Link className="list-item" href={`/qna/${q.id}`}>
                <span className="list-item__title">{q.title}</span>
                <span className="list-item__meta">
                  {q.acceptedAnswerId ? <span className="chip chip-ok">채택됨</span> : null}
                  <span>답변 {q.answerCount}</span>
                  <span>{q.author.name}</span>
                  <span>{formatDate(q.createdAt)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
