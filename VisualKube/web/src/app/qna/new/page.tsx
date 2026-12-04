import type { Metadata } from "next";
import { getLessons } from "@/lib/content/loader";
import { toSummary } from "@/lib/content/schema";
import { QuestionForm } from "@/components/qna/QuestionForm";

export const metadata: Metadata = { title: "질문하기" };

export default async function NewQuestionPage({ searchParams }: PageProps<"/qna/new">) {
  const sp = await searchParams;
  const lessons = getLessons().map(toSummary);
  const raw = Array.isArray(sp.lesson) ? sp.lesson[0] : sp.lesson;
  const lesson = lessons.some((l) => l.slug === raw) ? raw! : "";
  return (
    <div className="container-page">
      <div className="page-head">
        <h1>질문하기</h1>
        <p>다른 학습자와 강사가 볼 수 있도록 상황을 구체적으로 적어 주세요.</p>
      </div>
      <QuestionForm lessons={lessons} initialLesson={lesson} />
    </div>
  );
}
