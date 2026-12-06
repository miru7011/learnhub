import { createHighlighter, type Highlighter } from "shiki";
import { visit } from "unist-util-visit";
import { toString as hastToString } from "hast-util-to-string";
import type { Element, Root } from "hast";

const LANGS = ["yaml", "bash", "shellscript", "dockerfile", "json", "typescript", "javascript", "ini", "toml", "python", "sql", "diff", "nginx", "properties", "csv", "xml", "powershell", "bat", "java", "groovy"] as const;
const ALIASES: Record<string, string> = { ps1: "powershell", cmd: "bat", jsonc: "json", env: "properties", sh: "bash", shell: "bash", console: "bash", zsh: "bash", yml: "yaml", ts: "typescript", js: "javascript", docker: "dockerfile", conf: "ini" };

let highlighterPromise: Promise<Highlighter> | null = null;
function getHighlighter() {
  highlighterPromise ??= createHighlighter({
    themes: ["github-light", "github-dark-dimmed"],
    langs: [...LANGS],
  });
  return highlighterPromise;
}

export function langOf(code: Element): string {
  const cls: unknown = code.properties?.className;
  const list: string[] = Array.isArray(cls) ? cls.map(String) : typeof cls === "string" ? cls.split(" ") : [];
  const raw = list.find((c) => c.startsWith("language-"))?.slice("language-".length).toLowerCase() ?? "text";
  return ALIASES[raw] ?? raw;
}

/** rehype plugin: replaces <pre><code class="language-x"> with shiki-highlighted HTML (dual theme via CSS vars). */
export function rehypeShiki() {
  return async (tree: Root) => {
    const targets: { node: Element; parent: Element | Root; index: number }[] = [];
    visit(tree, "element", (node: Element, index, parent) => {
      if (node.tagName !== "pre" || index === undefined || !parent) return;
      const code = node.children.find((c): c is Element => c.type === "element" && c.tagName === "code");
      if (code) targets.push({ node, parent: parent as Element | Root, index });
    });
    if (!targets.length) return;
    const hl = await getHighlighter();
    const loaded = new Set(hl.getLoadedLanguages());
    for (const { node, parent, index } of targets) {
      const code = node.children.find((c): c is Element => c.type === "element" && c.tagName === "code")!;
      const text = hastToString(code).replace(/\n$/, "");
      const lang = langOf(code);
      const useLang = loaded.has(lang) ? lang : "text";
      const out = hl.codeToHast(text, { lang: useLang, themes: { light: "github-light", dark: "github-dark-dimmed" }, defaultColor: false });
      const pre = out.children.find((c): c is Element => c.type === "element" && c.tagName === "pre");
      if (!pre) continue;
      pre.properties = { ...pre.properties, dataLang: lang, dataCopySource: text, tabIndex: 0, ...(node.properties?.dataLabFile ? { dataLabFile: node.properties.dataLabFile } : {}) };
      parent.children[index] = pre;
    }
  };
}
