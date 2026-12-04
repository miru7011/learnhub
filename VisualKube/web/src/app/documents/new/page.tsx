import type { Metadata } from "next";
import { DocumentForm } from "@/components/documents/DocumentForm";

export const metadata: Metadata = { title: "자료 등록" };

export default function NewDocumentPage() {
  return (
    <div className="container-page">
      <div className="page-head">
        <h1>자료 등록</h1>
        <p>다른 학습자에게 도움이 될 정리 노트나 파일을 공유하세요.</p>
      </div>
      <DocumentForm />
    </div>
  );
}
