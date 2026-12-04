import type { LessonSummary } from "./schema";

/** Roadmap track groups by step range (inclusive). Steps outside every range fall into "더 보기". */
export const TRACKS = [
  { id: "basics", title: "기초", description: "서버, 컨테이너, 쿠버네티스가 무엇인지", from: 0, to: 3 },
  { id: "core", title: "핵심", description: "클러스터 구조·핵심 오브젝트·확장", from: 4, to: 6 },
  { id: "advanced", title: "심화", description: "설정·스토리지·네트워크·확장·관측", from: 7, to: 11 },
  { id: "operations", title: "실무 운영", description: "운영 아키텍처·Day-2·장애 대처·모니터링", from: 12, to: 16 },
] as const;

export interface TrackGroup {
  id: string;
  title: string;
  description: string;
  range: string;
  lessons: LessonSummary[];
}

export function groupByTrack(lessons: LessonSummary[]): TrackGroup[] {
  const groups: TrackGroup[] = TRACKS.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    range: `Step ${t.from}–${t.to}`,
    lessons: lessons.filter((l) => l.step >= t.from && l.step <= t.to),
  }));
  const rest = lessons.filter((l) => !TRACKS.some((t) => l.step >= t.from && l.step <= t.to));
  if (rest.length) groups.push({ id: "more", title: "더 보기", description: "추가 단계", range: "", lessons: rest });
  return groups
    .filter((g) => g.lessons.length > 0)
    .map((g) => {
      const steps = g.lessons.map((l) => l.step);
      const min = Math.min(...steps);
      const max = Math.max(...steps);
      return { ...g, range: min === max ? `Step ${min}` : `Step ${min}–${max}` };
    });
}
