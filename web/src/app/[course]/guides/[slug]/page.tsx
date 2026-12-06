import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { renderLessonMarkdown } from "@/components/markdown/LessonMarkdown";
import { TocNav } from "@/components/TocNav";
import { extractToc } from "@/lib/markdown/toc";
import { findGuide } from "@/lib/native";

export async function generateMetadata({ params }: { params: Promise<{ course: string; slug: string }> }): Promise<Metadata> {
  const { course, slug } = await params;
  const found = findGuide(course, slug);
  return found ? { title: found.guide.title, description: found.guide.description } : { title: "가이드" };
}

export default async function GuidePage({ params }: { params: Promise<{ course: string; slug: string }> }) {
  const { course, slug } = await params;
  const found = findGuide(course, slug);
  if (!found) notFound();
  const { data, guide } = found;
  const h2 = extractToc(guide.body, 2);
  // short guides list their sub-sections too; long ones keep the TOC to h2
  const toc = h2.length < 4 ? extractToc(guide.body, 3) : h2;
  const body = await renderLessonMarkdown(guide.body, course);
  const index = data.guides.findIndex((g) => g.slug === guide.slug);
  const prev = data.guides[index - 1] ?? null;
  const next = data.guides[index + 1] ?? null;
  return (
    <div className="container-wide">
      <div className="learn-main guide-main">
        <article className="lesson-article" aria-labelledby="guide-title">
          <nav className="breadcrumb" aria-label="현재 위치">
            <Link href={`/${course}/guides`}>가이드</Link>
            <span aria-hidden="true"> / </span>
            <span aria-current="page">{guide.title}</span>
          </nav>
          <header className="lesson-head">
            <h1 id="guide-title">{guide.title}</h1>
            <p className="subtitle">{guide.description}</p>
          </header>
          {body}
          <nav className="pager" aria-label="이전/다음 가이드" style={{ marginTop: 48 }}>
            {prev ? (
              <Link href={`/${course}/guides/${prev.slug}`} rel="prev">
                <small>← 이전 가이드</small>
                <span>{prev.title}</span>
              </Link>
            ) : (
              <Link href={`/${course}/guides`}>
                <small>← 가이드 목록</small>
                <span>전체 가이드</span>
              </Link>
            )}
            {next ? (
              <Link href={`/${course}/guides/${next.slug}`} rel="next" className="pager-next">
                <small>다음 가이드 →</small>
                <span>{next.title}</span>
              </Link>
            ) : null}
          </nav>
        </article>
        <TocNav items={toc} />
      </div>
    </div>
  );
}
