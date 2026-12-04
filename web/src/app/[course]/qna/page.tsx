import { QnaList } from "@/components/Boards";

export default async function Page({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params;
  return <QnaList course={course} />;
}
