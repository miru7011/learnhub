import { QnaForm } from "@/components/Boards";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ course: string }>;
  searchParams: Promise<{ lesson?: string }>;
}) {
  const { course } = await params;
  const query = await searchParams;
  return <QnaForm course={course} lesson={query.lesson} />;
}
