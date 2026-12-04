import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { diagramExists, getLesson, getLessons } from "@/lib/content/loader";
import { toSummary } from "@/lib/content/schema";
import { groupByTrack } from "@/lib/content/tracks";
import { extractToc } from "@/lib/markdown/toc";
import { LessonMarkdown } from "@/components/markdown/LessonMarkdown";
import { ZoomableFigure } from "@/components/ZoomableFigure";
import { LearnNav } from "@/components/learn/LearnNav";
import { Toc } from "@/components/learn/Toc";
import { Quiz } from "@/components/learn/Quiz";
import { CompleteButton } from "@/components/learn/CompleteButton";
import { LessonQna } from "@/components/learn/LessonQna";
import { ClockIcon, LevelChip } from "@/components/ui";
import { diagramSrc } from "@/lib/public-path";

export const dynamicParams = false;

export function generateStaticParams() {
  return getLessons().map((l) => ({ slug: l.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const found = getLesson(slug);
  if (!found) return { title: "강의를 찾을 수 없습니다" };
  return { title: `Step ${found.lesson.step}. ${found.lesson.title}`, description: found.lesson.subtitle };
}

export default async function LessonPage({ params }: PageProps<"/learn/[slug]">) {
  const { slug } = await params;
  const found = getLesson(slug);
  if (!found) notFound();
  const { lesson, prev, next } = found;
  const lessons = getLessons();
  const groups = groupByTrack(lessons.map(toSummary));
  const toc = extractToc(lesson.body);

  return (
    <div className="learn-shell">
      <LearnNav groups={groups} current={lesson.slug} currentTitle={lesson.title} />
      <div className="learn-main">
        <article className="lesson-article" aria-labelledby="lesson-title">
          <header className="lesson-head">
            <div className="lesson-head__meta">
              <span className="chip chip-accent">
                Step {lesson.step} / {lessons[lessons.length - 1]?.step ?? lesson.step}
              </span>
              <LevelChip level={lesson.level} />
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                <ClockIcon /> {lesson.duration}
              </span>
            </div>
            <h1 id="lesson-title">{lesson.title}</h1>
            <p className="subtitle">{lesson.subtitle}</p>
          </header>

          <ZoomableFigure
            src={diagramSrc(`/diagrams/${lesson.diagram}`)}
            alt={lesson.diagramAlt}
            caption={lesson.diagramCaption}
            variant="hero"
            priority
            missing={!diagramExists(lesson.diagram)}
          />

          <section className="objectives" aria-labelledby="objectives-title">
            <h2 id="objectives-title">학습 목표</h2>
            <ol>
              {lesson.objectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ol>
          </section>

          <LessonMarkdown source={lesson.body} />

          <div className="lesson-footer">
            <Quiz slug={lesson.slug} quiz={lesson.quiz} />
            <CompleteButton slug={lesson.slug} next={next ? { slug: next.slug, title: next.title } : null} />
            <nav className="pager" aria-label="이전/다음 단계">
              {prev ? (
                <Link href={`/learn/${prev.slug}`} rel="prev" data-testid="prev-lesson">
                  <small>← 이전 단계 · Step {prev.step}</small>
                  <span>{prev.title}</span>
                </Link>
              ) : null}
              {next ? (
                <Link href={`/learn/${next.slug}`} rel="next" className="pager-next" data-testid="next-lesson">
                  <small>다음 단계 · Step {next.step} →</small>
                  <span>{next.title}</span>
                </Link>
              ) : null}
            </nav>
            <LessonQna slug={lesson.slug} />
          </div>
        </article>
        <Toc items={toc} />
      </div>
    </div>
  );
}
