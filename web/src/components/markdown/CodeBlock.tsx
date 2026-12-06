"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to legacy path (insecure origin / permission denied) */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

const LANG_LABEL: Record<string, string> = {
  yaml: "YAML",
  bash: "Bash",
  dockerfile: "Dockerfile",
  text: "Text",
  json: "JSON",
  sql: "SQL",
  csv: "CSV",
  xml: "XML",
  properties: "properties",
  powershell: "PowerShell",
  bat: "cmd",
  python: "Python",
};

/**
 * Code frame with language label, optional lab-file path + download link, and one-click copy.
 * `code` is the raw source used for copying; `lab` is the repo-relative path (labs/...) and `labHref` its public URL.
 */
export function CodeBlock({ code, lang, lab, labHref, children }: { code: string; lang: string; lab?: string; labHref?: string; children: ReactNode }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const onCopy = async () => {
    const ok = await copyText(code);
    setState(ok ? "copied" : "failed");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), 2000);
  };

  return (
    <div className="code-block" data-lang={lang} data-lab={lab ? "true" : undefined}>
      <div className="code-block__bar">
        {lab ? (
          <span className="code-block__file">
            <span className="code-block__lang">{LANG_LABEL[lang] ?? lang}</span>
            <code className="code-block__path" title={lab}>
              {lab}
            </code>
          </span>
        ) : (
          <span className="code-block__lang">{LANG_LABEL[lang] ?? lang}</span>
        )}
        <span className="code-block__actions">
          {lab && labHref ? (
            <a className="code-block__btn" href={labHref} download aria-label={`실습 파일 ${lab} 내려받기`}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
              </svg>
              <span>받기</span>
            </a>
          ) : null}
          <button type="button" className="code-block__btn" onClick={onCopy} aria-label="코드 복사" data-state={state}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
              {state === "copied" ? (
                <path d="M5 12l5 5L20 7" />
              ) : (
                <>
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path d="M5 15V5a2 2 0 0 1 2-2h10" />
                </>
              )}
            </svg>
            <span>{state === "copied" ? "복사됨" : state === "failed" ? "복사 실패" : "복사"}</span>
          </button>
        </span>
        <span className="sr-only" role="status" aria-live="polite">
          {state === "copied" ? "코드를 클립보드에 복사했습니다" : state === "failed" ? "복사하지 못했습니다. 직접 선택해 복사하세요" : ""}
        </span>
      </div>
      <div className="code-block__body">{children}</div>
    </div>
  );
}
