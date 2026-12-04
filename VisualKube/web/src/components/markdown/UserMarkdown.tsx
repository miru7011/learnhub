import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { remarkCallouts, userContentSchema } from "@/lib/markdown/plugins";
import { baseComponents } from "./shared";

/** Renders user-generated markdown (Q&A, documents). Always sanitized; raw HTML is never interpreted. */
export function UserMarkdown({ source }: { source: string }) {
  return (
    <div className="md-content md-content--user">
      <Markdown
        remarkPlugins={[remarkGfm, remarkCallouts]}
        rehypePlugins={[[rehypeSanitize, userContentSchema]]}
        components={{
          ...baseComponents,
          img({ src, alt }) {
            const s = typeof src === "string" && /^(https:\/\/|\/)/.test(src) ? src : "";
            if (!s) return <span className="md-img-blocked">[이미지: {alt}]</span>;
            // eslint-disable-next-line @next/next/no-img-element
            return <img src={s} alt={alt ?? ""} loading="lazy" referrerPolicy="no-referrer" />;
          },
        }}
      >
        {source}
      </Markdown>
    </div>
  );
}
