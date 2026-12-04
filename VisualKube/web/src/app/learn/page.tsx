import type { Metadata } from "next";
import { getLessons } from "@/lib/content/loader";
import { toSummary } from "@/lib/content/schema";
import { groupByTrack } from "@/lib/content/tracks";
import { Roadmap, ProgressSummary } from "@/components/Roadmap";

export const metadata: Metadata = { title: "학습 로드맵" };

export default function LearnIndexPage() {
  const summaries = getLessons().map(toSummary);
  return (
    <div className="container-page">
      <div className="page-head">
        <h1>학습 로드맵</h1>
        <p>모든 단계를 트랙별로 모았습니다. 완료한 단계는 초록색으로 표시됩니다.</p>
      </div>
      <div style={{ marginBottom: 32 }}>
        <ProgressSummary slugs={summaries.map((s) => s.slug)} titles={Object.fromEntries(summaries.map((s) => [s.slug, s.title]))} />
      </div>
      <Roadmap groups={groupByTrack(summaries)} />
    </div>
  );
}
