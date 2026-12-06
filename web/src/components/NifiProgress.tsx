"use client";

import Link from "next/link";
import type { TrackGroup } from "@/lib/content/tracks";
import { useCourseProgress } from "./NifiFrame";
import { Hepta, ProgressBar } from "./vk";

export function NifiRoadmap({ course, tracks }: { course: string; tracks: TrackGroup[] }) {
  const { done } = useCourseProgress();
  const next = tracks.flatMap((t) => t.lessons).find((lesson) => !done.includes(lesson.slug));
  return (
    <div className="roadmap">
      {tracks.map((track) => {
        const group = track.lessons;
        const finished = group.filter((lesson) => done.includes(lesson.slug)).length;
        return (
          <section key={track.id} className="track" aria-labelledby={`track-${track.id}`}>
            <div className="track__head">
              <span className="track__range">{track.range}</span>
              <h3 id={`track-${track.id}`}>{track.title}</h3>
              <p>{track.description}</p>
              <p style={{ fontSize: "0.8rem", marginTop: 8 }}>
                {finished}/{group.length} 완료
              </p>
            </div>
            <ol className="stations">
              {group.map((lesson) => {
                const isDone = done.includes(lesson.slug);
                const state = isDone ? "done" : lesson.slug === next?.slug ? "current" : "todo";
                return (
                  <li key={lesson.slug}>
                    <Link href={`/${course}/learn/${lesson.slug}`} className="station" data-done={isDone}>
                      <span className="station__top">
                        <Hepta step={lesson.step} state={state} label={`Step ${lesson.step}${isDone ? " 완료" : state === "current" ? " 다음 학습" : ""}`} />
                        <span className="station__title">{lesson.title}</span>
                      </span>
                      <span className="station__sub">{lesson.subtitle}</span>
                      <span className="station__meta">
                        <span className="chip">{lesson.level}</span>
                        <span className="chip">{lesson.duration}</span>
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

export function NifiProgress({ course, steps }: { course: string; steps: { slug: string; title: string }[] }) {
  const { done, ready } = useCourseProgress();
  const finished = steps.filter((step) => done.includes(step.slug)).length;
  const percent = steps.length ? Math.round((finished / steps.length) * 100) : 0;
  const next = steps.find((step) => !done.includes(step.slug));
  return (
    <section className="panel" aria-label="내 진행률" style={{ marginBottom: 48 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
        <strong style={{ fontSize: "1.05rem" }}>내 진행률</strong>
        <span style={{ fontVariantNumeric: "tabular-nums", color: "var(--ink-2)" }}>
          {ready ? `${finished} / ${steps.length} 단계 · ${percent}%` : "불러오는 중"}
        </span>
      </div>
      <ProgressBar percent={percent} label="전체 학습 진행률" />
      {next ? (
        <Link className="btn btn-primary" href={`/${course}/learn/${next.slug}`}>
          {finished === 0 ? "첫 강의 시작하기" : `이어서 학습: ${next.title}`}
        </Link>
      ) : steps.length > 0 ? (
        <p style={{ margin: 0, color: "var(--ok-ink)", fontWeight: 600 }}>모든 단계를 완료했습니다.</p>
      ) : null}
    </section>
  );
}
