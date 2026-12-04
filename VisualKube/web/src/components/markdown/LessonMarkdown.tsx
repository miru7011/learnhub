import { MarkdownAsync } from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkCallouts, rehypeFigureCaptions, rehypeHeadingIds } from "@/lib/markdown/plugins";
import { rehypeShiki } from "@/lib/markdown/highlight";
import { ZoomableFigure } from "@/components/ZoomableFigure";
import { diagramSrc } from "@/lib/public-path";
import { baseComponents } from "./shared";

/**
 * Renders trusted repository markdown (lessons/guides) on the server:
 * GFM, callouts, heading ids for the TOC, shiki highlighting, zoomable figures with captions.
 * Raw HTML in markdown is not enabled, so no HTML from content files reaches the page.
 */
export async function renderLessonMarkdown(source: string) {
  return (
    <div className="md-content">
      {await MarkdownAsync({
        children: source,
        remarkPlugins: [remarkGfm, remarkCallouts],
        rehypePlugins: [rehypeHeadingIds, rehypeFigureCaptions, rehypeShiki],
        components: {
          ...baseComponents,
          img({ src, alt, title }) {
            const s = diagramSrc(typeof src === "string" ? src : "");
            return <ZoomableFigure src={s} alt={alt ?? ""} caption={title ?? alt ?? undefined} />;
          },
        },
      })}
    </div>
  );
}

export async function LessonMarkdown({ source }: { source: string }) {
  return renderLessonMarkdown(source);
}
