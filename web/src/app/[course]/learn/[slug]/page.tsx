import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonViewer } from "@/components/LessonViewer";
import { NifiLesson } from "@/components/NifiLesson";
import { findCourse } from "@/lib/catalog";
import { diagramExists } from "@/lib/content/loader";
import { findLesson } from "@/lib/native";

export async function generateMetadata({ params }: { params: Promise<{ course: string; slug: string }> }): Promise<Metadata> {
  const { course, slug } = await params;
  const found = findLesson(course, slug);
  return found ? { title: `Step ${found.lesson.step}. ${found.lesson.title}`, description: found.lesson.subtitle } : { title: "강의" };
}

export default async function LessonPage({ params }: { params: Promise<{ course: string; slug: string }> }) {
  const { course, slug } = await params;
  const found = findLesson(course, slug);
  if (!found) notFound();
  const { data, lesson, prev, next } = found;
  if (course === "nifistep") {
    return (
      <NifiLesson
        course={course}
        courseTitle={findCourse(course)?.title ?? course}
        lesson={lesson}
        prev={prev}
        next={next}
        lastStep={data.lessons[data.lessons.length - 1]?.step ?? lesson.step}
        diagramReady={diagramExists(lesson.diagram, data.root)}
      />
    );
  }
  return <LessonViewer course={course} lesson={lesson} prev={prev} next={next} />;
}
