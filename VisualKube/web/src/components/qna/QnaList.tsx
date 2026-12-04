"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { LessonSummary } from "@/lib/content/schema";
import { formatDate, type ApiQuestion, type Paged } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Pagination } from "@/components/common";

export function QnaList({ lessons, lesson, q, page }: { lessons: LessonSummary[]; lesson: string; q: string; page: number }) {
  const router = useRouter();
  const titleOf = (slug: string | null) => lessons.find((l) => l.slug === slug)?.title;
  const params = new URLSearchParams({ page: String(page), pageSize: "15" });
  if (lesson) params.set("lesson", lesson);
  if (q) params.set("q", q);
  const { data, error: err } = useApi<Paged<ApiQuestion>>(`/questions?${params}`);
  const error = err?.message ?? "";

  const href = (next: { lesson?: string; q?: string; page?: number }) => {
    const p = new URLSearchParams();
    const l = next.lesson ?? lesson;
    const s = next.q ?? q;
    if (l) p.set("lesson", l);
    if (s) p.set("q", s);
    if ((next.page ?? 1) > 1) p.set("page", String(next.page));
    const str = p.toString();
    return `/qna${str ? `?${str}` : ""}`;
  };

  return (
    <>
      <form
        className="toolbar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const query = String(new FormData(e.currentTarget).get("q") ?? "");
          router.push(href({ q: query.trim().slice(0, 100), page: 1 }));
        }}
      >
        <label className="sr-only" htmlFor="qna-lesson">
          강의별 보기
        </label>
        <select id="qna-lesson" className="select" value={lesson} onChange={(e) => router.push(href({ lesson: e.target.value, page: 1 }))} style={{ flex: "1 1 220px" }}>
          <option value="">전체 강의</option>
          {lessons.map((l) => (
            <option key={l.slug} value={l.slug}>
              Step {l.step}. {l.title}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="qna-q">
          질문 검색
        </label>
        <input key={q} id="qna-q" name="q" className="input" type="search" placeholder="제목·내용 검색" defaultValue={q} maxLength={100} />
        <button className="btn btn-secondary" type="submit">
          검색
        </button>
      </form>

      {error ? (
        <p className="alert alert-error" role="alert">
          질문 목록을 불러오지 못했습니다. {error}
        </p>
      ) : !data ? (
        <p className="empty" aria-busy="true">
          불러오는 중…
        </p>
      ) : data.items.length === 0 ? (
        <div className="empty">
          <p style={{ margin: "0 0 12px" }}>{q || lesson ? "조건에 맞는 질문이 없습니다." : "아직 질문이 없습니다. 첫 질문을 남겨 보세요."}</p>
          <Link className="btn btn-primary" href={`/qna/new${lesson ? `?lesson=${lesson}` : ""}`}>
            질문하기
          </Link>
        </div>
      ) : (
        <>
          <p style={{ fontSize: "0.88rem", color: "var(--ink-3)", margin: "0 0 8px" }}>{data.total.toLocaleString()}개의 질문</p>
          <ul className="list" data-testid="qna-list">
            {data.items.map((item) => (
              <li key={item.id}>
                <Link className="list-item" href={`/qna/${item.id}`}>
                  <span className="list-item__title">{item.title}</span>
                  <span className="list-item__meta">
                    {item.acceptedAnswerId ? <span className="chip chip-ok">채택됨</span> : null}
                    {item.lessonSlug ? <span className="chip">{titleOf(item.lessonSlug) ?? item.lessonSlug}</span> : null}
                    <span>답변 {item.answerCount}</span>
                    <span>조회 {item.viewCount}</span>
                    <span>{item.author.name}</span>
                    <span>{formatDate(item.createdAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} hrefFor={(p) => href({ page: p })} />
        </>
      )}
    </>
  );
}
