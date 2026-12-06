import Link from "next/link";
import { nifiOverview } from "../../../NiFiStep/content/overview";
import type { GuideSummary, LessonSummary, TrackGroup } from "@/lib/native";
import { NifiProgress, NifiRoadmap } from "./NifiProgress";

export function NifiHome({
  course,
  lessons,
  tracks,
  guides,
}: {
  course: string;
  lessons: LessonSummary[];
  tracks: TrackGroup[];
  guides: GuideSummary[];
}) {
  const first = lessons[0];
  return (
    <div className="container-page">
      <section className="hero" aria-labelledby="hero-title">
        <div>
          <h1 id="hero-title">{nifiOverview.title}</h1>
          <p className="lead">
            파일, 데이터베이스, API에서 데이터를 꺼내 고친 뒤 다른 곳에 넣습니다. 각 단계를 구조 그림으로 먼저 보고, 그다음 클릭 위치와
            설정 값을 확인합니다. 총 {lessons.length}단계({tracks.map((t) => t.title).join(" → ")}), 단계마다 실습 파일과 확인 문제가 있습니다.
          </p>
          <div className="hero__actions">
            {first ? (
              <Link className="btn btn-primary" href={`/${course}/learn/${first.slug}`}>
                Step {first.step}부터 시작하기
              </Link>
            ) : null}
            <a className="btn btn-secondary" href="#roadmap">
              학습 로드맵 보기
            </a>
          </div>
        </div>
        <figure className="hero__figure">
          <img src={`/diagrams/${course}/nifi-architecture.svg`} alt="FlowFile, Processor, Connection 큐, 세 저장소가 이어진 NiFi 구조" />
          <figcaption>그림. 데이터 한 건은 FlowFile이고, Processor 사이를 Connection이 잇습니다.</figcaption>
        </figure>
      </section>

      <NifiProgress course={course} steps={lessons.map((lesson) => ({ slug: lesson.slug, title: lesson.title }))} />

      <section aria-labelledby="what-title" style={{ marginBottom: 48 }}>
        <div className="section-head">
          <div>
            <h2 id="what-title" className="section-title">
              NiFi는 데이터를 상자와 선으로 옮깁니다
            </h2>
            <p>코드를 한 파일로 쓰지 않고, 웹 캔버스에서 흐름을 바꿉니다.</p>
          </div>
        </div>
        <div className="card-grid">
          {nifiOverview.what.map((paragraph) => (
            <article key={paragraph} className="info-card">
              <p style={{ margin: 0 }}>{paragraph}</p>
            </article>
          ))}
        </div>
        <h3 className="section-title" style={{ fontSize: "1.2rem", margin: "28px 0 12px" }}>
          적용하면 달라지는 점
        </h3>
        <div className="card-grid">
          {nifiOverview.benefits.map((item) => (
            <article key={item.title} className="info-card">
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="parts-title" style={{ marginBottom: 56 }}>
        <div className="section-head">
          <div>
            <h2 id="parts-title" className="section-title">
              적용할 때 어느 부분을, 어떻게 쓰나
            </h2>
            <p>원본만 파일, 표, API 중에서 고르고, 적재와 실패 분기는 그대로 둡니다.</p>
          </div>
        </div>
        <figure className="hero__figure" style={{ marginBottom: 16 }}>
          <img src={`/diagrams/${course}/nifi-etl.svg`} alt="원본에서 추출, 변환, 적재로 가고 실패는 아래로 빠지는 ETL 구조" />
          <figcaption>적용 그림. 추출 상자만 바꾸고, PutDatabaseRecord와 failure 분기는 유지합니다.</figcaption>
        </figure>
        <div className="card-grid">
          {nifiOverview.parts.map((part) => (
            <article key={part.name} className="info-card">
              <h3>{part.name}</h3>
              <p>
                <strong>쓸 때. </strong>
                {part.when}
              </p>
              <p>
                <strong>쓰는 방법. </strong>
                {part.how}
              </p>
              <p>
                <strong>그래서 좋은 점. </strong>
                {part.gain}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section id="roadmap" aria-labelledby="roadmap-title" style={{ scrollMarginTop: 80 }}>
        <div className="section-head">
          <div>
            <h2 id="roadmap-title" className="section-title">
              학습 로드맵
            </h2>
            <p>메인에서 본 이름과 순서를, 각 단계에서 클릭 위치와 예시 값으로 확인합니다.</p>
          </div>
        </div>
        {lessons.length ? (
          <NifiRoadmap course={course} tracks={tracks} />
        ) : (
          <p className="panel">강의 파일을 준비하고 있습니다. 잠시 후 다시 열어 주세요.</p>
        )}
      </section>

      <section style={{ marginTop: 56 }} aria-labelledby="more-title">
        <div className="section-head">
          <h2 id="more-title" className="section-title">
            함께 공부하기
          </h2>
        </div>
        <div className="shortcut-grid">
          <Link className="shortcut" href={`/${course}/guides`}>
            <strong>가이드</strong>
            <span>
              {guides.length
                ? `${guides
                    .slice(0, 3)
                    .map((g) => g.title)
                    .join(", ")}${guides.length > 3 ? ` 외 ${guides.length - 3}개` : ""}. 강의 중에 막히면 여기서 찾아봅니다.`
                : "용어집, FAQ, EL 함수표, Processor 정리표, 운영 점검표를 모아 둡니다."}
            </span>
          </Link>
          <Link className="shortcut" href={`/${course}/qna`}>
            <strong>Q&amp;A 게시판</strong>
            <span>설정 칸이나 오류 문구를 이 강좌에만 남깁니다. 로그인이 필요합니다.</span>
          </Link>
          <Link className="shortcut" href={`/${course}/documents`}>
            <strong>자료실</strong>
            <span>사내 경로, 드라이버 버전, 실습 메모를 등록합니다.</span>
          </Link>
        </div>
      </section>
    </div>
  );
}
