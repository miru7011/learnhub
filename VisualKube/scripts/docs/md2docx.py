"""마크다운 → DocBuilder 변환기 (VisualKube 콘텐츠 규격 전용).

지원: 헤딩, 문단, 굵게/기울임/인라인 코드/링크, 순서·비순서 목록(중첩), 체크박스, GFM 표,
펜스 코드 블록, 이미지(+ 다음 줄 *캡션*), GitHub 콜아웃(> [!NOTE|TIP|WARNING]), 인용, 수평선.
"""
from __future__ import annotations

import re
from pathlib import Path

import yaml

from docxkit import DocBuilder, plain

FENCE = re.compile(r"^(\s*)(`{3,}|~{3,})\s*([\w+-]*)\s*$")
HEADING = re.compile(r"^(#{1,6})\s+(.*?)\s*#*\s*$")
LIST = re.compile(r"^(\s*)([-*+]|\d+[.)])\s+(.*)$")
IMAGE_LINE = re.compile(r"^!\[([^\]]*)\]\(([^)\s]+)(?:\s+\"[^\"]*\")?\)\s*$")
CAPTION_LINE = re.compile(r"^\*([^*].*?)\*\s*$|^_([^_].*?)_\s*$")
CALLOUT = re.compile(r"^\[!(\w+)\]\s*(.*)$")
TABLE_SEP = re.compile(r"^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$")


def split_frontmatter(text: str):
    if text.startswith("---"):
        m = re.match(r"^---\r?\n(.*?)\r?\n---\r?\n?(.*)$", text, re.S)
        if m:
            return yaml.safe_load(m.group(1)) or {}, m.group(2)
    return {}, text


def split_row(line: str):
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|") and not s.endswith("\\|"):
        s = s[:-1]
    cells, cur, in_code, i = [], [], False, 0
    while i < len(s):
        ch = s[i]
        if ch == "\\" and i + 1 < len(s) and s[i + 1] == "|":
            cur.append("|")
            i += 2
            continue
        if ch == "`":
            in_code = not in_code
        if ch == "|" and not in_code:
            cells.append("".join(cur).strip())
            cur = []
        else:
            cur.append(ch)
        i += 1
    cells.append("".join(cur).strip())
    return cells


