import Link from "next/link";

export default function NotFound() {
  return (
    <main className="home">
      <h1>이 주소의 강좌가 없습니다</h1>
      <p>
        <Link href="/">강의 목록으로</Link>
      </p>
    </main>
  );
}
