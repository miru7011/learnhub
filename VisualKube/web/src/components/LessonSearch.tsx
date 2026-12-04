"use client";

import { useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { LessonSummary } from "@/lib/content/schema";
import { searchLessons } from "@/lib/search";
import { Hepta } from "./ui";

/** Combobox searching lesson titles/tags on the client. Arrow keys + Enter navigate. */
export function LessonSearch({ lessons, className = "", autoFocus = false, onNavigate }: { lessons: LessonSummary[]; className?: string; autoFocus?: boolean; onNavigate?: () => void }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const results = useMemo(() => searchLessons(lessons, q), [lessons, q]);
  const show = open && q.trim().length > 0;

  const go = (slug: string) => {
    setOpen(false);
    setQ("");
    onNavigate?.();
    router.push(`/learn/${slug}`);
  };

  return (
    <div className={`search ${className}`} role="search">
      <svg className="search__icon" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
      <input
        ref={inputRef}
        className="search__input"
        type="search"
        placeholder="강의 검색 (예: Pod, Ingress)…"
        aria-label="강의 검색"
        role="combobox"
        aria-expanded={show}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={show && results[active] ? `${listId}-${active}` : undefined}
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, Math.max(results.length - 1, 0)));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && results[active]) {
            e.preventDefault();
            go(results[active].slug);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {show ? (
        <div className="search__results" id={listId} role="listbox" aria-label="검색 결과">
          {results.length === 0 ? (
            <p style={{ margin: 0, padding: "10px", color: "var(--ink-3)", fontSize: "0.9rem" }}>
              &lsquo;{q}&rsquo;와 맞는 강의가 없습니다. 다른 낱말로 찾아 보세요.
            </p>
          ) : (
            results.map((l, i) => (
              <a
                key={l.slug}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                href={`/learn/${l.slug}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  go(l.slug);
                }}
              >
                <Hepta step={l.step} />
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 600 }}>{l.title}</span>
                  <span style={{ display: "block", fontSize: "0.82rem", color: "var(--ink-3)" }}>{l.subtitle}</span>
                </span>
              </a>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
