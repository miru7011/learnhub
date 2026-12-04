"use client";

import Link from "next/link";
import type { TrackGroup } from "@/lib/content/tracks";
import { progressStats } from "@/lib/progress";
import { useProgress } from "./providers/ProgressProvider";
import { ClockIcon, Hepta, LevelChip, ProgressBar } from "./ui";

/** Learning roadmap grouped by track. Station state (done / next) comes from the progress store. */
export function Roadmap({ groups }: { groups: TrackGroup[] }) {
  const { map } = useProgress();
  const allSlugs = groups.flatMap((g) => g.lessons.map((l) => l.slug));
  const { nextSlug } = progressStats(map, allSlugs);

  if (!allSlugs.length) {
    return <p className="empty">아직 등록된 강의가 없습니다. content/lessons 에 강의 파일을 추가하면 여기에 나타납니다.</p>;
  }

  return (
    <div className="roadmap">
      {groups.map((g) => {
        const done = g.lessons.filter((l) => l.slug in map).length;
        return (
          <section key={g.id} className="track" aria-labelledby={`track-${g.id}`}>
            <div className="track__head">
              <span className="track__range">{g.range}</span>
              <h3 id={`track-${g.id}`}>{g.title}</h3>
              <p>{g.description}</p>
              <div style={{ marginTop: 10, maxWidth: 220 }}>
                <ProgressBar percent={(done / g.lessons.length) * 100} label={`${g.title} 트랙 진행률`} />
                <p style={{ fontSize: "0.8rem", marginTop: 4 }}>
                  {done}/{g.lessons.length} 완료
                </p>
              </div>
            </div>
            <ol className="stations">
              {g.lessons.map((l) => {
                const isDone = l.slug in map;
                const state = isDone ? "done" : l.slug === nextSlug ? "current" : "todo";
                return (
                  <li key={l.slug}>
                    <Link href={`/learn/${l.slug}`} className="station" data-done={isDone} data-testid={`station-${l.slug}`}>
                      <span className="station__top">
                        <Hepta step={l.step} state={state} label={`Step ${l.step}${isDone ? " 완료" : state === "current" ? " 다음 학습" : ""}`} />
                        <span className="station__title">{l.title}</span>
                      </span>
                      <span className="station__sub">{l.subtitle}</span>
                      <span className="station__meta">
                        <LevelChip level={l.level} />
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                          <ClockIcon />
                          {l.duration}
                        </span>
                        {state === "current" ? <span className="chip chip-accent">다음 학습</span> : null}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        );
      })}
    </div>
  );
}

export function ProgressSummary({ slugs, titles }: { slugs: string[]; titles: Record<string, string> }) {
  const { map, ready } = useProgress();
  const { done, total, percent, nextSlug } = progressStats(map, slugs);
  return (
    <div className="panel" style={{ padding: 20, display: "grid", gap: 12 }} data-testid="progress-summary">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <strong style={{ fontSize: "1.05rem" }}>내 진행률</strong>
        <span style={{ fontVariantNumeric: "tabular-nums", color: "var(--ink-2)" }}>
          {ready ? `${done} / ${total} 단계 · ${percent}%` : "불러오는 중"}
        </span>
      </div>
      <ProgressBar percent={percent} label="전체 학습 진행률" />
      {nextSlug ? (
        <Link className="btn btn-primary" href={`/learn/${nextSlug}`} style={{ justifySelf: "start" }}>
          {done === 0 ? "첫 강의 시작하기" : `이어서 학습: ${titles[nextSlug] ?? nextSlug}`}
        </Link>
      ) : total > 0 ? (
        <p style={{ margin: 0, color: "var(--ok-ink)", fontWeight: 600 }}>모든 단계를 완료했습니다.</p>
      ) : null}
    </div>
  );
}
