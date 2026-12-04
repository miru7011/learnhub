import Link from "next/link";
import { diagramExists, getGuides, getLessons } from "@/lib/content/loader";
import { toSummary } from "@/lib/content/schema";
import { groupByTrack } from "@/lib/content/tracks";
import { Roadmap, ProgressSummary } from "@/components/Roadmap";
import { ZoomableFigure } from "@/components/ZoomableFigure";
import { diagramSrc } from "@/lib/public-path";

export default function HomePage() {
  const lessons = getLessons();
  const summaries = lessons.map(toSummary);
  const groups = groupByTrack(summaries);
  const guides = getGuides().slice(0, 4);
  // Hero shows the cluster architecture diagram when available — it is the picture the whole course revolves around.
  const heroLesson = lessons.find((l) => l.slug === "cluster-architecture") ?? lessons.find((l) => diagramExists(l.diagram)) ?? lessons[0];
  const titles = Object.fromEntries(summaries.map((l) => [l.slug, l.title]));
  const firstSlug = summaries[0]?.slug;

  return (
    <>
      <div className="container-page">
        <section className="hero" aria-labelledby="hero-title">
          <div>
            <h1 id="hero-title">그림으로 배우는 쿠버네티스</h1>
            <p className="lead">
              서버 한 대에서 시작해 컨테이너, 클러스터, 실무 운영까지. 각 단계를 아키텍처 그림 한 장으로 먼저 보고, YAML과 kubectl로 직접
              확인합니다. 총 {lessons.length}단계, 단계마다 실습과 확인 퀴즈가 있습니다.
            </p>
            <div className="hero__actions">
              {firstSlug ? (
                <Link className="btn btn-primary" href={`/learn/${firstSlug}`}>
                  Step {summaries[0]!.step}부터 시작하기
                </Link>
              ) : null}
              <Link className="btn btn-secondary" href="#roadmap">
                학습 로드맵 보기
              </Link>
            </div>
          </div>
          {heroLesson ? (
            <div className="hero__figure">
              <ZoomableFigure
                src={diagramSrc(`/diagrams/${heroLesson.diagram}`)}
                alt={heroLesson.diagramAlt}
                caption={heroLesson.diagramCaption}
                variant="hero"
                priority
                missing={!diagramExists(heroLesson.diagram)}
              />
            </div>
          ) : null}
        </section>

        <section style={{ marginBottom: 48 }} aria-label="내 진행률">
          <ProgressSummary slugs={summaries.map((s) => s.slug)} titles={titles} />
        </section>

        <section id="roadmap" aria-labelledby="roadmap-title" style={{ scrollMarginTop: 80 }}>
          <div className="section-head">
            <div>
              <h2 id="roadmap-title" className="section-title">
                학습 로드맵
              </h2>
              <p>기초에서 실무 운영까지 순서대로 진행하면 앞 단계의 그림이 다음 단계의 바탕이 됩니다.</p>
            </div>
          </div>
          <Roadmap groups={groups} />
        </section>

        <section style={{ marginTop: 56 }} aria-labelledby="more-title">
          <div className="section-head">
            <h2 id="more-title" className="section-title">
              함께 공부하기
            </h2>
          </div>
          <div className="shortcut-grid">
            <Link className="shortcut" href="/qna">
              <strong>Q&amp;A 게시판</strong>
              <span>막힌 부분을 질문하고 다른 학습자의 답변을 확인하세요. 강의별로 모아 볼 수 있습니다.</span>
            </Link>
            <Link className="shortcut" href="/documents">
              <strong>자료실</strong>
              <span>학습자가 정리한 노트, 치트시트, 트러블슈팅 기록을 공유합니다. 파일 첨부도 됩니다.</span>
            </Link>
            {guides.map((g) => (
              <Link key={g.slug} className="shortcut" href={`/guides/${g.slug}`}>
                <strong>{g.title}</strong>
                <span>{g.description}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
