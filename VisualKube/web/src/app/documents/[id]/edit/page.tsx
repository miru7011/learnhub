import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocumentForm } from "@/components/documents/DocumentForm";

export const metadata: Metadata = { title: "자료 수정" };

export default async function EditDocumentPage({ params }: PageProps<"/documents/[id]/edit">) {
  const { id } = await params;
  if (!/^\d{1,15}$/.test(id) || Number(id) < 1) notFound();
  return (
    <div className="container-page">
      <div className="page-head">
        <h1>자료 수정</h1>
      </div>
      <DocumentForm id={Number(id)} />
    </div>
  );
}
