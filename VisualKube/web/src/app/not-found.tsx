import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page" style={{ paddingBlock: 64 }}>
      <h1 style={{ fontSize: "1.8rem", margin: "0 0 8px" }}>페이지를 찾을 수 없습니다</h1>
      <p style={{ color: "var(--ink-2)" }}>주소가 바뀌었거나 삭제된 페이지입니다.</p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Link className="btn btn-primary" href="/">
          홈으로
        </Link>
        <Link className="btn btn-secondary" href="/learn">
          학습 로드맵
        </Link>
      </div>
    </div>
  );
}
