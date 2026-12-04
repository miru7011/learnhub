import { DocDetail } from "@/components/Boards";

export default async function Page({ params }: { params: Promise<{ course: string; id: string }> }) {
  const { course, id } = await params;
  return <DocDetail course={course} id={id} />;
}
