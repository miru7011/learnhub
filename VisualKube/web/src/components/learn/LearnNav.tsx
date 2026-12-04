"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { TrackGroup } from "@/lib/content/tracks";
import { progressStats } from "@/lib/progress";
import { useProgress } from "@/components/providers/ProgressProvider";
import { Hepta, ProgressBar } from "@/components/ui";

function StepList({ groups, current, onNavigate }: { groups: TrackGroup[]; current: string; onNavigate?: () => void }) {
  const { map } = useProgress();
  const slugs = groups.flatMap((g) => g.lessons.map((l) => l.slug));
  const { done, total, percent } = progressStats(map, slugs);
  return (
    <>
      <div className="sidebar-progress">
        <div className="sidebar-progress__label">
          <span>학습 진행률</span>
          <span data-testid="sidebar-progress-text">
            {done}/{total} · {percent}%
          </span>
        </div>
        <ProgressBar percent={percent} label="전체 학습 진행률" />
      </div>
      <nav aria-label="강의 단계">
        {groups.map((g) => (
          <div key={g.id} className="sidebar-group">
            <p>
              {g.title} <span style={{ fontWeight: 500 }}>· {g.range}</span>
            </p>
            <ol className="step-list">
              {g.lessons.map((l) => {
                const isDone = l.slug in map;
                const isCurrent = l.slug === current;
                return (
                  <li key={l.slug}>
                    <Link
                      href={`/learn/${l.slug}`}
                      className="step-link"
                      aria-current={isCurrent ? "page" : undefined}
                      onClick={onNavigate}
                      data-testid={`step-link-${l.slug}`}
                      data-done={isDone}
                    >
                      <Hepta step={l.step} state={isDone ? "done" : isCurrent ? "current" : "todo"} />
                      <span style={{ minWidth: 0 }}>
                        {l.title}
                        {isDone ? <span className="sr-only"> (완료)</span> : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </nav>
    </>
  );
}

/** Desktop sticky sidebar (≥768px) + mobile sub-bar with a drawer (<768px). */
export function LearnNav({ groups, current, currentTitle }: { groups: TrackGroup[]; current: string; currentTitle: string }) {
  const [open, setOpen] = useState(false);
  const { map } = useProgress();
  const drawerRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);
  const slugs = groups.flatMap((g) => g.lessons.map((l) => l.slug));
  const { percent } = progressStats(map, slugs);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const first = drawerRef.current?.querySelector<HTMLElement>("button, a");
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "Tab" && drawerRef.current) {
        const items = drawerRef.current.querySelectorAll<HTMLElement>("a, button");
        const f = items[0];
        const l = items[items.length - 1];
        if (!f || !l) return;
        if (e.shiftKey && document.activeElement === f) {
          e.preventDefault();
          l.focus();
        } else if (!e.shiftKey && document.activeElement === l) {
          e.preventDefault();
          f.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    const opener = openerRef.current;
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      opener?.focus();
    };
  }, [open]);

  return (
    <>
      <aside className="learn-sidebar" aria-label="강의 목록">
        <StepList groups={groups} current={current} />
      </aside>

      <div className="learn-subbar">
        <button ref={openerRef} type="button" className="btn btn-secondary" style={{ minHeight: 40, padding: "0 12px" }} onClick={() => setOpen(true)} aria-expanded={open} aria-controls="learn-drawer" data-testid="open-steps">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 6h16M4 12h10M4 18h16" />
          </svg>
          단계 목록
        </button>
        <span style={{ fontSize: "0.85rem", color: "var(--ink-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0, flex: "0 1 auto" }} className="sr-only">
          {currentTitle}
        </span>
        <ProgressBar percent={percent} label="전체 학습 진행률" />
        <span style={{ fontSize: "0.8rem", color: "var(--ink-3)", fontVariantNumeric: "tabular-nums" }}>{percent}%</span>
      </div>

      {open ? (
        <>
          <div className="drawer-backdrop" onClick={() => setOpen(false)} aria-hidden="true" />
          <div ref={drawerRef} id="learn-drawer" className="drawer" role="dialog" aria-modal="true" aria-label="강의 단계 목록">
            <div className="drawer__head">
              <strong>강의 단계</strong>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="단계 목록 닫기">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <StepList groups={groups} current={current} onNavigate={() => setOpen(false)} />
          </div>
        </>
      ) : null}
    </>
  );
}
