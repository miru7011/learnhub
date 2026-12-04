import Link from "next/link";
import type { Lesson } from "@/lib/native";
import { Blocks, QuizBox, Troubles } from "./bits";
import { NifiLesson } from "./NifiLesson";

export function LessonViewer({ course, lessons, lesson }: { course: string; lessons: Lesson[]; lesson: Lesson }) {
  if (course === "nifistep") return <NifiLesson course={course} lessons={lessons} lesson={lesson} />;
  const index = lessons.findIndex((item) => item.slug === lesson.slug);
  const prev = index > 0 ? lessons[index - 1] : null;
  const next = index >= 0 && index < lessons.length - 1 ? lessons[index + 1] : null;
  return (
    <article className="lesson">
      <figure className="canvas">
        <img src={`/diagrams/${course}/${lesson.diagram}`} alt={lesson.diagramAlt} />
        <figcaption>{lesson.diagramCaption}</figcaption>
      </figure>
      <p className="meta">
        {lesson.step}단계 · {lesson.duration}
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
      <div className="prose">
        {lesson.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <Blocks blocks={section.blocks} />
          </section>
        ))}
        <Troubles items={lesson.troubles} />
        <QuizBox items={lesson.quiz} />
      </div>
      <nav className="pager" aria-label="단계 이동">
        {prev ? <Link href={`/${course}/learn/${prev.slug}`}>이전 · {prev.title}</Link> : <Link href={`/${course}`}>강의 메인</Link>}
        {next ? <Link href={`/${course}/learn/${next.slug}`}>다음 · {next.title}</Link> : <Link href={`/${course}`}>강의 처음으로</Link>}
      </nav>
    </article>
  );
}
