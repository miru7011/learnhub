import type { Components } from "react-markdown";
import type { Element, ElementContent } from "hast";
import { toString as hastToString } from "hast-util-to-string";
import { CodeBlock } from "./CodeBlock";
import { langOf } from "@/lib/markdown/highlight";

/** Images render as block <figure>s, so any paragraph holding one must not be a <p> (invalid nesting → hydration error). */
const containsImage = (node: Element | undefined) => !!node && node.children.some((c: ElementContent) => c.type === "element" && c.tagName === "img");

/** Components shared by lesson and user markdown: code frames, safe links, scrollable tables. */
export const baseComponents: Components = {
  pre({ node, children, ...props }) {
    const source = (props as Record<string, unknown>)["data-copy-source"];
    const lang = (props as Record<string, unknown>)["data-lang"];
    const code = node?.children.find((c): c is Element => c.type === "element" && c.tagName === "code");
    const text = typeof source === "string" ? source : hastToString(node ?? { type: "root", children: [] }).replace(/\n$/, "");
    const language = typeof lang === "string" ? lang : code ? langOf(code) : "text";
    return (
      <CodeBlock code={text} lang={language}>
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
    return (
      <a href={href} {...props} {...(external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}>
        {children}
        {external ? <span className="sr-only"> (새 창)</span> : null}
      </a>
    );
  },
  p({ node, children, ...props }) {
    // A paragraph holding only images would otherwise nest <figure> inside <p> (invalid HTML / hydration error).
    if (containsImage(node)) return <div className="md-figure-group">{children}</div>;
    return <p {...props}>{children}</p>;
  },
};
