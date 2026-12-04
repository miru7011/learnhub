import type { Metadata } from "next";
import Link from "next/link";
import { getLessons } from "@/lib/content/loader";
import { toSummary } from "@/lib/content/schema";
import { QnaList } from "@/components/qna/QnaList";

export const metadata: Metadata = { title: "Q&A" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function QnaPage({ searchParams }: PageProps<"/qna">) {
  const sp = await searchParams;
  const lessons = getLessons().map(toSummary);
  const lesson = lessons.some((l) => l.slug === one(sp.lesson)) ? one(sp.lesson) : "";
  const page = Math.min(Math.max(1, Number.parseInt(one(sp.page), 10) || 1), 10_000);
  return (
    <div className="container-page">
      <div className="page-head section-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>Q&amp;A</h1>
          <p>강의를 따라가다 막힌 부분을 묻고 답합니다. 질문자가 도움이 된 답변을 채택할 수 있습니다.</p>
        </div>
        <Link className="btn btn-primary" href={`/qna/new${lesson ? `?lesson=${lesson}` : ""}`} data-testid="new-question">
          질문하기
        </Link>
      </div>
      <QnaList lessons={lessons} lesson={lesson} q={one(sp.q).slice(0, 100)} page={page} />
    </div>
  );
}
