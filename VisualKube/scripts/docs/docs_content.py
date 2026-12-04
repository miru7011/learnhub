"""10 교안 · 11 운영가이드 · 12 부록(용어집·FAQ·로드맵) — content/ 마크다운을 그대로 변환한다."""
from __future__ import annotations

import re
from pathlib import Path

import facts
from docxkit import DocBuilder, MUTED
from md2docx import MarkdownRenderer

CIRCLED = "①②③④⑤⑥⑦⑧"


def resolve_image(src: str):
    name = Path(src).name
    if name.lower().endswith(".svg"):
        return facts.PNG / (name[:-4] + ".png")
    p = facts.CONTENT / src.lstrip("/")
    return p if p.exists() else None


def _lesson_header(b: DocBuilder, l, level=1, title_prefix=None):
    title = title_prefix or f"Step {l['step']}. {l['title']}"
    b.h(title, level)
    b.para(l.get("subtitle", ""), italic=True, color=MUTED)
    tags = ", ".join(f"`{t}`" for t in l.get("tags", []))
    b.table(["난이도", "소요 시간", "퀴즈", "태그"], [[l.get("level", ""), l.get("duration", ""), f"{len(l.get('quiz', []))}문항", tags]],
            widths=[2.2, 2.4, 1.8, 10.2], font_size=9)


def _objectives(b: DocBuilder, l, level=2):
    b.h("학습 목표", level)
    for i, o in enumerate(l.get("objectives", []), 1):
        b.num_item(f"{i}.", o)


def _hero(b: DocBuilder, l):
    png = resolve_image(l["diagram"])
    if png and png.exists():
        cap = l.get("diagramCaption") or l.get("diagramAlt") or l["diagram"]
        b.figure(png, cap, raw_caption=cap.strip().startswith("그림"))
        b.para(f"그림 설명: {l.get('diagramAlt', '')}", size=None, color=MUTED, italic=True)
    else:
        b.para(f"[대표 다이어그램 누락: {l['diagram']}]", italic=True)


def _render(b, md, stats, offset=0, skip=()):
    MarkdownRenderer(b, resolve_image, heading_offset=offset, skip_images=skip, stats=stats).render(md)


# ------------------------------------------------------------------ 10 교안
def build_10(out: Path):
    ls = facts.lessons()
    b = DocBuilder("쿠버네티스 교육 교안", f"서버 기초부터 실무 운영까지 — Step 0~{ls[-1]['step']} 전체 교안", doc_no="VK-DOC-10", toc_levels=2)
    b.cover(meta_rows=[("원천", f"content/lessons/*.md ({len(ls)}개) · content/diagrams/*.svg")])
    stats = {}

    b.h("교안 안내", 1)
    b.para("이 교안은 VisualKube 학습 사이트의 강의 원문(`content/lessons`)을 인쇄·오프라인 강의용으로 옮긴 것입니다. "
           "각 Step은 **학습 목표 → 대표 다이어그램 → 핵심 개념 → 비유로 이해하기 → 실습 → 자주 하는 실수 → 정리** 순서로 구성됩니다. "
           "확인 퀴즈와 정답·해설은 강의 흐름을 끊지 않도록 **부록 A**에 모았습니다.")
    b.h("대상과 진행 방식", 2)
    b.bullets([
        "대상: 초급~중급 개발자, 서버·컨테이너 기초부터 쿠버네티스 운영까지 단계적으로 익히려는 학습자",
        "실습 환경: 로컬 kind(Kubernetes IN Docker) 클러스터 — Step 0에서 준비",
        "실습 매니페스트 원본: `content/labs/stepNN/*.yaml` (부록 B 목록 참고)",
        "총 학습 시간: " + _total_duration(ls),
    ])
    b.h("트랙 구성", 2)
    rows = []
    for t in facts.tracks():
        steps = [l for l in ls if t["frm"] <= l["step"] <= t["to"]]
        rows.append([t["title"], f"Step {t['frm']}–{t['to']}", t["description"], ", ".join(str(l["step"]) for l in steps)])
    b.table(["트랙", "범위", "설명", "포함 Step"], rows, widths=[2.4, 2.8, 7.8, 3.6], caption="학습 트랙 (web/src/lib/content/tracks.ts 기준)")
    b.h("강의 목록", 2)
    b.table(["Step", "제목", "부제", "난이도", "시간"],
            [[str(l["step"]), l["title"], l.get("subtitle", ""), l.get("level", ""), l.get("duration", "")] for l in ls],
            widths=[1.2, 4.6, 7.4, 1.6, 1.8], font_size=8.5, caption="전체 강의 목록")
    b.h("표기 규칙", 2)
    b.table(["표기", "의미"], [
        ["고정폭 회색 상자", "그대로 입력하는 명령·YAML·Dockerfile 코드 블록 (왼쪽 위 작은 글씨는 언어)"],
        ["`인라인 코드`", "명령어, 리소스 이름, 필드 이름"],
        ["참고 / 팁 / 주의 상자", "원문의 `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]` 콜아웃"],
        ["☐ 항목", "스스로 확인하는 체크리스트"],
    ], widths=[4.2, 12.4])
    b.page_break()

    for l in ls:
        _lesson_header(b, l)
        _objectives(b, l)
        b.h("대표 다이어그램", 2)
        _hero(b, l)
        _render(b, l["body"], stats, skip={l["diagram"]})
        b.page_break()

    # appendix A — quiz
    b.h("부록 A. 확인 퀴즈와 정답·해설", 1)
    b.para("각 Step의 확인 퀴즈입니다. 먼저 문제를 풀고 아래 음영 상자의 정답과 해설로 확인하세요. 웹 사이트에서는 강의 하단의 퀴즈로 같은 문항을 풀 수 있으며, 로그인하면 결과가 저장됩니다.")
    for l in ls:
        b.h(f"Step {l['step']}. {l['title']}", 2)
        for qi, q in enumerate(l.get("quiz", []), 1):
            b.para(f"**Q{qi}. {q['question']}**", keep=True, space_after=2)
            for oi, opt in enumerate(q["options"]):
                p = b.num_item(CIRCLED[oi], opt, level=1)
                p.paragraph_format.keep_with_next = True
            ans = q["answer"]
            b.callout("TIP", [f"**정답 {CIRCLED[ans]}** {q['options'][ans]}", "", q.get("explanation", "")])
            stats["quiz"] = stats.get("quiz", 0) + 1
    b.page_break()
    b.h("부록 B. 실습 파일 목록", 1)
    b.para("본문 YAML 블록과 동기화된 실습 매니페스트 원본입니다(`content/labs`). 콘텐츠 검증 하네스(`npm run validate`)가 본문과 파일 내용이 일치하는지 검사합니다.")
    labs = facts.lab_files()
    b.table(["Step", "파일"], [[p.split("/")[0], p] for p in labs], widths=[2.4, 14.2], font_size=9, code_cols=(1,), caption=f"실습 파일 {len(labs)}개")
    b.save(out)
    return b, stats


