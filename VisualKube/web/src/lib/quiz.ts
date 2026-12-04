import type { QuizItem } from "./content/schema";

export type QuizAnswers = (number | null)[];

export interface QuizGrade {
  score: number;
  total: number;
  answered: number;
  complete: boolean;
  results: { chosen: number | null; correct: boolean }[];
}

/** Grades answers against the quiz. Missing/out-of-range answers count as wrong. */
export function gradeQuiz(quiz: Pick<QuizItem, "answer" | "options">[], answers: QuizAnswers): QuizGrade {
  const results = quiz.map((q, i) => {
    const chosen = answers[i];
    const valid = typeof chosen === "number" && Number.isInteger(chosen) && chosen >= 0 && chosen < q.options.length;
    return { chosen: valid ? chosen : null, correct: valid && chosen === q.answer };
  });
  const answered = results.filter((r) => r.chosen !== null).length;
  return {
    score: results.filter((r) => r.correct).length,
    total: quiz.length,
    answered,
    complete: answered === quiz.length,
    results,
  };
}

export function gradeMessage(score: number, total: number): string {
  if (total === 0) return "";
  const ratio = score / total;
  if (ratio === 1) return "모두 맞혔습니다. 다음 단계로 넘어가도 좋습니다.";
  if (ratio >= 0.6) return "대부분 이해했습니다. 틀린 문항의 해설을 확인해 보세요.";
  return "본문의 핵심 개념을 한 번 더 읽고 다시 풀어 보세요.";
}
