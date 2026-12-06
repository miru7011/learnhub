import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findCourse } from "@/lib/catalog";
import { nativeCourse } from "@/lib/native";

export const metadata: Metadata = { title: "가이드" };

export default async function GuidesPage({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params;
  const manifest = findCourse(course);
  const data = nativeCourse(course);
  if (!manifest || !data) notFound();
  return (
    <div className="container-page guides-page">
      <header className="page-head">
        <h1>가이드</h1>
        <p>강의를 따라가다 막히면 찾아보는 자료입니다. 용어, 자주 묻는 질문, 함수와 Processor 정리표, 운영 점검표를 모았습니다.</p>
      </header>
      {data.guides.length ? (
        <ol className="guide-grid">
          {data.guides.map((g) => (
            <li key={g.slug}>
              <Link className="guide-card" href={`/${course}/guides/${g.slug}`}>
                <strong>{g.title}</strong>
                <span>{g.description}</span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="panel">가이드를 준비하고 있습니다. 그동안 <Link href={`/${course}#roadmap`}>학습 로드맵</Link>에서 강의를 시작하세요.</p>
      )}
    </div>
  );
}
