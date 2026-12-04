"use client";

import { useId, useState } from "react";
import type { QuizItem } from "@/lib/content/schema";
import { gradeMessage, gradeQuiz, type QuizAnswers } from "@/lib/quiz";
import { useProgress } from "@/components/providers/ProgressProvider";
import { useAuth } from "@/components/providers/AuthProvider";
import { errorMessage } from "@/lib/api";

/** Self-check quiz, collapsed by default. Grading is local; logged-in results are saved. */
export function Quiz({ slug, quiz }: { slug: string; quiz: QuizItem[] }) {
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<QuizAnswers>(() => quiz.map(() => null));
  const [checked, setChecked] = useState(false);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "guest" | "error">("idle");
  const [saveError, setSaveError] = useState("");
  const { recordQuiz, quiz: best } = useProgress();
  const { user } = useAuth();
  const baseId = useId();
  const grade = gradeQuiz(quiz, answers);
  const bestHere = best.find((b) => b.lessonSlug === slug);

  const submit = async () => {
    setChecked(true);
    if (!user) {
      setSaveState("guest");
      return;
    }
    try {
      await recordQuiz(slug, grade.score, grade.total);
      setSaveState("saved");
    } catch (err) {
      setSaveState("error");
      setSaveError(errorMessage(err));
    }
  };
  const reset = () => {
    setAnswers(quiz.map(() => null));
    setChecked(false);
    setSaveState("idle");
  };

  return (
    <section className="quiz" aria-labelledby={`${baseId}-title`}>
      <h2 id={`${baseId}-title`} style={{ margin: 0 }}>
        <button type="button" className="quiz__toggle" aria-expanded={open} aria-controls={`${baseId}-body`} onClick={() => setOpen((o) => !o)} data-testid="quiz-toggle">
          <span>
            자가 점검 퀴즈 <span style={{ fontWeight: 500, color: "var(--ink-3)", fontSize: "0.9rem" }}>{quiz.length}문항</span>
            {bestHere ? (
              <span className="chip chip-ok" style={{ marginLeft: 8 }}>
                최고 {bestHere.bestScore}/{bestHere.total}
              </span>
            ) : null}
          </span>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </h2>
      <div id={`${baseId}-body`} className="quiz__body" hidden={!open}>
        {quiz.map((q, qi) => {
          const r = grade.results[qi]!;
          return (
            <div key={qi} className="quiz-q" data-testid={`quiz-q-${qi}`}>
              <fieldset>
                <legend>
                  {qi + 1}. {q.question}
                </legend>
                {q.options.map((opt, oi) => {
                  const result = checked ? (oi === q.answer ? "correct" : r.chosen === oi ? "wrong" : undefined) : undefined;
                  return (
                    <label key={oi} className="quiz-option" data-result={result}>
                      <input
                        type="radio"
                        name={`${baseId}-q${qi}`}
                        value={oi}
                        checked={answers[qi] === oi}
                        disabled={checked}
                        onChange={() => setAnswers((a) => a.map((v, i) => (i === qi ? oi : v)))}
                      />
                      <span>
                        {opt}
                        {result === "correct" ? <span className="sr-only"> (정답)</span> : result === "wrong" ? <span className="sr-only"> (선택한 오답)</span> : null}
                      </span>
                    </label>
                  );
                })}
              </fieldset>
              {checked ? (
                <div className="quiz-explain">
                  <strong style={{ color: r.correct ? "var(--ok-ink)" : "var(--danger)" }}>{r.correct ? "정답" : r.chosen === null ? "미응답" : "오답"}</strong> — {q.explanation}
                </div>
              ) : null}
            </div>
          );
        })}

        {checked ? (
          <div className="quiz-score" role="status" aria-live="polite" data-testid="quiz-score">
            <strong>
              {grade.score} / {grade.total}
            </strong>
            <span style={{ flex: "1 1 200px" }}>{gradeMessage(grade.score, grade.total)}</span>
            {saveState === "saved" ? <span className="chip chip-ok">결과 저장됨</span> : null}
            {saveState === "guest" ? <span className="chip">로그인하면 결과가 저장됩니다</span> : null}
            {saveState === "error" ? <span className="field-error">결과를 저장하지 못했습니다: {saveError}</span> : null}
            <button type="button" className="btn btn-secondary" onClick={reset}>
              다시 풀기
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <button type="button" className="btn btn-primary" onClick={submit} disabled={grade.answered === 0} data-testid="quiz-submit">
              정답 확인
            </button>
            <span style={{ color: "var(--ink-3)", fontSize: "0.9rem" }}>
              {grade.answered}/{grade.total}문항 선택
              {grade.answered > 0 && !grade.complete ? " · 고르지 않은 문항은 오답 처리됩니다" : ""}
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
