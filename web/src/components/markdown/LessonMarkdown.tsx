import { MarkdownAsync } from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkCallouts, rehypeFigureCaptions, rehypeHeadingIds, rehypeLabFiles } from "@/lib/markdown/plugins";
import { rehypeShiki } from "@/lib/markdown/highlight";
import { courseComponents } from "./shared";

/**
 * Renders trusted repository markdown (lessons/guides) on the server:
 * GFM, callouts, heading ids for the TOC, lab-file code headers, shiki highlighting, figures with captions,
 * and course-scoped links (/diagrams, /learn, /guides, labs/). Raw HTML in markdown is not enabled.
 */
export async function renderLessonMarkdown(source: string, course: string) {
  return (
    <div className="md-content">
      {await MarkdownAsync({
        children: source,
        remarkPlugins: [remarkGfm, remarkCallouts],
        rehypePlugins: [rehypeHeadingIds, rehypeFigureCaptions, rehypeLabFiles, rehypeShiki],
        components: courseComponents(course),
      })}
    </div>
  );
}

export async function LessonMarkdown({ source, course }: { source: string; course: string }) {
  return renderLessonMarkdown(source, course);
}
