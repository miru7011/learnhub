"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { TrackGroup } from "@/lib/content/tracks";
import { useAuth } from "./Auth";
import { Hepta, ProgressBar } from "./vk";

export interface StepLink {
  step: number;
  slug: string;
  title: string;
  duration: string;
}

interface ProgressValue {
  done: string[];
  ready: boolean;
  toggle: (slug: string) => void;
}

const ProgressContext = createContext<ProgressValue | null>(null);

export function useCourseProgress() {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("진행률 저장소가 없습니다.");
  return ctx;
}

const storageKey = (course: string) => `lh:${course}:done`;

function readLocal(course: string): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey(course)) ?? "[]");
    return Array.isArray(raw) ? raw.filter((v) => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function StepList({
  course,
  steps,
  tracks,
  current,
  done,
  onNavigate,
}: {
  course: string;
  steps: StepLink[];
  tracks: TrackGroup[];
  current: string;
  done: string[];
  onNavigate?: () => void;
}) {
  const finished = steps.filter((step) => done.includes(step.slug)).length;
  const percent = steps.length ? Math.round((finished / steps.length) * 100) : 0;
  return (
    <>
      <div className="sidebar-progress">
        <div className="sidebar-progress__label">
          <span>학습 진행률</span>
          <span>
            {finished}/{steps.length} · {percent}%
          </span>
        </div>
        <ProgressBar percent={percent} label="전체 학습 진행률" />
      </div>
      <nav aria-label="강의 단계">
        {tracks.map((track) => (
          <div key={track.id} className="sidebar-group">
            <p>
              {track.title} <span style={{ fontWeight: 500 }}>· {track.range}</span>
            </p>
            <ol className="step-list">
              {track.lessons
                .map((step) => {
                  const isDone = done.includes(step.slug);
                  const isCurrent = step.slug === current;
                  return (
                    <li key={step.slug}>
                      <Link
                        href={`/${course}/learn/${step.slug}`}
                        className="step-link"
                        aria-current={isCurrent ? "page" : undefined}
                        onClick={onNavigate}
                      >
                        <Hepta step={step.step} state={isDone ? "done" : isCurrent ? "current" : "todo"} />
                        <span>
                          {step.title}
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

export interface ContentProblem {
  file: string;
  problems: string[];
}

/** Lists broken content files on the page so one bad file never takes the whole course down. */
function ContentProblems({ errors }: { errors: ContentProblem[] }) {
  if (!errors.length) return null;
  return (
    <div className="content-problems container-wide" role="alert">
      <strong>콘텐츠 파일 {errors.length}개를 불러오지 못해 목록에서 뺐습니다.</strong>
      <ul>
        {errors.map((e) => (
          <li key={e.file}>
            <code>{e.file}</code>: {e.problems.join(" / ")}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function NifiFrame({
  course,
  steps,
  tracks,
  errors = [],
  children,
}: {
  course: string;
  steps: StepLink[];
  tracks: TrackGroup[];
  errors?: ContentProblem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [done, setDone] = useState<string[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const local = readLocal(course);
    if (!user) {
      setDone(local);
      setReady(true);
      return;
    }
    let cancelled = false;
    api<{ items: { lessonSlug: string }[] }>(`/c/${course}/progress`)
      .then(async (res) => {
        const server = new Set(res.items.map((item) => item.lessonSlug));
        for (const slug of local) {
          if (!server.has(slug)) {
            await api(`/c/${course}/progress/${slug}`, { method: "PUT", json: {} }).catch(() => undefined);
            server.add(slug);
          }
        }
        if (cancelled) return;
        const merged = [...server];
        localStorage.setItem(storageKey(course), JSON.stringify(merged));
        setDone(merged);
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setDone(local);
          setReady(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [course, user]);

  async function toggle(slug: string) {
    const has = done.includes(slug);
    const next = has ? done.filter((item) => item !== slug) : [...done, slug];
    setDone(next);
    localStorage.setItem(storageKey(course), JSON.stringify(next));
    if (!user) return;
    await api(`/c/${course}/progress/${slug}`, { method: has ? "DELETE" : "PUT", json: {} }).catch(() => undefined);
  }

  const onLearn = pathname.startsWith(`/${course}/learn/`);
  const current = onLearn ? pathname.split("/").pop() ?? "" : "";
  const finished = steps.filter((step) => done.includes(step.slug)).length;
  const percent = steps.length ? Math.round((finished / steps.length) * 100) : 0;

  const footer = (
    <footer className="vk-footer">
      <div className="container-wide">
        <span>NiFiStep — 그림으로 따라 하는 Apache NiFi</span>
        <span style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
          <Link href={`/${course}#roadmap`}>학습 로드맵</Link>
          <Link href={`/${course}/guides`}>가이드</Link>
          <Link href={`/${course}/qna`}>Q&amp;A</Link>
          <Link href={`/${course}/documents`}>자료실</Link>
        </span>
      </div>
    </footer>
  );

  const body = onLearn ? (
    <div className="learn-shell">
      <aside className="learn-sidebar" aria-label="강의 목록">
        <StepList course={course} steps={steps} tracks={tracks} current={current} done={done} />
      </aside>
      <div className="learn-subbar">
        <button type="button" className="btn btn-secondary" style={{ minHeight: 44, padding: "0 12px" }} onClick={() => setOpen(true)} aria-expanded={open}>
          단계 목록
        </button>
        <ProgressBar percent={percent} label="전체 학습 진행률" />
        <span style={{ fontSize: "0.8rem", color: "var(--ink-3)" }}>{percent}%</span>
      </div>
      {open ? (
        <>
          <div className="drawer-backdrop" onClick={() => setOpen(false)} />
          <div className="drawer" role="dialog" aria-modal="true" aria-label="강의 단계 목록">
            <div className="drawer__head">
              <strong>강의 단계</strong>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="단계 목록 닫기">
                닫기
              </button>
            </div>
            <StepList course={course} steps={steps} tracks={tracks} current={current} done={done} onNavigate={() => setOpen(false)} />
          </div>
        </>
      ) : null}
      <div className="learn-main">{children}</div>
    </div>
  ) : (
    children
  );

  return (
    <ProgressContext.Provider value={{ done, ready, toggle }}>
      <div className="vk-frame">
        <ContentProblems errors={errors} />
        {body}
        {footer}
      </div>
    </ProgressContext.Provider>
  );
}

export function CompleteStep({ slug }: { course: string; slug: string; next: { slug: string; title: string } | null }) {
  const { user } = useAuth();
  const { done, ready, toggle } = useCourseProgress();
  const finished = done.includes(slug);
  return (
    <div className="complete-row">
      <div>
        <strong style={{ display: "block" }}>{finished ? "이 단계를 완료했습니다" : "다 읽고 실습까지 마쳤나요?"}</strong>
        <span style={{ fontSize: "0.88rem", color: "var(--ink-3)" }}>
          {user ? "진행률은 계정에 저장됩니다." : "로그인하지 않으면 이 브라우저에만 저장됩니다."}
        </span>
      </div>
      <button type="button" className={finished ? "btn btn-secondary" : "btn btn-primary"} disabled={!ready} onClick={() => toggle(slug)}>
        {finished ? "완료 해제" : "이 단계 완료"}
      </button>
    </div>
  );
}
