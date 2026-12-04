import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLessons } from "@/lib/content/loader";
import { toSummary } from "@/lib/content/schema";
import { QuestionDetail } from "@/components/qna/QuestionDetail";

export const metadata: Metadata = { title: "질문" };

export default async function QuestionPage({ params }: PageProps<"/qna/[id]">) {
  const { id } = await params;
  const num = Number(id);
  if (!/^\d{1,15}$/.test(id) || num < 1) notFound();
  return (
    <div className="container-page" style={{ maxWidth: 920 }}>
      <nav aria-label="경로" style={{ fontSize: "0.88rem", padding: "24px 0 12px" }}>
        <Link href="/qna">Q&amp;A 목록</Link>
      </nav>
      <QuestionDetail id={num} lessons={getLessons().map(toSummary)} />
    </div>
  );
}
