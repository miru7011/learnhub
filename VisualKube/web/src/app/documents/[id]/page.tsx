import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DocumentDetail } from "@/components/documents/DocumentDetail";

export const metadata: Metadata = { title: "자료" };

export default async function DocumentPage({ params }: PageProps<"/documents/[id]">) {
  const { id } = await params;
  if (!/^\d{1,15}$/.test(id) || Number(id) < 1) notFound();
  return (
    <div className="container-page" style={{ maxWidth: 920 }}>
      <nav aria-label="경로" style={{ fontSize: "0.88rem", padding: "24px 0 12px" }}>
        <Link href="/documents">자료실</Link>
      </nav>
      <DocumentDetail id={Number(id)} />
    </div>
  );
}
