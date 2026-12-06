import GithubSlugger from "github-slugger";
import { visit } from "unist-util-visit";
import { toString as hastToString } from "hast-util-to-string";
import type { Root as MdRoot, Blockquote, Paragraph, Text } from "mdast";
import type { Root as HastRoot, Element, ElementContent } from "hast";
import { labFromCode, labFromLeadIn } from "@/lib/content/links";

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

const isBlank = (n: ElementContent | undefined) => !!n && n.type === "text" && !n.value.trim();

/**
 * rehype plugin: marks code blocks that belong to a lab file (`data-lab-file="labs/..."`).
 * Source 1: first line comment `# 실습 파일: labs/...` (also `--`, `//`).
 * Source 2 (JSON has no comments): a paragraph right before the block reading "실습 파일: `labs/...`" — it is folded into the block header.
 * Must run before rehypeShiki, which copies the marker onto the highlighted <pre>.
 */
export function rehypeLabFiles() {
  return (tree: HastRoot) => {
    const removals: { parent: HastRoot | Element; node: Element }[] = [];
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "pre" || index === undefined || !parent) return;
      const code = node.children.find((c): c is Element => c.type === "element" && c.tagName === "code");
      if (!code) return;
      let lab = labFromCode(hastToString(code));
      if (!lab) {
        let i = index - 1;
        while (i >= 0 && isBlank(parent.children[i] as ElementContent)) i--;
        const prev = parent.children[i];
        if (prev?.type === "element" && prev.tagName === "p") {
          lab = labFromLeadIn(hastToString(prev));
          if (lab) removals.push({ parent: parent as HastRoot | Element, node: prev });
        }
      }
      if (lab) node.properties = { ...node.properties, dataLabFile: lab };
    });
    for (const { parent, node } of removals) {
      const at = parent.children.indexOf(node);
      if (at >= 0) parent.children.splice(at, 1);
    }
  };
}