def _total_duration(ls):
    total = 0
    for l in ls:
        m = re.match(r"(\d+)", str(l.get("duration", "")))
        if m:
            total += int(m.group(1))
    return f"약 {total}분 (약 {total / 60:.1f}시간, {len(ls)}개 Step)"


# ------------------------------------------------------------------ 11 운영가이드
OPS_RENAME = {
    "핵심 개념": "운영 방법과 핵심 개념",
    "실습": "실무 절차",
    "자주 하는 실수": "자주 하는 실수와 예방",
    "정리": "요약",
}


def _rename_sections(md):
    def rep(m):
        t = m.group(1).strip()
        return f"## {OPS_RENAME.get(t, t)}"
    return re.sub(r"^## (.+)$", rep, md, flags=re.M)


def build_11(out: Path):
    b = DocBuilder("쿠버네티스 운영 가이드", "운영 아키텍처 · Day-2 운영 · kubectl 실전 · 장애 대처 · 모니터링", doc_no="VK-DOC-11", toc_levels=2)
    b.cover(meta_rows=[("원천", "content/lessons Step 11~15, guides(operations-checklist, ops-command-reference, kubectl-cheatsheet)")])
    stats = {}
    chapters = [
        ("lesson", 11, "운영 조직과 클러스터 아키텍처"),
        ("lesson", 12, "Day-2 운영: 장애·백업/DR·업그레이드·비용·보안"),
        ("lesson", 13, "운영 현장의 kubectl 실전"),
        ("guide", "ops-command-reference", "상황별 운영 명령 레퍼런스"),
        ("guide", "kubectl-cheatsheet", "kubectl 치트시트"),
        ("lesson", 14, "장애 대처 요령"),
        ("lesson", 15, "모니터링 심화"),
        ("guide", "operations-checklist", "운영 점검 체크리스트"),
    ]
    b.h("1. 운영 가이드 개요", 1)
    b.para("이 가이드는 VisualKube 강좌의 **실무 운영 트랙(Step 11~15)**과 운영 부록을 실제 운영 업무 순서에 맞춰 재구성한 문서입니다. "
           "운영 아키텍처를 먼저 이해하고(2~3장), 매일 쓰는 kubectl 명령을 익힌 뒤(4~6장), 장애 대처(7장)와 모니터링(8장)을 거쳐 "
           "정기 점검 체크리스트(9장)로 운영 습관을 정착시키는 흐름입니다.")
    rows = []
    for i, (kind, key, title) in enumerate(chapters, 2):
        src = f"Step {key} ({facts.lesson_by_step(key)['file']})" if kind == "lesson" else f"부록 ({facts.guide(key)['file']})"
        rows.append([f"{i}장", title, src])
    b.table(["장", "제목", "원천"], rows, widths=[1.4, 8.4, 6.8], caption="운영 가이드 구성")
    b.h("이 가이드를 쓰는 방법", 2)
    b.bullets([
        "**처음 운영을 맡았다면**: 2~3장의 아키텍처·Day-2 개념을 먼저 읽고 9장 체크리스트를 팀 상황에 맞게 고칩니다.",
        "**장애 상황이라면**: 7장의 증상별 진단 흐름과 5장의 상황별 명령을 바로 찾아 씁니다.",
        "**모니터링을 설계한다면**: 8장의 골든 시그널·USE/RED·알림 규칙을 기준으로 대시보드와 알림을 정리합니다.",
        "각 장의 '실무 절차'는 kind 실습 클러스터에서 그대로 재현할 수 있도록 작성되어 있습니다. 운영 클러스터에서는 **컨텍스트(`kubectl config current-context`)를 반드시 먼저 확인**하세요.",
    ])
    b.note("운영 클러스터에 대한 변경 명령(`delete`, `drain`, `rollout undo`, `scale`)은 변경 관리 절차와 승인 기준을 따르고, 실행 전 대상 네임스페이스·컨텍스트를 확인하세요.", "WARNING")
    b.page_break()

    for i, (kind, key, title) in enumerate(chapters, 2):
        if kind == "lesson":
            l = facts.lesson_by_step(key)
            b.h(f"{i}. {title}", 1)
            b.para(f"원천: Step {l['step']} 「{l['title']}」 — {l.get('subtitle', '')}", color=MUTED, italic=True)
            b.callout("NOTE", ["**이 장의 목표**"] + [f"- {o}" for o in l.get("objectives", [])])
            _hero(b, l)
            _render(b, _rename_sections(l["body"]), stats, skip={l["diagram"]})
        else:
            g = facts.guide(key)
            b.h(f"{i}. {title}", 1)
            b.para(g.get("description", ""), color=MUTED, italic=True)
            _render(b, g["body"], stats)
        b.page_break()
    b.h("부록. 운영 다이어그램 색인", 1)
    used = []
    for _, key, _t in [c for c in chapters if c[0] == "lesson"]:
        l = facts.lesson_by_step(key)
        names = [l["diagram"]] + re.findall(r"!\[[^\]]*\]\(/diagrams/([^)]+)\)", l["body"])
        for n in dict.fromkeys(names):
            used.append([f"Step {key}", n])
    b.table(["출처", "다이어그램 파일 (content/diagrams)"], used, widths=[2.6, 14.0], font_size=9, code_cols=(1,))
    b.save(out)
    return b, stats


