import Link from "next/link";
import { loadCourses } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const courses = loadCourses();
  return (
    <main className="home">
      <h1>먼저 그림을 보고, 그 이름대로 클릭합니다</h1>
      <p className="lead">
        각 강좌는 구조도로 시작합니다. 상자와 화살표의 이름을 화면 메뉴와 맞춰 본 다음 설치와 설정을 따라갑니다. 로그인은 강좌가 달라도 같고,
        질문과 추가 문서는 강좌별로 저장됩니다.
      </p>
      <div className="posters">
        {courses.map((course) => {
          const href = course.kind === "native" ? `/${course.slug}` : `/${course.slug}`;
          const inner = (
            <>
              {course.heroDiagram ? <img src={course.heroDiagram} alt="" /> : null}
              <div>
                <strong>{course.title}</strong>
                <em>{course.tagline}</em>
                <p>{course.summary}</p>
              </div>
            </>
          );
          if (course.kind === "proxy") {
            return (
              <a key={course.slug} className="poster" href={href} style={{ ["--accent" as string]: course.accent }}>
                {inner}
              </a>
            );
          }
          return (
            <Link key={course.slug} className="poster" href={href} style={{ ["--accent" as string]: course.accent }}>
              {inner}
            </Link>
          );
        })}
      </div>
      <p className="note">
        강좌를 더하려면 LearnHub 아래에 폴더를 만들고 <code>course.json</code>을 넣습니다. 화면이 이 서버에 있는 강좌는 kind를 native로, 이미
        따로 떠 있는 강좌는 proxy와 upstream을 적습니다.
      </p>
    </main>
  );
}
