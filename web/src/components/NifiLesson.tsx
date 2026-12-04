import Link from "next/link";
import type { Lesson } from "@/lib/native";
import { Blocks, QuizBox, Troubles } from "./bits";
import { CompleteStep } from "./NifiFrame";

export function NifiLesson({ course, lessons, lesson }: { course: string; lessons: Lesson[]; lesson: Lesson }) {
  const index = lessons.findIndex((item) => item.slug === lesson.slug);
  const prev = index > 0 ? lessons[index - 1] : null;
  const next = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null;
  const last = lessons[lessons.length - 1]?.step ?? lesson.step;
  const toc = [
    ...lesson.sections.map((section, i) => ({ id: `sec-${i}`, label: section.heading })),
    { id: "troubles", label: "자주 막히는 곳" },
    { id: "quiz-title", label: "확인 문제" },
  ];
  return (
    <>
      <article className="lesson-article" aria-labelledby="lesson-title">
        <header className="lesson-head">
          <div className="lesson-head__meta">
            <span className="chip chip-accent">
              Step {lesson.step} / {last}
            </span>
            <span>{lesson.duration}</span>
          </div>
          <h1 id="lesson-title">{lesson.title}</h1>
          <p className="subtitle">{lesson.subtitle}</p>
        </header>

        <figure className="hero__figure">
          <img src={`/diagrams/${course}/${lesson.diagram}`} alt={lesson.diagramAlt} />
          <figcaption>{lesson.diagramCaption}</figcaption>
        </figure>

        <dl className="see">
          {lesson.seeFirst.map((item) => (
            <div key={item.label}>
              <dt>{item.label}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>

        <section className="objectives" aria-labelledby="objectives-title">
          <h2 id="objectives-title">학습 목표</h2>
          <ol>
            {lesson.objectives.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>

        <div className="prose">
          {lesson.sections.map((section, i) => (
            <section key={section.heading} id={`sec-${i}`}>
              <h2>{section.heading}</h2>
              <Blocks blocks={section.blocks} />
            </section>
          ))}
          <Troubles items={lesson.troubles} />
          <QuizBox items={lesson.quiz} />
        </div>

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
                <span>NiFiStep 홈</span>
              </Link>
            )}
            {next ? (
              <Link href={`/${course}/learn/${next.slug}`} rel="next" className="pager-next">
                <small>다음 단계 · Step {next.step} →</small>
                <span>{next.title}</span>
              </Link>
            ) : null}
          </nav>
        </div>
      </article>
      <nav className="toc" aria-label="이 페이지의 목차">
        <p>이 페이지에서</p>
        <ol>
          {toc.map((item) => (
            <li key={item.id}>
              <a href={`#${item.id}`}>{item.label}</a>
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
