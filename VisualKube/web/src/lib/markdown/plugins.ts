import GithubSlugger from "github-slugger";
import { visit } from "unist-util-visit";
import { toString as hastToString } from "hast-util-to-string";
import type { Root as MdRoot, Blockquote, Paragraph, Text } from "mdast";
import type { Root as HastRoot, Element } from "hast";
import { defaultSchema } from "rehype-sanitize";

export const CALLOUT_LABELS: Record<string, string> = {
  NOTE: "참고",
  TIP: "팁",
  IMPORTANT: "중요",
  WARNING: "주의",
  CAUTION: "경고",
};

/** remark plugin: GitHub-style `> [!TIP]` blockquotes → <div class="callout callout-tip"> with a title line. */
export function remarkCallouts() {
  return (tree: MdRoot) => {
    visit(tree, "blockquote", (node: Blockquote) => {
      const first = node.children[0];
      if (!first || first.type !== "paragraph") return;
      const head = (first as Paragraph).children[0];
      if (!head || head.type !== "text") return;
      const m = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\][ \t]*(?:\r?\n)?/i.exec((head as Text).value);
      if (!m) return;
      const type = m[1]!.toUpperCase();
      (head as Text).value = (head as Text).value.slice(m[0].length);
      if (!(head as Text).value) first.children.shift();
      if (first.children.length === 0) node.children.shift();
      const title: Paragraph = {
        type: "paragraph",
        data: { hProperties: { className: ["callout-title"] } },
        children: [{ type: "text", value: CALLOUT_LABELS[type] ?? type }],
      };
      node.children.unshift(title);
      node.data = {
        ...node.data,
        hName: "div",
        hProperties: { className: ["callout", `callout-${type.toLowerCase()}`], role: "note", "data-callout": type.toLowerCase() },
      };
    });
  };
}

/** rehype plugin: adds github-slugger ids to h2/h3 in document order (matches extractToc). */
export function rehypeHeadingIds() {
  return (tree: HastRoot) => {
    const slugger = new GithubSlugger();
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "h2" && node.tagName !== "h3") return;
      const text = hastToString(node).trim();
      if (!text) return;
      node.properties = { ...node.properties, id: slugger.slug(text) };
    });
  };
}

/** Sanitize schema for user-generated markdown: GitHub defaults + callout classes + language classes on code. */
export const userContentSchema = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    div: [...(defaultSchema.attributes?.div ?? []), ["className", "callout", /^callout-[a-z]+$/], "role", "dataCallout"],
    p: [...(defaultSchema.attributes?.p ?? []), ["className", "callout-title"]],
    code: [...(defaultSchema.attributes?.code ?? []), ["className", /^language-[\w+-]+$/]],
  },
};

/**
 * rehype plugin: in a paragraph made of one image followed by an emphasized line
 * (`![alt](src)` + newline + `*그림 3-1. ...*`), move the emphasis text into the image title
 * so it renders as the figure caption instead of a stray italic line.
 */
export function rehypeFigureCaptions() {
  return (tree: HastRoot) => {
    visit(tree, "element", (node: Element) => {
      if (node.tagName !== "p") return;
      const meaningful = node.children.filter((c) => !(c.type === "text" && !c.value.trim()) && !(c.type === "element" && c.tagName === "br"));
      const [img, em] = meaningful;
      if (meaningful.length !== 2 || img?.type !== "element" || img.tagName !== "img") return;
      if (em?.type !== "element" || em.tagName !== "em") return;
      const caption = hastToString(em).trim();
      if (!caption) return;
      img.properties = { ...img.properties, title: caption };
      node.children = [img];
    });
  };
}
