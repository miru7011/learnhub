import { DocForm } from "@/components/Boards";

export default async function Page({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params;
  return <DocForm course={course} />;
}
