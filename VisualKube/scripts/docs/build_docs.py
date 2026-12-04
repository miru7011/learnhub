"""VisualKube 프로젝트 문서(Word) 일괄 생성기.

사용:
  python scripts/docs/build_docs.py              # 12개 문서 전부 생성 → docs/*.docx
  python scripts/docs/build_docs.py --only 10,11 # 일부만
  python scripts/docs/build_docs.py --run-tests  # 테스트를 다시 실행해 결과(JSON)를 갱신한 뒤 생성

단계: ① SVG → PNG 렌더(Playwright Chromium, web/node_modules) ② 스크린샷 크롭 ③ 문서 생성.
로그는 한 줄 JSON(구조화 로그)으로 출력한다.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import facts  # noqa: E402
from PIL import Image  # noqa: E402

OUT = facts.ROOT / "docs"
ASSETS = HERE / "assets"
SHOT_OUT = facts.BUILD / "shots"


def log(event, **kw):
    print(json.dumps({"event": event, **kw}, ensure_ascii=False), flush=True)


def render_svgs():
    svgs = [str(p) for p in sorted((facts.CONTENT / "diagrams").glob("*.svg"))] + [str(p) for p in sorted(ASSETS.glob("*.svg"))]
    t = time.time()
    r = subprocess.run(["node", str(HERE / "render_svgs.mjs"), str(facts.PNG), *svgs], capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        log("render_svgs_failed", stderr=r.stderr[-2000:], stdout=r.stdout[-2000:])
        raise SystemExit(1)
    log("render_svgs_done", svgs=len(svgs), ms=int((time.time() - t) * 1000), detail=r.stdout.strip())
    missing = [s for s in svgs if not (facts.PNG / (Path(s).stem + ".png")).exists()]
    assert not missing, f"PNG 누락: {missing}"


def crop_screenshots():
    """Tall full-page screenshots are cropped to the first screenful(s) for print."""
    SHOT_OUT.mkdir(parents=True, exist_ok=True)
    n = 0
    for p in sorted(facts.SHOTS.glob("*.png")):
        w, h = Image.open(p).size
        max_h = int(w * (2.2 if w < 500 else 1.25 if w < 1000 else 0.9))
        dst = SHOT_OUT / p.name
        if dst.exists() and dst.stat().st_mtime >= p.stat().st_mtime:
            continue
        with Image.open(p) as im:
            im = im.convert("RGB")
            if h > max_h:
                im = im.crop((0, 0, w, max_h))
            im.save(dst, optimize=True)
        n += 1
    log("crop_screenshots_done", updated=n, total=len(list(SHOT_OUT.glob("*.png"))))


def run_tests():
    B = facts.BUILD
    for name, cwd in (("server", "server"), ("web", "web")):
        r = subprocess.run(f'npx vitest run --reporter=json --outputFile="{B / f"vitest-{name}.json"}"', cwd=facts.ROOT / cwd, shell=True, capture_output=True, text=True, encoding="utf-8")
        log("tests_run", suite=name, exit=r.returncode)
    r = subprocess.run("node scripts/validate-content.mjs --json", cwd=facts.CONTENT, shell=True, capture_output=True, text=True, encoding="utf-8")
    (B / "content-validate.json").write_text(r.stdout, encoding="utf-8")
    log("tests_run", suite="content", exit=r.returncode)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="")
    ap.add_argument("--run-tests", action="store_true")
    a = ap.parse_args()
    only = {int(x) for x in a.only.split(",") if x.strip()}

    facts.BUILD.mkdir(parents=True, exist_ok=True)
    if a.run_tests:
        run_tests()
    render_svgs()
    crop_screenshots()

    import docs_content
    import docs_project

    builders = {
        1: ("01_프로젝트수행계획서.docx", docs_project.build_01),
        2: ("02_요구사항정의서.docx", docs_project.build_02),
        3: ("03_시스템설계서.docx", docs_project.build_03),
        4: ("04_데이터베이스설계서.docx", docs_project.build_04),
        5: ("05_API명세서.docx", docs_project.build_05),
        6: ("06_화면설계서.docx", docs_project.build_06),
        7: ("07_테스트계획및결과보고서.docx", docs_project.build_07),
        8: ("08_설치및운영매뉴얼.docx", docs_project.build_08),
        9: ("09_사용자매뉴얼.docx", docs_project.build_09),
        10: ("10_쿠버네티스교육교안.docx", docs_content.build_10),
        11: ("11_쿠버네티스운영가이드.docx", docs_content.build_11),
        12: ("12_부록_용어집및FAQ.docx", docs_content.build_12),
    }
    failed = []
    for no, (fname, fn) in builders.items():
        if only and no not in only:
            continue
        t = time.time()
        try:
            b, stats = fn(OUT / fname)
            log("doc_built", file=fname, images=b.image_count, figures=b.fig_no, tables_captioned=b.tbl_no,
                headings=len(b._headings), stats=stats, kb=round((OUT / fname).stat().st_size / 1024), ms=int((time.time() - t) * 1000))
        except Exception as e:  # keep building the others, report at the end
            import traceback

            failed.append(fname)
            log("doc_failed", file=fname, error=repr(e), trace=traceback.format_exc()[-1500:])
    if failed:
        log("build_failed", failed=failed)
        raise SystemExit(1)
    log("build_done", out=str(OUT.relative_to(facts.ROOT)))


if __name__ == "__main__":
    main()
