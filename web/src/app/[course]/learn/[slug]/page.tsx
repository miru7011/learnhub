import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LessonViewer } from "@/components/LessonViewer";
import { lessonsFor } from "@/lib/native";

export async function generateMetadata({ params }: { params: Promise<{ course: string; slug: string }> }): Promise<Metadata> {
  const { course, slug } = await params;
  const lesson = lessonsFor(course)?.find((item) => item.slug === slug);
  return { title: lesson?.title ?? "강의" };
}

export default async function LessonPage({ params }: { params: Promise<{ course: string; slug: string }> }) {
  const { course, slug } = await params;
  const lessons = lessonsFor(course);
  const lesson = lessons?.find((item) => item.slug === slug);
  if (!lessons || !lesson) notFound();
  return <LessonViewer course={course} lessons={lessons} lesson={lesson} />;
}
