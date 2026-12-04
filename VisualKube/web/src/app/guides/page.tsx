import type { Metadata } from "next";
import Link from "next/link";
import { getGuides } from "@/lib/content/loader";

export const metadata: Metadata = { title: "가이드" };

export default function GuidesPage() {
  const guides = getGuides();
  return (
    <div className="container-page">
      <div className="page-head">
        <h1>가이드</h1>
        <p>강의와 함께 펼쳐 두고 보는 부록입니다. 명령어 치트시트, 용어집, 운영 체크리스트를 모았습니다.</p>
      </div>
      {guides.length === 0 ? (
        <p className="empty">아직 등록된 가이드가 없습니다.</p>
      ) : (
        <div className="guide-grid">
          {guides.map((g) => (
            <Link key={g.slug} href={`/guides/${g.slug}`} className="shortcut">
              <strong>{g.title}</strong>
              <span>{g.description}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
