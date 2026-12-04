"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "./Auth";

export interface StepLink {
  step: number;
  slug: string;
  title: string;
  duration: string;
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

export function CourseFrame({
  course,
  title,
  steps,
  children,
}: {
  course: string;
  title: string;
  steps: StepLink[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user } = useAuth();
  const [done, setDone] = useState<string[]>([]);

  useEffect(() => {
    const local = readLocal(course);
    if (!user) {
      setDone(local);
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
      })
      .catch(() => {
        if (!cancelled) setDone(local);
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

  const ratio = steps.length ? Math.round((done.filter((slug) => steps.some((step) => step.slug === slug)).length / steps.length) * 100) : 0;
  const isHome = pathname === `/${course}`;
  if (isHome) return <>{children}</>;

  return (
    <div className="shell">
      <aside className="sidebar">
        <p className="progress-label">
          <span>{title}</span>
          <span>{ratio}%</span>
        </p>
        <div className="progress" role="progressbar" aria-valuenow={ratio} aria-valuemin={0} aria-valuemax={100} aria-label="학습 진행률">
          <span style={{ width: `${ratio}%` }} />
        </div>
        <ol className="step-list">
          {steps.map((step) => {
            const href = `/${course}/learn/${step.slug}`;
            const current = pathname === href;
            return (
              <li key={step.slug} className="step">
                <button type="button" className="check" aria-pressed={done.includes(step.slug)} onClick={() => toggle(step.slug)} aria-label={done.includes(step.slug) ? `${step.title} 완료 해제` : `${step.title} 완료 표시`}>
                  {done.includes(step.slug) ? "완료" : step.step}
                </button>
                <Link href={href} aria-current={current ? "page" : undefined}>
                  {step.title}
                  <small>{step.duration}</small>
                </Link>
              </li>
            );
          })}
        </ol>
        <nav className="side-links" aria-label="강좌 메뉴">
          <Link href={`/${course}`}>강의 홈</Link>
          <Link href={`/${course}/qna`}>질문</Link>
          <Link href={`/${course}/documents`}>문서</Link>
        </nav>
      </aside>
      <div>{children}</div>
    </div>
  );
}
