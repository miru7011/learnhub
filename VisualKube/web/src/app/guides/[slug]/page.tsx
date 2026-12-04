import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuide, getGuides } from "@/lib/content/loader";
import { extractToc } from "@/lib/markdown/toc";
import { LessonMarkdown } from "@/components/markdown/LessonMarkdown";
import { Toc } from "@/components/learn/Toc";

export const dynamicParams = false;

export function generateStaticParams() {
  const guides = getGuides();
  // Next requires at least one param for a static dynamic route; a placeholder 404s via dynamicParams=false semantics.
  return guides.length ? guides.map((g) => ({ slug: g.slug })) : [{ slug: "none" }];
}

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const g = getGuide(slug);
  return g ? { title: g.title, description: g.description } : { title: "가이드를 찾을 수 없습니다" };
}

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const { slug } = await params;
  const guide = getGuide(slug);
  if (!guide) notFound();
  const guides = getGuides();
  const toc = extractToc(guide.body);
  return (
    <div className="container-wide">
      <div className="learn-main" style={{ paddingInline: 0 }}>
        <article className="lesson-article">
          <nav aria-label="경로" style={{ fontSize: "0.88rem", marginBottom: 8 }}>
            <Link href="/guides">가이드</Link>
          </nav>
          <header className="lesson-head">
            <h1>{guide.title}</h1>
            <p className="subtitle">{guide.description}</p>
          </header>
          <LessonMarkdown source={guide.body} />
          <nav aria-label="다른 가이드" style={{ marginTop: 48 }}>
            <h2 className="section-title" style={{ fontSize: "1.15rem", marginBottom: 12 }}>
              다른 가이드
            </h2>
            <div className="guide-grid">
              {guides
                .filter((g) => g.slug !== guide.slug)
                .map((g) => (
                  <Link key={g.slug} className="shortcut" href={`/guides/${g.slug}`}>
                    <strong>{g.title}</strong>
                    <span>{g.description}</span>
                  </Link>
                ))}
            </div>
          </nav>
        </article>
        <Toc items={toc} />
      </div>
    </div>
  );
}
