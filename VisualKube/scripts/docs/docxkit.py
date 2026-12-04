"""VisualKube Word 문서 공통 서식 키트 (python-docx).

표지 · 개정 이력 · 자동 목차(TOC 필드) · 머리글/바닥글(문서명·쪽번호) · 맑은 고딕 ·
Heading1~4 · 통일된 표 스타일(헤더 #326CE5 배경 흰 글자) · 그림/표 캡션 번호(SEQ 필드) ·
코드 블록(고정폭·회색 음영) · 콜아웃(음영 박스)을 제공한다.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from pathlib import Path

from docx import Document
from docx.enum.section import WD_SECTION
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_BREAK
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Emu, Inches, Pt, RGBColor
from PIL import Image

PROJECT = "VisualKube"
VERSION = "1.0"
DATE = "2026-12-04"
ORG = "VisualKube 프로젝트팀"

FONT = "맑은 고딕"
FONT_LATIN = "Malgun Gothic"
MONO = "Consolas"
BRAND = "326CE5"
BRAND_RGB = RGBColor(0x32, 0x6C, 0xE5)
INK = RGBColor(0x0F, 0x17, 0x2A)
MUTED = RGBColor(0x47, 0x55, 0x69)

PAGE_W_CM = 21.0
MARGIN_LR_CM = 2.2
CONTENT_W_IN = (PAGE_W_CM - 2 * MARGIN_LR_CM) / 2.54  # ≈ 6.54in
MAX_FIG_H_IN = 8.3

CALLOUT = {
    "NOTE": ("참고", "EAF1FD", BRAND),
    "TIP": ("팁", "E9F8F1", "10B981"),
    "WARNING": ("주의", "FFF5E6", "F59E0B"),
    "IMPORTANT": ("중요", "F3EEFE", "8B5CF6"),
    "CAUTION": ("경고", "FDECEC", "DC2626"),
}


# ---------------------------------------------------------------- low level xml
def _set_east_asia(rpr_parent, name=FONT, latin=FONT_LATIN):
    rpr = rpr_parent.get_or_add_rPr() if hasattr(rpr_parent, "get_or_add_rPr") else rpr_parent
    rfonts = rpr.find(qn("w:rFonts"))
    if rfonts is None:
        rfonts = OxmlElement("w:rFonts")
        rpr.insert(0, rfonts)
    rfonts.set(qn("w:ascii"), latin)
    rfonts.set(qn("w:hAnsi"), latin)
    rfonts.set(qn("w:eastAsia"), name)
    rfonts.set(qn("w:cs"), latin)


def set_run_font(run, latin=FONT_LATIN, east=FONT):
    run.font.name = latin
    _set_east_asia(run._element, east, latin)


def shade(el_pr, fill):
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    el_pr.append(shd)


def para_shading(paragraph, fill):
    ppr = paragraph._p.get_or_add_pPr()
    shade(ppr, fill)


def para_border(paragraph, sides=("top", "left", "bottom", "right"), color="D0D7E2", size=4, space=4, left_size=None):
    ppr = paragraph._p.get_or_add_pPr()
    pbdr = OxmlElement("w:pBdr")
    for s in sides:
        b = OxmlElement(f"w:{s}")
        b.set(qn("w:val"), "single")
        sz = left_size if (s == "left" and left_size) else size
        b.set(qn("w:sz"), str(sz))
        b.set(qn("w:space"), str(space))
        b.set(qn("w:color"), color)
        pbdr.append(b)
    # pBdr must precede shd in pPr
    shd = ppr.find(qn("w:shd"))
    if shd is not None:
        shd.addprevious(pbdr)
    else:
        ppr.append(pbdr)


def add_field(paragraph, instr, cached="", font_size=None, bold=None, color=None):
    """Complex field: begin / instrText / separate / cached result / end."""
    def r():
        run = paragraph.add_run()
        if font_size:
            run.font.size = font_size
        if bold is not None:
            run.bold = bold
        if color is not None:
            run.font.color.rgb = color
        set_run_font(run)
        return run

    b = r()
    fc = OxmlElement("w:fldChar")
    fc.set(qn("w:fldCharType"), "begin")
    b._r.append(fc)
    i = r()
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = f" {instr} "
    i._r.append(it)
    s = r()
    fc = OxmlElement("w:fldChar")
    fc.set(qn("w:fldCharType"), "separate")
    s._r.append(fc)
    c = r()
    c.text = cached
    e = r()
    fc = OxmlElement("w:fldChar")
    fc.set(qn("w:fldCharType"), "end")
    e._r.append(fc)
    return c


def _keep_with_next(paragraph):
    paragraph.paragraph_format.keep_with_next = True


# ---------------------------------------------------------------- inline markdown
_INLINE = re.compile(
    r"(?P<code>`+)(?P<codebody>.+?)(?P=code)"
    r"|\*\*(?P<bold>.+?)\*\*"
    r"|__(?P<bold2>.+?)__"
    r"|(?<![\w*])\*(?P<ital>[^*\s](?:[^*]*?[^*\s])?)\*(?![\w*])"
    r"|~~(?P<strike>.+?)~~"
    r"|!\[(?P<imgalt>[^\]]*)\]\((?P<imgsrc>[^)]+)\)"
    r"|\[(?P<ltext>[^\]]+)\]\((?P<lurl>[^)\s]+)(?:\s+\"[^\"]*\")?\)"
    r"|<(?P<auto>https?://[^>]+)>"
)


def parse_inline(text, fmt=None):
    """Returns [(text, fmt)] with fmt keys bold/italic/code/strike/link."""
    fmt = dict(fmt or {})
    out = []
    pos = 0
    for m in _INLINE.finditer(text):
        if m.start() > pos:
            out.append((_unescape(text[pos:m.start()]), fmt))
        if m.group("code"):
            out.append((m.group("codebody").strip() if m.group("codebody").startswith(" ") else m.group("codebody"), {**fmt, "code": True}))
        elif m.group("bold") is not None or m.group("bold2") is not None:
            out += parse_inline(m.group("bold") or m.group("bold2"), {**fmt, "bold": True})
        elif m.group("ital") is not None:
            out += parse_inline(m.group("ital"), {**fmt, "italic": True})
        elif m.group("strike") is not None:
            out += parse_inline(m.group("strike"), {**fmt, "strike": True})
        elif m.group("imgsrc") is not None:
            out.append((f"[그림: {m.group('imgalt')}]", {**fmt, "italic": True}))
        elif m.group("ltext") is not None:
            out += parse_inline(m.group("ltext"), {**fmt, "link": m.group("lurl")})
        elif m.group("auto"):
            out.append((m.group("auto"), {**fmt, "link": m.group("auto")}))
        pos = m.end()
    if pos < len(text):
        out.append((_unescape(text[pos:]), fmt))
    return [(t, f) for t, f in out if t]


def _unescape(s):
    return re.sub(r"\\([\\`*_{}\[\]()#+\-.!|<>~])", r"\1", s)


def plain(text):
    return "".join(t for t, _ in parse_inline(text))


def add_inline(paragraph, text, size=None, color=None, base=None):
    for t, f in parse_inline(text, base):
        run = paragraph.add_run(t)
        if f.get("code"):
            set_run_font(run, MONO, FONT)
            run.font.size = Pt((size.pt if size else 10.5) - 0.5)
            run.font.color.rgb = RGBColor(0xB4, 0x23, 0x18) if not color else color
            rpr = run._element.get_or_add_rPr()
            shade(rpr, "F1F3F7")
        else:
            set_run_font(run)
            if size:
                run.font.size = size
            if color is not None:
                run.font.color.rgb = color
        if f.get("bold"):
            run.bold = True
        if f.get("italic"):
            run.italic = True
        if f.get("strike"):
            run.font.strike = True
        if f.get("link") and not f.get("code"):
            run.font.color.rgb = BRAND_RGB
            run.underline = True
    return paragraph


# ---------------------------------------------------------------- document builder
@dataclass
class DocBuilder:
    title: str
    subtitle: str = ""
    doc_no: str = ""
    toc_levels: int = 3
    doc: Document = field(init=False)
    _headings: list = field(default_factory=list, init=False)
    _toc_anchor: object = field(default=None, init=False)
    fig_no: int = field(default=0, init=False)
    tbl_no: int = field(default=0, init=False)
    image_count: int = field(default=0, init=False)

    def __post_init__(self):
        self.doc = Document()
        self._setup_page()
        self._setup_styles()

    # ---------- setup
    def _setup_page(self):
        s = self.doc.sections[0]
        s.page_width = Cm(PAGE_W_CM)
        s.page_height = Cm(29.7)
        s.left_margin = s.right_margin = Cm(MARGIN_LR_CM)
        s.top_margin = Cm(2.4)
        s.bottom_margin = Cm(2.2)
        s.header_distance = Cm(1.1)
        s.footer_distance = Cm(1.0)
        s.different_first_page_header_footer = True
        cp = self.doc.core_properties
        cp.title = self.title
        cp.subject = f"{PROJECT} 프로젝트 문서"
        cp.author = ORG
        cp.keywords = "VisualKube, Kubernetes, 교육"
        cp.comments = f"버전 {VERSION} · {DATE}"
        # Word: refresh TOC/page fields when opened
        settings = self.doc.settings.element
        uf = OxmlElement("w:updateFields")
        uf.set(qn("w:val"), "true")
        settings.append(uf)
        # East Asian language for proofing/line breaking
        styles_el = self.doc.styles.element
        rpr_default = styles_el.find(qn("w:docDefaults")).find(qn("w:rPrDefault")).find(qn("w:rPr"))
        _set_east_asia(rpr_default)
        lang = rpr_default.find(qn("w:lang"))
        if lang is None:
            lang = OxmlElement("w:lang")
            rpr_default.append(lang)
        lang.set(qn("w:eastAsia"), "ko-KR")

    def _style(self, name, size, bold=False, color=None, before=0, after=6, keep=False, italic=False, line=None):
        st = self.doc.styles[name]
        st.font.name = FONT_LATIN
        _set_east_asia(st.element.get_or_add_rPr())
        st.font.size = Pt(size)
        st.font.bold = bold
        st.font.italic = italic
        if color is not None:
            st.font.color.rgb = color
        pf = st.paragraph_format
        pf.space_before = Pt(before)
        pf.space_after = Pt(after)
        if keep:
            pf.keep_with_next = True
        if line:
            pf.line_spacing = line
        return st

    def _setup_styles(self):
        self._style("Normal", 10.5, after=5, line=1.35, color=INK)
        self._style("Title", 26, bold=True, color=INK, after=8)
        h1 = self._style("Heading 1", 17, bold=True, color=BRAND_RGB, before=18, after=8, keep=True)
        self._style("Heading 2", 13.5, bold=True, color=INK, before=14, after=6, keep=True)
        self._style("Heading 3", 11.5, bold=True, color=RGBColor(0x1E, 0x3A, 0x8A), before=10, after=4, keep=True)
        self._style("Heading 4", 10.5, bold=True, color=MUTED, before=8, after=3, keep=True)
        self._style("Caption", 9, bold=False, color=MUTED, before=2, after=10)
        for n in ("List Bullet", "List Bullet 2", "List Number"):
            self._style(n, 10.5, after=2, line=1.3, color=INK)
        # H1 bottom rule
        p = OxmlElement("w:pBdr")
        b = OxmlElement("w:bottom")
        for k, v in (("val", "single"), ("sz", "8"), ("space", "4"), ("color", BRAND)):
            b.set(qn(f"w:{k}"), v)
        p.append(b)
        h1.element.get_or_add_pPr().append(p)
        for n in ("Heading 1", "Heading 2", "Heading 3", "Heading 4", "Title"):
            # no theme fonts overriding east asia
            rpr = self.doc.styles[n].element.get_or_add_rPr()
            rf = rpr.find(qn("w:rFonts"))
            for a in ("w:asciiTheme", "w:hAnsiTheme", "w:eastAsiaTheme", "w:cstheme"):
                if rf is not None and rf.get(qn(a)) is not None:
                    del rf.attrib[qn(a)]

    # ---------- front matter
    def cover(self, meta_rows=None, revisions=None):
        d = self.doc
        for _ in range(5):
            d.add_paragraph()
        p = d.add_paragraph()
        r = p.add_run(f"{PROJECT}")
        set_run_font(r)
        r.font.size = Pt(16)
        r.bold = True
        r.font.color.rgb = BRAND_RGB
        p = d.add_paragraph()
        r = p.add_run("그림으로 배우는 쿠버네티스")
        set_run_font(r)
        r.font.size = Pt(11)
        r.font.color.rgb = MUTED
        p = d.add_paragraph(style="Title")
        add_inline(p, self.title)
        para_border(p, sides=("bottom",), color=BRAND, size=18, space=8)
        if self.subtitle:
            p = d.add_paragraph()
            add_inline(p, self.subtitle, size=Pt(12), color=MUTED)
        for _ in range(6):
            d.add_paragraph()
        rows = [
            ("문서명", self.title),
            ("문서 번호", self.doc_no or "-"),
            ("프로젝트명", PROJECT),
            ("버전", VERSION),
            ("작성일", DATE),
            ("작성", ORG),
        ] + list(meta_rows or [])
        t = d.add_table(rows=len(rows), cols=2)
        t.alignment = WD_TABLE_ALIGNMENT.LEFT
        self._table_borders(t, color="C9D3E3")
        for i, (k, v) in enumerate(rows):
            c0, c1 = t.rows[i].cells
            self._cell_text(c0, k, bold=True, size=Pt(10), color=RGBColor(0xFF, 0xFF, 0xFF))
            self._cell_shade(c0, BRAND)
            self._cell_text(c1, v, size=Pt(10))
            c0.width, c1.width = Cm(3.6), Cm(9.0)
        self.page_break()
        # revision history
        self.heading_plain("개정 이력")
        revisions = revisions or [("1.0", DATE, "최초 작성 (프로젝트 완료 시점 기준 문서 일체)", ORG)]
        self.table(["버전", "일자", "변경 내용", "작성"], revisions, widths=[1.6, 2.6, 8.4, 3.4], caption=None)
        self.para("이 문서는 저장소의 실제 코드·콘텐츠에서 `scripts/docs/build_docs.py` 로 생성되었습니다. 비밀번호·JWT 서명 키 등 비밀값은 포함하지 않습니다.", size=Pt(9), color=MUTED)
        self.page_break()
        # TOC
        self.heading_plain("목차")
        self._toc_anchor = d.add_paragraph()
        self.page_break()
        self._header_footer()

    def _header_footer(self):
        s = self.doc.sections[0]
        hp = s.header.paragraphs[0]
        hp.text = ""
        r = hp.add_run(f"{PROJECT}  |  {self.title}")
        set_run_font(r)
        r.font.size = Pt(8.5)
        r.font.color.rgb = MUTED
        hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
        para_border(hp, sides=("bottom",), color="C9D3E3", size=4, space=2)
        fp = s.footer.paragraphs[0]
        fp.text = ""
        fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = fp.add_run(f"{self.title}  ·  ")
        set_run_font(r)
        r.font.size = Pt(8.5)
        r.font.color.rgb = MUTED
        add_field(fp, "PAGE", "1", font_size=Pt(8.5), color=MUTED)
        r = fp.add_run(" / ")
        set_run_font(r)
        r.font.size = Pt(8.5)
        r.font.color.rgb = MUTED
        add_field(fp, "NUMPAGES", "1", font_size=Pt(8.5), color=MUTED)

    def heading_plain(self, text):
        """Non-TOC heading for front matter."""
        p = self.doc.add_paragraph()
        r = p.add_run(text)
        set_run_font(r)
        r.bold = True
        r.font.size = Pt(17)
        r.font.color.rgb = BRAND_RGB
        para_border(p, sides=("bottom",), color=BRAND, size=8, space=4)
        p.paragraph_format.space_after = Pt(10)
        return p

    # ---------- body
    def h(self, text, level=1):
        level = max(1, min(level, 4))
        p = self.doc.add_paragraph(style=f"Heading {level}")
        add_inline(p, text)
        if level == 1 and self._headings and self._headings[-1][0] != "pb":
            pass
        self._headings.append((level, plain(text)))
        return p

    def para(self, text="", size=None, color=None, align=None, bold=False, italic=False, style=None, keep=False, space_after=None):
        p = self.doc.add_paragraph(style=style) if style else self.doc.add_paragraph()
        base = {}
        if bold:
            base["bold"] = True
        if italic:
            base["italic"] = True
        add_inline(p, text, size=size, color=color, base=base)
        if align == "center":
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if keep:
            _keep_with_next(p)
        if space_after is not None:
            p.paragraph_format.space_after = Pt(space_after)
        return p

    def bullets(self, items, level=1):
        for it in items:
            if isinstance(it, (list, tuple)):
                self.bullets(it, level + 1)
                continue
            self.bullet(it, level)

    def bullet(self, text, level=1):
        style = "List Bullet" if level <= 1 else "List Bullet 2"
        p = self.doc.add_paragraph(style=style)
        add_inline(p, text)
        return p

    def numbered(self, items, start=1, level=1, prefix_fmt="{n}."):
        for i, it in enumerate(items, start):
            self.num_item(prefix_fmt.format(n=i), it, level)

    def num_item(self, label, text, level=1):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        indent = 0.75 * level
        pf.left_indent = Cm(indent)
        pf.first_line_indent = Cm(-0.6)
        pf.space_after = Pt(2)
        r = p.add_run(f"{label}\t")
        set_run_font(r)
        r.bold = True
        r.font.color.rgb = BRAND_RGB
        pf.tab_stops.add_tab_stop(Cm(indent))
        add_inline(p, text)
        return p

    def kv(self, rows, widths=(4.0, 12.6), caption=None):
        return self.table(["항목", "내용"], rows, widths=list(widths), caption=caption)

    def table(self, headers, rows, widths=None, caption=None, font_size=9.5, header=True, code_cols=()):
        """widths in cm (sum ≈ 16.6)."""
        ncols = len(headers)
        if widths is None:
            widths = auto_widths(headers, rows)
        if caption:
            self.tbl_no += 1
            cp = self.doc.add_paragraph(style="Caption")
            cp.alignment = WD_ALIGN_PARAGRAPH.LEFT
            r = cp.add_run("표 ")
            set_run_font(r)
            r.bold = True
            add_field(cp, "SEQ 표 \\* ARABIC", str(self.tbl_no), bold=True)
            r = cp.add_run(". ")
            set_run_font(r)
            r.bold = True
            add_inline(cp, caption)
            _keep_with_next(cp)
            cp.paragraph_format.space_after = Pt(3)
        t = self.doc.add_table(rows=(1 if header else 0) + len(rows), cols=ncols)
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        t.autofit = False
        self._table_borders(t)
        self._fixed_layout(t, widths)
        ri = 0
        if header:
            hr = t.rows[0]
            self._repeat_header(hr)
            for j, htext in enumerate(headers):
                c = hr.cells[j]
                self._cell_text(c, htext, bold=True, size=Pt(font_size), color=RGBColor(0xFF, 0xFF, 0xFF))
                self._cell_shade(c, BRAND)
            ri = 1
        for i, row in enumerate(rows):
            tr = t.rows[ri + i]
            self._cant_split(tr)
            for j in range(ncols):
                val = row[j] if j < len(row) else ""
                c = tr.cells[j]
                if j in code_cols and val and "`" not in str(val):
                    val = f"`{val}`"
                self._cell_text(c, str(val), size=Pt(font_size))
                if i % 2 == 1:
                    self._cell_shade(c, "F5F8FE")
        for row in t.rows:
            for j, c in enumerate(row.cells):
                c.width = Cm(widths[j])
        sp = self.doc.add_paragraph()
        sp.paragraph_format.space_after = Pt(4)
        sp.paragraph_format.line_spacing = 0.8
        return t

    def figure(self, path, caption=None, width_in=None, raw_caption=False, max_h_in=MAX_FIG_H_IN):
        path = Path(path)
        with Image.open(path) as im:
            w, h = im.size
        width_in = width_in or CONTENT_W_IN
        if h / w * width_in > max_h_in:
            width_in = max_h_in * w / h
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.keep_with_next = True
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(2)
        p.add_run().add_picture(str(path), width=Inches(width_in))
        self.image_count += 1
        if caption is not None:
            self.caption(caption, raw=raw_caption)
        return p

    def caption(self, text, raw=False):
        cp = self.doc.add_paragraph(style="Caption")
        cp.alignment = WD_ALIGN_PARAGRAPH.CENTER
        if raw:
            add_inline(cp, text)
            return cp
        self.fig_no += 1
        r = cp.add_run("그림 ")
        set_run_font(r)
        r.bold = True
        add_field(cp, "SEQ 그림 \\* ARABIC", str(self.fig_no), bold=True)
        r = cp.add_run(". ")
        set_run_font(r)
        r.bold = True
        add_inline(cp, text)
        return cp

    def figures_side_by_side(self, items, caption=None, height_in=4.2):
        """items: [(path, label)] rendered in one borderless row with the same height."""
        t = self.doc.add_table(rows=2, cols=len(items))
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        total_w = CONTENT_W_IN
        ws = []
        for path, _ in items:
            with Image.open(path) as im:
                w, h = im.size
            ws.append(height_in * w / h)
        scale = min(1.0, (total_w - 0.2 * len(items)) / sum(ws))
        for j, (path, label) in enumerate(items):
            c = t.rows[0].cells[j]
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.add_run().add_picture(str(path), width=Inches(ws[j] * scale))
            self.image_count += 1
            c2 = t.rows[1].cells[j]
            self._cell_text(c2, label, size=Pt(8.5), color=MUTED, align="center")
        if caption:
            self.caption(caption)
        return t

    def code(self, text, lang=""):
        text = text.rstrip("\n").replace("\t", "    ")
        lines = text.split("\n") or [""]
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.space_before = Pt(4)
        pf.space_after = Pt(8)
        pf.line_spacing = 1.0
        pf.left_indent = Cm(0.15)
        pf.right_indent = Cm(0.15)
        para_shading(p, "F3F4F6")
        para_border(p, color="D5DAE3", size=4, space=5, left_size=18)
        # left border brand colored
        ppr = p._p.get_or_add_pPr()
        left = ppr.find(qn("w:pBdr")).find(qn("w:left"))
        left.set(qn("w:color"), "94A3B8")
        if lang:
            r = p.add_run(f"{lang}")
            set_run_font(r, MONO, FONT)
            r.font.size = Pt(7.5)
            r.font.color.rgb = RGBColor(0x94, 0xA3, 0xB8)
            r.add_break()
        for i, line in enumerate(lines):
            r = p.add_run(line if line else "")
            set_run_font(r, MONO, FONT)
            r.font.size = Pt(8.5)
            r.font.color.rgb = RGBColor(0x1F, 0x29, 0x37)
            if i < len(lines) - 1:
                r.add_break()
        return p

    def callout(self, kind, lines):
        kind = kind.upper()
        label, fill, color = CALLOUT.get(kind, CALLOUT["NOTE"])
        paras = []
        first = True
        blocks = _callout_blocks(lines)
        if not blocks:
            blocks = [""]
        for i, blk in enumerate(blocks):
            p = self.doc.add_paragraph()
            pf = p.paragraph_format
            pf.left_indent = Cm(0.35)
            pf.right_indent = Cm(0.2)
            pf.space_before = Pt(0)
            pf.space_after = Pt(0)
            para_shading(p, fill)
            para_border(p, sides=("left",), color=color, size=24, space=8)
            if first:
                r = p.add_run(f"{label}  ")
                set_run_font(r)
                r.bold = True
                r.font.color.rgb = RGBColor.from_string(color)
                first = False
            if blk.startswith("• "):
                pf.left_indent = Cm(0.8)
            add_inline(p, blk, size=Pt(10))
            paras.append(p)
        if paras:
            paras[0].paragraph_format.space_before = Pt(6)
            paras[-1].paragraph_format.space_after = Pt(8)
            for p in paras[:-1]:
                _keep_with_next(p)
        return paras

    def note(self, text, kind="NOTE"):
        return self.callout(kind, [text])

    def page_break(self):
        p = self.doc.add_paragraph()
        p.add_run().add_break(WD_BREAK.PAGE)
        p.paragraph_format.space_after = Pt(0)
        return p

    # ---------- table helpers
    def _cell_text(self, cell, text, bold=False, size=None, color=None, align=None):
        cell.text = ""
        parts = str(text).split("\n")
        p = cell.paragraphs[0]
        for k, part in enumerate(parts):
            if k:
                p = cell.add_paragraph()
            p.paragraph_format.space_after = Pt(0)
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.line_spacing = 1.15
            if align == "center":
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            add_inline(p, part, size=size, color=color, base={"bold": True} if bold else None)

    def _cell_shade(self, cell, fill):
        tcpr = cell._tc.get_or_add_tcPr()
        for old in tcpr.findall(qn("w:shd")):
            tcpr.remove(old)
        shade(tcpr, fill)

    def _table_borders(self, t, color="C3CCDA"):
        tblpr = t._tbl.tblPr
        b = OxmlElement("w:tblBorders")
        for s in ("top", "left", "bottom", "right", "insideH", "insideV"):
            e = OxmlElement(f"w:{s}")
            e.set(qn("w:val"), "single")
            e.set(qn("w:sz"), "4")
            e.set(qn("w:space"), "0")
            e.set(qn("w:color"), color)
            b.append(e)
        tblpr.append(b)
        mar = OxmlElement("w:tblCellMar")
        for s, v in (("top", 50), ("left", 90), ("bottom", 50), ("right", 90)):
            e = OxmlElement(f"w:{s}")
            e.set(qn("w:w"), str(v))
            e.set(qn("w:type"), "dxa")
            mar.append(e)
        tblpr.append(mar)

    def _fixed_layout(self, t, widths_cm):
        tblpr = t._tbl.tblPr
        lay = OxmlElement("w:tblLayout")
        lay.set(qn("w:type"), "fixed")
        tblpr.append(lay)
        tw = OxmlElement("w:tblW")
        tw.set(qn("w:w"), str(int(sum(widths_cm) / 2.54 * 1440)))
        tw.set(qn("w:type"), "dxa")
        for old in tblpr.findall(qn("w:tblW")):
            tblpr.remove(old)
        tblpr.append(tw)
        grid = t._tbl.tblGrid
        for gc, w in zip(grid.findall(qn("w:gridCol")), widths_cm):
            gc.set(qn("w:w"), str(int(w / 2.54 * 1440)))

    def _repeat_header(self, row):
        trpr = row._tr.get_or_add_trPr()
        e = OxmlElement("w:tblHeader")
        e.set(qn("w:val"), "true")
        trpr.append(e)
        self._cant_split(row)

    def _cant_split(self, row):
        trpr = row._tr.get_or_add_trPr()
        e = OxmlElement("w:cantSplit")
        e.set(qn("w:val"), "true")
        trpr.append(e)

    # ---------- finalize
    def _fill_toc(self):
        if self._toc_anchor is None:
            return
        anchor = self._toc_anchor
        entries = [(lv, t) for lv, t in self._headings if lv <= self.toc_levels]
        levels = self.toc_levels
        # first paragraph: begin + instr + separate
        def mkrun(p, text=None):
            r = p.add_run(text) if text is not None else p.add_run()
            set_run_font(r)
            return r

        r = mkrun(anchor)
        fc = OxmlElement("w:fldChar")
        fc.set(qn("w:fldCharType"), "begin")
        fc.set(qn("w:dirty"), "true")
        r._r.append(fc)
        r = mkrun(anchor)
        it = OxmlElement("w:instrText")
        it.set(qn("xml:space"), "preserve")
        it.text = f' TOC \\o "1-{levels}" \\h \\z \\u '
        r._r.append(it)
        r = mkrun(anchor)
        fc = OxmlElement("w:fldChar")
        fc.set(qn("w:fldCharType"), "separate")
        r._r.append(fc)
        # cached entries (shown until Word refreshes the field; page numbers appear after update)
        cur = anchor
        first = True
        for lv, text in entries:
            if first:
                p = anchor
                first = False
            else:
                p = _insert_paragraph_after(cur)
            pf = p.paragraph_format
            pf.left_indent = Cm(0.6 * (lv - 1))
            pf.space_after = Pt(1 if lv > 1 else 3)
            pf.space_before = Pt(4 if lv == 1 else 0)
            rr = mkrun(p, text)
            rr.font.size = Pt(10.5 if lv == 1 else 9.5)
            if lv == 1:
                rr.bold = True
            cur = p
        endp = cur if entries else anchor
        r = mkrun(endp)
        fc = OxmlElement("w:fldChar")
        fc.set(qn("w:fldCharType"), "end")
        r._r.append(fc)
        note = _insert_paragraph_after(endp)
        rn = mkrun(note, "※ 쪽 번호가 보이지 않으면 목차를 선택하고 F9(필드 업데이트)를 누르세요.")
        rn.font.size = Pt(8.5)
        rn.font.color.rgb = MUTED

    def save(self, path):
        self._fill_toc()
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        self.doc.save(str(path))
        return path


def _insert_paragraph_after(paragraph):
    from docx.text.paragraph import Paragraph

    new_p = OxmlElement("w:p")
    paragraph._p.addnext(new_p)
    return Paragraph(new_p, paragraph._parent)


def _callout_blocks(lines):
    """Groups callout body lines into paragraphs; list items become '• ' blocks."""
    blocks, cur = [], []
    for ln in lines:
        s = ln.strip()
        if not s:
            if cur:
                blocks.append(" ".join(cur))
                cur = []
            continue
        m = re.match(r"^([-*+]|\d+\.)\s+(.*)$", s)
        if m:
            if cur:
                blocks.append(" ".join(cur))
                cur = []
            mark = "• " if m.group(1) in "-*+" else f"{m.group(1)} "
            blocks.append(mark + m.group(2))
            continue
        cur.append(s)
    if cur:
        blocks.append(" ".join(cur))
    return blocks


def auto_widths(headers, rows, total=CONTENT_W_IN * 2.54, min_cm=1.6):
    n = len(headers)
    lens = []
    for j in range(n):
        vals = [plain(str(headers[j]))] + [plain(str(r[j])) if j < len(r) else "" for r in rows]
        # Korean glyphs are ~2x latin width
        def w(s):
            return sum(2 if ord(ch) > 0x2E80 else 1 for ch in s)
        lens.append(max(4, min(60, max(w(v) for v in vals))))
    s = sum(lens)
    raw = [max(min_cm, total * l / s) for l in lens]
    k = total / sum(raw)
    return [r * k for r in raw]
