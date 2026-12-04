"use client";

import { useState } from "react";
import type { Block, QuizItem } from "@/lib/native";

export function CodeBlock({ title, code }: { title: string; code: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="code">
      <header>
        <span>{title}</span>
        <button
          type="button"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "복사됨" : "복사"}
        </button>
      </header>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function PropertyTable({ title, rows }: { title: string; rows: { key: string; value: string; hint: string }[] }) {
  const [open, setOpen] = useState<string | null>(rows[0]?.key ?? null);
  const current = rows.find((r) => r.key === open);
  return (
    <div>
      <table className="props">
        <caption>{title}</caption>
        <thead>
          <tr>
            <th scope="col">속성</th>
            <th scope="col">예시 값</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} data-open={open === row.key}>
              <th scope="row">
                <button type="button" aria-expanded={open === row.key} onClick={() => setOpen(row.key)}>
                  {row.key}
                </button>
              </th>
              <td>
                <button type="button" aria-expanded={open === row.key} onClick={() => setOpen(row.key)}>
                  {row.value}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {current ? (
        <p className="hint" role="status">
          <strong>{current.key}. </strong>
          {current.hint}
        </p>
      ) : null}
    </div>
  );
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <>
      {blocks.map((block, i) => {
        if (block.type === "p") return <p key={i}>{block.text}</p>;
        if (block.type === "list")
          return (
            <ul key={i}>
              {block.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          );
        if (block.type === "code") return <CodeBlock key={i} title={block.title} code={block.code} />;
        if (block.type === "callout")
          return (
            <aside key={i} className={block.tone === "warn" ? "callout warn" : "callout"}>
              <strong>{block.title}</strong>
              {block.text}
            </aside>
          );
        return <PropertyTable key={i} title={block.title} rows={block.rows} />;
      })}
    </>
  );
}

export function Troubles({ items }: { items: { error: string; fix: string }[] }) {
  return (
    <section id="troubles">
      <h2>자주 막히는 곳</h2>
      {items.map((item) => (
        <details key={item.error} className="trouble">
          <summary>{item.error}</summary>
          <p>{item.fix}</p>
        </details>
      ))}
    </section>
  );
}

export function QuizBox({ items }: { items: QuizItem[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [checked, setChecked] = useState(false);
  return (
    <section className="quiz" aria-labelledby="quiz-title">
      <h2 id="quiz-title">확인 문제</h2>
      {items.map((item, index) => {
        const choice = picked[index];
        const show = checked && choice !== undefined;
        const correct = show && choice === item.answer;
        return (
          <fieldset key={item.question}>
            <legend>
              {index + 1}. {item.question}
            </legend>
            {item.options.map((option, optionIndex) => (
              <label key={option}>
                <input
                  type="radio"
                  name={`q-${index}`}
                  checked={choice === optionIndex}
                  onChange={() => {
                    setChecked(false);
                    setPicked((prev) => ({ ...prev, [index]: optionIndex }));
                  }}
                />
                <span>{option}</span>
              </label>
            ))}
            {show ? <p className={correct ? "explain ok" : "explain bad"}>{correct ? "맞습니다. " : "다시 보세요. "}{item.explanation}</p> : null}
          </fieldset>
        );
      })}
      <button type="button" className="btn btn-primary" onClick={() => setChecked(true)}>
        정답 확인
      </button>
    </section>
  );
}
