import { notFound } from "next/navigation";
import { CourseFrame } from "@/components/CourseFrame";
import { NifiFrame } from "@/components/NifiFrame";
import { findCourse } from "@/lib/catalog";
import { lessonsFor } from "@/lib/native";

export const dynamic = "force-dynamic";

export default async function CourseLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ course: string }>;
}) {
  const { course } = await params;
  const manifest = findCourse(course);
  if (!manifest || manifest.kind !== "native") notFound();
  const lessons = lessonsFor(course) ?? [];
  const steps = lessons.map((lesson) => ({ step: lesson.step, slug: lesson.slug, title: lesson.title, duration: lesson.duration }));
  if (course === "nifistep") {
    return (
      <NifiFrame course={course} steps={steps}>
        {children}
      </NifiFrame>
    );
  }
  return (
    <CourseFrame
      course={course}
      title={manifest.title}
      steps={lessons.map((lesson) => ({ step: lesson.step, slug: lesson.slug, title: lesson.title, duration: lesson.duration }))}
    >
      {children}
    </CourseFrame>
  );
}
