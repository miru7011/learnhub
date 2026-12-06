import Link from "next/link";
import { notFound } from "next/navigation";
import { NifiHome } from "@/components/NifiHome";
import { findCourse } from "@/lib/catalog";
import { guideSummaries, nativeCourse, summaries } from "@/lib/native";

export default async function CourseHome({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params;
  const manifest = findCourse(course);
  if (!manifest || manifest.kind !== "native") notFound();
  const data = nativeCourse(course);
  const lessons = data?.lessons ?? null;
  if (course === "nifistep" && data)
    return <NifiHome course={course} lessons={summaries(data.lessons)} tracks={data.tracks} guides={guideSummaries(data.guides)} />;
  const first = lessons?.[0];
  return (
    <main className="course-home">
      {first ? (
        <figure className="canvas">
          <img src={`/diagrams/${course}/${first.diagram}`} alt={first.diagramAlt} />
          <figcaption>{first.diagramCaption}</figcaption>
        </figure>
      ) : null}
      <h1>{manifest.title}</h1>
      <p className="sub">{manifest.tagline}</p>
      <p>{manifest.summary}</p>
      {first ? (
        <p>
          <Link className="btn btn-primary" href={`/${course}/learn/${first.slug}`}>
            Step {first.step} 그림부터 시작
          </Link>
        </p>
      ) : (
        <p>이 폴더의 course.json은 등록됐지만, 아직 강의 모듈이 연결되어 있지 않습니다.</p>
      )}
      {lessons ? (
        <ol>
          {lessons.map((lesson) => (
            <li key={lesson.slug}>
              <Link href={`/${course}/learn/${lesson.slug}`}>
                {lesson.step}. {lesson.title}
              </Link>
              <span className="meta"> — {lesson.subtitle}</span>
            </li>
          ))}
        </ol>
      ) : null}
    </main>
  );
}
