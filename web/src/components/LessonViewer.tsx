import Link from "next/link";
import type { Lesson } from "@/lib/native";
import { renderLessonMarkdown } from "./markdown/LessonMarkdown";
import { QuizBox } from "./bits";

type Neighbor = Pick<Lesson, "slug" | "step" | "title"> | null;

/** Plain lesson view for native courses that use the generic CourseFrame (no progress context, no TOC). */
export async function LessonViewer({ course, lesson, prev, next }: { course: string; lesson: Lesson; prev: Neighbor; next: Neighbor }) {
  const body = await renderLessonMarkdown(lesson.body, course);
  return (
    <article className="lesson">
      <figure className="canvas">
        <img src={`/diagrams/${course}/${lesson.diagram}`} alt={lesson.diagramAlt} />
        <figcaption>{lesson.diagramCaption}</figcaption>
      </figure>
      <p className="meta">
        Step {lesson.step} · {lesson.level} · {lesson.duration}
      </p>
      <h1>{lesson.title}</h1>
      <p className="sub">{lesson.subtitle}</p>
      <dl className="see">
        {lesson.seeFirst.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.text}</dd>
          </div>
        ))}
      </dl>
      <section>
        <h2>이 단계에서 할 일</h2>
        <ul className="objectives">
          {lesson.objectives.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
      {body}
      <QuizBox items={lesson.quiz} />
      <nav className="pager" aria-label="단계 이동">
        {prev ? <Link href={`/${course}/learn/${prev.slug}`}>이전 · {prev.title}</Link> : <Link href={`/${course}`}>강의 메인</Link>}
        {next ? <Link href={`/${course}/learn/${next.slug}`}>다음 · {next.title}</Link> : <Link href={`/${course}`}>강의 처음으로</Link>}
      </nav>
    </article>
  );
}
