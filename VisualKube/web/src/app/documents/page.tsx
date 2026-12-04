import type { Metadata } from "next";
import Link from "next/link";
import { DocumentList } from "@/components/documents/DocumentList";
import { DOCUMENT_CATEGORIES } from "@/lib/api";

export const metadata: Metadata = { title: "자료실" };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function DocumentsPage({ searchParams }: PageProps<"/documents">) {
  const sp = await searchParams;
  const category = DOCUMENT_CATEGORIES.some((c) => c.value === one(sp.category)) ? one(sp.category) : "";
  const page = Math.min(Math.max(1, Number.parseInt(one(sp.page), 10) || 1), 10_000);
  return (
    <div className="container-page">
      <div className="page-head section-head" style={{ marginBottom: 0 }}>
        <div>
          <h1>자료실</h1>
          <p>학습자가 정리한 노트·치트시트·트러블슈팅 기록입니다. 마크다운 본문과 첨부 파일을 함께 올릴 수 있습니다.</p>
        </div>
        <Link className="btn btn-primary" href="/documents/new" data-testid="new-document">
          자료 등록
        </Link>
      </div>
      <DocumentList category={category} q={one(sp.q).slice(0, 100)} page={page} />
    </div>
  );
}
