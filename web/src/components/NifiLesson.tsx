import Link from "next/link";
import type { Lesson } from "@/lib/native";
import { extractToc } from "@/lib/markdown/toc";
import { renderLessonMarkdown } from "./markdown/LessonMarkdown";
import { QuizBox } from "./bits";
import { CompleteStep } from "./NifiFrame";
import { TocNav } from "./TocNav";

type Neighbor = Pick<Lesson, "slug" | "step" | "title"> | null;

/** Markdown lesson page: meta, hero diagram, seeFirst, objectives, body, quiz, complete, pager + TOC. */
export async function NifiLesson({
  course,
  courseTitle,
  lesson,
  prev,
  next,
  lastStep,
  diagramReady = true,
}: {
  course: string;
  courseTitle: string;
  lesson: Lesson;
  prev: Neighbor;
  next: Neighbor;
  lastStep: number;
  /** false when content/diagrams lacks the frontmatter diagram (still being drawn) → placeholder instead of a broken image */
  diagramReady?: boolean;
}) {
  const body = await renderLessonMarkdown(lesson.body, course);
  const toc = extractToc(lesson.body, 2);
  return (
    <>
      <article className="lesson-article" aria-labelledby="lesson-title">
        <header className="lesson-head">
          <div className="lesson-head__meta">
            <span className="chip chip-accent">
              Step {lesson.step} / {lastStep}
            </span>
            <span className="chip">{lesson.level}</span>
            <span>{lesson.duration}</span>
          </div>
          <h1 id="lesson-title">{lesson.title}</h1>
          <p className="subtitle">{lesson.subtitle}</p>
        </header>

        <figure className="hero__figure lesson-hero">
          {diagramReady ? (
            <a href={`/diagrams/${course}/${lesson.diagram}`} target="_blank" rel="noopener" aria-label={`그림 크게 보기: ${lesson.diagramAlt} (새 창)`}>
              <img src={`/diagrams/${course}/${lesson.diagram}`} alt={lesson.diagramAlt} />
            </a>
          ) : (
            <div className="figure-placeholder" role="img" aria-label={lesson.diagramAlt}>
              <span>그림을 준비하고 있습니다. 아래 &lsquo;그림에서 먼저 볼 곳&rsquo;과 본문으로 먼저 구조를 확인하세요.</span>
              <small>{lesson.diagramAlt}</small>
            </div>
          )}
          <figcaption>{lesson.diagramCaption}</figcaption>
        </figure>

        <section className="see-first" aria-labelledby="see-first-title">
          <h2 id="see-first-title">그림에서 먼저 볼 곳</h2>
          <ol>
            {lesson.seeFirst.map((item) => (
              <li key={item.label}>
                <strong>{item.label}</strong>
                <span>{item.text}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="objectives" aria-labelledby="objectives-title">
          <h2 id="objectives-title">학습 목표</h2>
          <ol>
            {lesson.objectives.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>

        {body}

        <QuizBox items={lesson.quiz} />

        <div className="lesson-footer">
          <CompleteStep course={course} slug={lesson.slug} next={next ? { slug: next.slug, title: next.title } : null} />
          <nav className="pager" aria-label="이전/다음 단계">
            {prev ? (
              <Link href={`/${course}/learn/${prev.slug}`} rel="prev">
                <small>← 이전 단계 · Step {prev.step}</small>
                <span>{prev.title}</span>
              </Link>
            ) : (
              <Link href={`/${course}`}>
                <small>← 강의 메인</small>
                <span>{courseTitle} 홈</span>
              </Link>
            )}
            {next ? (
              <Link href={`/${course}/learn/${next.slug}`} rel="next" className="pager-next">
                <small>다음 단계 · Step {next.step} →</small>
                <span>{next.title}</span>
              </Link>
            ) : (
              <Link href={`/${course}/guides`} className="pager-next">
                <small>마지막 단계입니다 →</small>
                <span>가이드에서 복습하기</span>
              </Link>
            )}
          </nav>
        </div>
      </article>
      <TocNav items={toc} extra={[{ id: "quiz-title", text: "확인 문제" }]} />
    </>
  );
}