# ------------------------------------------------------------------ 12 부록
def build_12(out: Path):
    b = DocBuilder("부록 — 용어집 및 FAQ", "쿠버네티스 용어집 · 자주 묻는 질문 · 학습 로드맵과 자격증 연계", doc_no="VK-DOC-12", toc_levels=2)
    b.cover(meta_rows=[("원천", "content/guides/glossary.md, faq.md, learning-roadmap.md")])
    stats = {}
    b.h("부록 안내", 1)
    b.para("강좌 전체에서 쓰는 용어, 수강생이 자주 묻는 질문, 역할별 학습 경로를 한 권에 모았습니다. 용어 옆 괄호 안의 숫자는 그 용어를 자세히 다루는 강좌 Step입니다.")
    rows = []
    for slug in ("glossary", "faq", "learning-roadmap"):
        g = facts.guide(slug)
        rows.append([g["title"], g.get("description", ""), g["file"]])
    b.table(["장", "설명", "원천 파일"], rows, widths=[4.2, 8.8, 3.6])
    b.page_break()
    for n, slug in enumerate(("glossary", "faq", "learning-roadmap"), 1):
        g = facts.guide(slug)
        b.h(f"{n}. {g['title']}", 1)
        b.para(g.get("description", ""), color=MUTED, italic=True)
        _render(b, g["body"], stats)
        b.page_break()
    b.h("4. 강좌 Step 빠른 참조", 1)
    b.table(["Step", "제목", "주요 태그"], [[str(l["step"]), l["title"], ", ".join(l.get("tags", []))] for l in facts.lessons()],
            widths=[1.4, 6.6, 8.6], font_size=9)
    b.save(out)
    return b, stats
