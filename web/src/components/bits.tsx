"use client";

import { useId, useState } from "react";
import type { QuizItem } from "@/lib/native";

/** Frontmatter quiz: pick one option per question, check all at once, see score + per-question explanation. */
export function QuizBox({ items }: { items: QuizItem[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  const uid = useId();
  const answered = Object.keys(picked).length;
  const score = items.filter((item, i) => picked[i] === item.answer).length;
  return (
    <section className="quiz" aria-labelledby="quiz-title">
      <h2 id="quiz-title">확인 문제</h2>
      <p className="quiz__intro">
        {items.length}문제입니다. 답을 고른 뒤 아래 <strong>정답 확인</strong>을 누르세요.
      </p>
      {items.map((item, index) => {
        const choice = picked[index];
        const show = checked && choice !== undefined;
        const correct = show && choice === item.answer;
        return (
          <fieldset key={`${index}-${item.question}`} data-result={show ? (correct ? "ok" : "bad") : undefined}>
            <legend>
              <span className="quiz__num">{index + 1}.</span> {item.question}
            </legend>
            {item.options.map((option, optionIndex) => {
              const isAnswer = checked && choice !== undefined && optionIndex === item.answer;
              return (
                <label key={optionIndex} className="quiz__option" data-answer={isAnswer || undefined}>
                  <input
                    type="radio"
                    name={`${uid}-q-${index}`}
                    checked={choice === optionIndex}
                    onChange={() => {
                      setChecked(false);
                      setPicked((prev) => ({ ...prev, [index]: optionIndex }));
                    }}
                  />
                  <span>{option}</span>
                </label>
              );
            })}
            {show ? (
              <p className={correct ? "explain ok" : "explain bad"}>
                <strong>{correct ? "맞습니다. " : `오답입니다. 정답은 ${item.answer + 1}번입니다. `}</strong>
                {item.explanation}
              </p>
            ) : null}
          </fieldset>
        );
      })}
      <div className="quiz__actions">
        <button type="button" className="btn btn-primary" disabled={answered === 0} onClick={() => setChecked(true)}>
          정답 확인
        </button>
        {answered > 0 ? (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setPicked({});
              setChecked(false);
            }}
          >
            다시 풀기
          </button>
        ) : null}
        <span className="quiz__score" role="status" aria-live="polite">
          {checked ? `${items.length}문제 중 ${score}개 정답${answered < items.length ? ` · ${items.length - answered}문제는 아직 고르지 않았습니다` : ""}` : ""}
        </span>
      </div>
    </section>
  );
}