class MarkdownRenderer:
    def __init__(self, b: DocBuilder, image_resolver, heading_offset=0, skip_images=(), stats=None):
        self.b = b
        self.resolve = image_resolver
        self.offset = heading_offset
        self.skip_images = set(skip_images)
        self.stats = stats if stats is not None else {}

    def _count(self, key, n=1):
        self.stats[key] = self.stats.get(key, 0) + n

    # ------------------------------------------------------------ blocks
    def render(self, md: str):
        lines = md.replace("\r\n", "\n").split("\n")
        i = 0
        n = len(lines)
        while i < n:
            line = lines[i]
            s = line.strip()
            if not s:
                i += 1
                continue
            # fenced code
            m = FENCE.match(line)
            if m:
                indent, fence, lang = m.group(1), m.group(2), m.group(3)
                body = []
                i += 1
                while i < n and not lines[i].strip().startswith(fence[0] * len(fence)):
                    l = lines[i]
                    body.append(l[len(indent):] if l.startswith(indent) else l.lstrip())
                    i += 1
                i += 1
                self.b.code("\n".join(body), lang)
                self._count("code")
                continue
            # heading
            m = HEADING.match(line)
            if m:
                level = len(m.group(1)) + self.offset
                text = m.group(2)
                if level <= 4:
                    self.b.h(text, level)
                else:
                    self.b.para(f"**{text}**", keep=True)
                self._count("heading")
                i += 1
                continue
            # horizontal rule
            if re.match(r"^(\*\s*){3,}$|^(-\s*){3,}$|^(_\s*){3,}$", s):
                i += 1
                continue
            # image (+ caption)
            m = IMAGE_LINE.match(s)
            if m:
                alt, src = m.group(1), m.group(2)
                caption = None
                j = i + 1
                if j < n:
                    cm = CAPTION_LINE.match(lines[j].strip())
                    if cm:
                        caption = cm.group(1) or cm.group(2)
                        j += 1
                self._image(alt, src, caption)
                i = j
                continue
            # blockquote / callout
            if s.startswith(">"):
                block = []
                while i < n and lines[i].strip().startswith(">"):
                    block.append(re.sub(r"^\s*>\s?", "", lines[i]))
                    i += 1
                self._quote(block)
                continue
            # table
            if s.startswith("|") and i + 1 < n and TABLE_SEP.match(lines[i + 1]):
                header = split_row(lines[i])
                rows = []
                i += 2
                while i < n and lines[i].strip().startswith("|"):
                    rows.append(split_row(lines[i]))
                    i += 1
                self._table(header, rows)
                continue
            # list
            if LIST.match(line):
                i = self._list(lines, i)
                continue
            # paragraph
            buf = [s]
            i += 1
            while i < n:
                nxt = lines[i]
                ns = nxt.strip()
                if not ns or FENCE.match(nxt) or HEADING.match(nxt) or ns.startswith(">") or IMAGE_LINE.match(ns) or LIST.match(nxt) or (ns.startswith("|") and i + 1 < n and TABLE_SEP.match(lines[i + 1])):
                    break
                buf.append(ns)
                i += 1
            self.b.para(" ".join(buf))
            self._count("paragraph")

    def _image(self, alt, src, caption):
        name = Path(src).name
        if name in self.skip_images:
            self._count("image_skipped_dup")
            return
        png = self.resolve(src)
        if png is None or not Path(png).exists():
            self.b.para(f"[그림 누락: {name}] {alt}", italic=True)
            self._count("image_missing")
            return
        if caption:
            raw = caption.strip().startswith("그림")
            self.b.figure(png, caption, raw_caption=raw)
        else:
            self.b.figure(png, alt or name)
        self._count("image")

    def _quote(self, block):
        first = block[0].strip() if block else ""
        m = CALLOUT.match(first)
        if m:
            kind = m.group(1)
            rest = ([m.group(2)] if m.group(2) else []) + block[1:]
            self.b.callout(kind, rest)
            self._count("callout")
        else:
            self.b.callout("NOTE", block)
            self._count("quote")

    def _table(self, header, rows):
        ncol = len(header)
        rows = [(r + [""] * ncol)[:ncol] for r in rows]
        fs = 9 if ncol <= 3 else 8.5
        self.b.table(header, rows, font_size=fs)
        self._count("table")

    def _list(self, lines, i):
        n = len(lines)
        items = []  # (indent, marker, text)
        while i < n:
            line = lines[i]
            if not line.strip():
                # list continues only if next non-blank line is a list item
                j = i + 1
                while j < n and not lines[j].strip():
                    j += 1
                if j < n and LIST.match(lines[j]) and not FENCE.match(lines[j]):
                    i = j
                    continue
                break
            m = LIST.match(line)
            if m:
                items.append([len(m.group(1).expandtabs(4)), m.group(2), m.group(3)])
                i += 1
                continue
            s = line.strip()
            if FENCE.match(line) or HEADING.match(line) or s.startswith(">") or s.startswith("|") or IMAGE_LINE.match(s):
                # nested code block inside a list item: render after the item text
                if FENCE.match(line) and line.startswith(" ") and items:
                    break
                break
            # lazy continuation
            if items:
                items[-1][2] += " " + s
            i += 1
        base = min(it[0] for it in items) if items else 0
        for indent, marker, text in items:
            level = 1 + (1 if indent - base >= 2 else 0) + (1 if indent - base >= 5 else 0)
            cb = re.match(r"^\[( |x|X)\]\s+(.*)$", text)
            if cb:
                box = "☑" if cb.group(1).lower() == "x" else "☐"
                self.b.num_item(box, cb.group(2), level)
                self._count("checkbox")
            elif marker[0].isdigit():
                self.b.num_item(marker.rstrip(")").rstrip(".") + ".", text, level)
            else:
                self.b.bullet(text, level)
            self._count("list_item")
        return i


def first_heading_texts(md):
    return [plain(m.group(2)) for m in (HEADING.match(l) for l in md.split("\n")) if m]
