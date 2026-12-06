import type { LessonSummary } from "./schema";

export interface Track {
  id: string;
  title: string;
  description: string;
  /** inclusive step range */
  from: number;
  to: number;
}

/** NiFiStep roadmap groups (content README: 시작하기 0–2, 화면과 데이터 3–6, 실전 ETL 7–9, 운영 10–12). */
export const NIFI_TRACKS: readonly Track[] = [
  { id: "start", title: "시작하기", description: "실습 환경을 띄우고, NiFi가 데이터를 옮기는 방식을 그림으로 본 뒤 웹 화면에 로그인합니다.", from: 0, to: 2 },
  { id: "screen", title: "화면과 데이터", description: "캔버스와 설정 창, FlowFile 속성과 EL, DB 연결, Record 처리를 익힙니다.", from: 3, to: 6 },
  { id: "etl", title: "실전 ETL", description: "DB·CSV 파일·REST API에서 데이터를 꺼내 PostgreSQL에 적재합니다.", from: 7, to: 9 },
  { id: "ops", title: "운영", description: "실패 처리와 Provenance, Parameter Context와 버전 관리, 보안·모니터링을 다룹니다.", from: 10, to: 12 },
];

const COURSE_TRACKS: Record<string, readonly Track[]> = {
  nifistep: NIFI_TRACKS,
};

export function tracksFor(course: string): readonly Track[] {
  return COURSE_TRACKS[course] ?? [];
}

export interface TrackGroup {
  id: string;
  title: string;
  description: string;
  /** "Step 0–2" narrowed to the steps actually present */
  range: string;
  lessons: LessonSummary[];
}

const rangeOf = (lessons: LessonSummary[]) => {
  const steps = lessons.map((l) => l.step);
  const min = Math.min(...steps);
  const max = Math.max(...steps);
  return min === max ? `Step ${min}` : `Step ${min}–${max}`;
};

/** Groups lessons by track; steps outside every track go to a trailing "더 보기" group; empty groups are dropped. */
export function groupByTrack(lessons: LessonSummary[], tracks: readonly Track[]): TrackGroup[] {
  const sorted = [...lessons].sort((a, b) => a.step - b.step);
  const inTrack = (t: Track, l: LessonSummary) => l.step >= t.from && l.step <= t.to;
  const groups: TrackGroup[] = tracks.map((t) => ({
    id: t.id,
    title: t.title,
    description: t.description,
    range: "",
    lessons: sorted.filter((l) => inTrack(t, l)),
  }));
  const rest = sorted.filter((l) => !tracks.some((t) => inTrack(t, l)));
  if (rest.length) groups.push({ id: "more", title: tracks.length ? "더 보기" : "전체 단계", description: "", range: "", lessons: rest });
  return groups.filter((g) => g.lessons.length > 0).map((g) => ({ ...g, range: rangeOf(g.lessons) }));
}
