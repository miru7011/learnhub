import type { Components } from "react-markdown";
import type { Element, ElementContent } from "hast";
import { toString as hastToString } from "hast-util-to-string";
import { CodeBlock } from "./CodeBlock";
import { langOf } from "@/lib/markdown/highlight";
import { labUrl, rewriteHref } from "@/lib/content/links";

/** Images render as block <figure>s, so any paragraph holding one must not be a <p> (invalid nesting → hydration error). */
const containsImage = (node: Element | undefined) => !!node && node.children.some((c: ElementContent) => c.type === "element" && c.tagName === "img");

/** Markdown components for a course: code frames (+lab file), course-scoped links/images, scrollable tables. */
export function courseComponents(course: string): Components {
  return {
    pre({ node, children, ...props }) {
      const p = props as Record<string, unknown>;
      const source = p["data-copy-source"];
      const lang = p["data-lang"];
      const lab = typeof p["data-lab-file"] === "string" ? (p["data-lab-file"] as string) : undefined;
      const code = node?.children.find((c): c is Element => c.type === "element" && c.tagName === "code");
      const text = typeof source === "string" ? source : hastToString(node ?? { type: "root", children: [] }).replace(/\n$/, "");
      const language = typeof lang === "string" ? lang : code ? langOf(code) : "text";
      return (
        <CodeBlock code={text} lang={language} lab={lab} labHref={lab ? labUrl(course, lab) : undefined}>
          <pre {...props} data-copy-source={text}>
            {children}
          </pre>
        </CodeBlock>
      );
    },
    table({ node: _node, ...props }) {
      return (
        <div className="table-scroll" role="region" aria-label="표 (가로로 스크롤할 수 있습니다)" tabIndex={0}>
          <table {...props} />
        </div>
      );
    },
    a({ node: _node, href, children, ...props }) {
      const external = typeof href === "string" && /^https?:\/\//.test(href);
      const target = rewriteHref(course, href);
      const isLab = typeof target === "string" && target.startsWith(`/labs/${course}/`);
      return (
        <a href={target} {...props} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})} {...(isLab ? { download: "" } : {})}>
          {children}
          {external ? <span className="sr-only"> (새 창)</span> : null}
        </a>
      );
    },
    p({ node, children, ...props }) {
      if (containsImage(node)) return <div className="md-figure-group">{children}</div>;
      return <p {...props}>{children}</p>;
    },
    img({ src, alt, title }) {
      const s = rewriteHref(course, typeof src === "string" ? src : "");
      const caption = title ?? undefined;
      return (
        <figure className="md-figure">
          <a href={s} target="_blank" rel="noopener" className="md-figure__link" aria-label={`그림 크게 보기: ${alt ?? ""} (새 창)`}>
            <img src={s} alt={alt ?? ""} loading="lazy" decoding="async" />
          </a>
          {caption ? <figcaption>{caption}</figcaption> : null}
        </figure>
      );
    },
  };
}
