"use client";

import { useEffect, useState } from "react";
import type { TocItem } from "@/lib/markdown/toc";

/** Right-hand table of contents (≥1280px) with scroll-spy. */
export function Toc({ items }: { items: TocItem[] }) {
  const [active, setActive] = useState<string | null>(items[0]?.id ?? null);

  useEffect(() => {
    if (!items.length) return;
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "-80px 0px -65% 0px", threshold: 0 },
    );
    els.forEach((e) => obs.observe(e));
    return () => obs.disconnect();
  }, [items]);

  if (!items.length) return <div className="toc" aria-hidden="true" />;
  return (
    <nav className="toc" aria-label="이 페이지 목차">
      <p>이 페이지에서</p>
      <ol>
        {items.map((i) => (
          <li key={i.id} className={`toc-${i.depth}`}>
            <a href={`#${i.id}`} data-active={active === i.id} aria-current={active === i.id ? "location" : undefined}>
              {i.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
