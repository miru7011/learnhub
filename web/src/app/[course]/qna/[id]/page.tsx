import { QnaDetail } from "@/components/Boards";

export default async function Page({ params }: { params: Promise<{ course: string; id: string }> }) {
  const { course, id } = await params;
  return <QnaDetail course={course} id={id} />;
}
