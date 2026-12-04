"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { categoryLabel, DOCUMENT_CATEGORIES, formatDate, type ApiDocument, type Paged } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Pagination } from "@/components/common";

type ListRes = Paged<ApiDocument> & { categories: { category: string; count: number }[] };

export function DocumentList({ category, q, page }: { category: string; q: string; page: number }) {
  const router = useRouter();
  const p = new URLSearchParams({ page: String(page), pageSize: "12" });
  if (category) p.set("category", category);
  if (q) p.set("q", q);
  const { data, error: err } = useApi<ListRes>(`/documents?${p}`);
  const error = err?.message ?? "";

  const href = (n: { category?: string; q?: string; page?: number }) => {
    const p = new URLSearchParams();
    const c = n.category ?? category;
    const s = n.q ?? q;
    if (c) p.set("category", c);
    if (s) p.set("q", s);
    if ((n.page ?? 1) > 1) p.set("page", String(n.page));
    const str = p.toString();
    return `/documents${str ? `?${str}` : ""}`;
  };
  const countOf = (c: string) => data?.categories.find((x) => x.category === c)?.count ?? 0;

  return (
    <>
      <form
        className="toolbar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const query = String(new FormData(e.currentTarget).get("q") ?? "");
          router.push(href({ q: query.trim().slice(0, 100), page: 1 }));
        }}
      >
        <label className="sr-only" htmlFor="doc-cat">
          분류
        </label>
        <select id="doc-cat" className="select" value={category} onChange={(e) => router.push(href({ category: e.target.value, page: 1 }))} style={{ flex: "1 1 180px" }}>
          <option value="">전체 분류</option>
          {DOCUMENT_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
              {data ? ` (${countOf(c.value)})` : ""}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="doc-q">
          자료 검색
        </label>
        <input key={q} id="doc-q" name="q" className="input" type="search" placeholder="제목·요약·태그 검색" defaultValue={q} maxLength={100} />
        <button className="btn btn-secondary" type="submit">
          검색
        </button>
      </form>
      {error ? (
        <p className="alert alert-error" role="alert">
          자료 목록을 불러오지 못했습니다. {error}
        </p>
      ) : !data ? (
        <p className="empty" aria-busy="true">
          불러오는 중…
        </p>
      ) : data.items.length === 0 ? (
        <div className="empty">
          <p style={{ margin: "0 0 12px" }}>{q || category ? "조건에 맞는 자료가 없습니다." : "아직 등록된 자료가 없습니다. 정리한 노트를 공유해 보세요."}</p>
          <Link className="btn btn-primary" href="/documents/new">
            자료 등록
          </Link>
        </div>
      ) : (
        <>
          <ul className="list" data-testid="document-list">
            {data.items.map((d) => (
              <li key={d.id}>
                <Link className="list-item" href={`/documents/${d.id}`}>
                  <span className="list-item__title">{d.title}</span>
                  {d.summary ? <span style={{ color: "var(--ink-2)", fontSize: "0.93rem" }}>{d.summary}</span> : null}
                  <span className="list-item__meta">
                    <span className="chip chip-accent">{categoryLabel(d.category)}</span>
                    {d.file ? <span className="chip">첨부 {d.file.name.split(".").pop()?.toUpperCase()}</span> : null}
                    {d.tags.slice(0, 4).map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                    <span>{d.author.name}</span>
                    <span>{formatDate(d.createdAt)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={data.page} totalPages={data.totalPages} hrefFor={(p) => href({ page: p })} />
        </>
      )}
    </>
  );
}
