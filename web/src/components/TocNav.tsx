import type { TocItem } from "@/lib/markdown/toc";

/** Right-hand "이 페이지에서" table of contents (≥1280px; hidden on narrow screens via .toc). */
export function TocNav({ items, extra = [] }: { items: TocItem[]; extra?: { id: string; text: string }[] }) {
  const all = [...items, ...extra.map((e) => ({ ...e, depth: 2 as const }))];
  if (!all.length) return null;
  return (
    <nav className="toc" aria-label="이 페이지의 목차">
      <p>이 페이지에서</p>
      <ol>
        {all.map((item) => (
          <li key={item.id} data-depth={item.depth}>
            <a href={`#${item.id}`}>{item.text}</a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
