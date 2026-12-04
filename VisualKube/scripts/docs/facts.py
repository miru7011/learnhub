"""저장소에서 사실(fact)을 읽어 오는 모듈. 문서 내용은 가능한 한 여기서 얻은 값으로 채운다."""
from __future__ import annotations

import json
import re
from functools import lru_cache
from pathlib import Path

from md2docx import split_frontmatter

ROOT = Path(__file__).resolve().parents[2]
CONTENT = ROOT / "content"
BUILD = ROOT / "scripts" / "docs" / "build"
PNG = BUILD / "png"
SHOTS = ROOT / "web" / "test-results" / "screens"


@lru_cache
def lessons():
    out = []
    for f in sorted((CONTENT / "lessons").glob("*.md")):
        fm, body = split_frontmatter(f.read_text(encoding="utf-8"))
        fm["file"] = f.name
        fm["body"] = body
        out.append(fm)
    out.sort(key=lambda l: l["step"])
    return out


@lru_cache
def guides():
    out = []
    for f in sorted((CONTENT / "guides").glob("*.md")):
        fm, body = split_frontmatter(f.read_text(encoding="utf-8"))
        fm["file"] = f.name
        fm["body"] = body
        out.append(fm)
    out.sort(key=lambda g: g.get("order", 99))
    return out


def guide(slug):
    return next(g for g in guides() if g["slug"] == slug)


def lesson_by_step(step):
    return next(l for l in lessons() if l["step"] == step)


@lru_cache
def diagrams():
    return sorted(p.name for p in (CONTENT / "diagrams").glob("*.svg"))


@lru_cache
def lab_files():
    base = CONTENT / "labs"
    return sorted(str(p.relative_to(base)).replace("\\", "/") for p in base.rglob("*.yaml"))


@lru_cache
def tracks():
    src = (ROOT / "web/src/lib/content/tracks.ts").read_text(encoding="utf-8")
    pat = re.compile(r'\{\s*id:\s*"(\w+)",\s*title:\s*"([^"]+)",\s*description:\s*"([^"]+)",\s*from:\s*(\d+),\s*to:\s*(\d+)\s*\}')
    return [dict(id=m[0], title=m[1], description=m[2], frm=int(m[3]), to=int(m[4])) for m in pat.findall(src)]


def _pkg(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def installed_version(pkg_dir: str, name: str):
    p = ROOT / pkg_dir / "node_modules" / name / "package.json"
    if p.exists():
        try:
            return json.loads(p.read_text(encoding="utf-8")).get("version", "")
        except Exception:
            return ""
    return ""


@lru_cache
def packages():
    return {"root": _pkg("package.json"), "server": _pkg("server/package.json"), "web": _pkg("web/package.json"), "content": _pkg("content/package.json")}


def dep_rows(which: str, names=None):
    pk = packages()[which]
    deps = {**pk.get("dependencies", {}), **{k: v for k, v in pk.get("devDependencies", {}).items()}}
    names = names or list(deps)
    rows = []
    for n in names:
        if n not in deps:
            continue
        kind = "dependencies" if n in pk.get("dependencies", {}) else "devDependencies"
        rows.append((n, deps[n], installed_version(which if which != "root" else ".", n) or "-", kind))
    return rows


@lru_cache
def sql_tables():
    """Parses 001_init.sql → {table: {columns:[(name,type,constraints)], indexes:[...]}}."""
    sql = (ROOT / "server/src/db/migrations/001_init.sql").read_text(encoding="utf-8")
    tables = {}
    for m in re.finditer(r"CREATE TABLE IF NOT EXISTS (\w+) \((.*?)\n\);", sql, re.S):
        name, body = m.group(1), m.group(2)
        cols, checks = [], []
        for raw in body.split("\n"):
            line = raw.strip().rstrip(",")
            if not line:
                continue
            if line.startswith("PRIMARY KEY"):
                checks.append(line)
                continue
            if line.startswith("CHECK"):
                checks.append(line)
                continue
            cm = re.match(r"(\w+)\s+([A-Z]+(?:\(\d+\))?(?:\[\])?)\s*(.*)$", line)
            if cm:
                cols.append((cm.group(1), cm.group(2), re.sub(r"\s+", " ", cm.group(3)).strip()))
        tables[name] = {"columns": cols, "table_constraints": checks, "indexes": []}
    for m in re.finditer(r"CREATE INDEX IF NOT EXISTS (\w+) ON (\w+)(?: USING (\w+))? \(([^;]*?)\)( WHERE [^;]+)?;", sql):
        idx, tbl, using, cols, where = m.groups()
        if tbl in tables:
            tables[tbl]["indexes"].append((idx, (using or "btree").lower(), cols.strip(), (where or "").replace(" WHERE ", "").strip()))
    fk = re.search(r"ADD CONSTRAINT (\w+)\s+FOREIGN KEY \((\w+)\) REFERENCES (\w+) \((\w+)\) ON DELETE (SET NULL|CASCADE)", sql)
    if fk:
        tables["vk_questions"]["table_constraints"].append(
            f"{fk.group(1)}: FOREIGN KEY ({fk.group(2)}) REFERENCES {fk.group(3)}({fk.group(4)}) ON DELETE {fk.group(5)}"
        )
    return tables


@lru_cache
def error_codes():
    src = (ROOT / "server/src/errors.ts").read_text(encoding="utf-8")
    block = re.search(r"const STATUS[^{]*\{(.*?)\};", src, re.S).group(1)
    return [(k, int(v)) for k, v in re.findall(r"(\w+):\s*(\d+)", block)]


def vitest_results(which):
    p = BUILD / f"vitest-{which}.json"
    if not p.exists():
        return None
    d = json.loads(p.read_text(encoding="utf-8"))
    files = []
    for tf in d["testResults"]:
        name = Path(tf["name"]).name
        cases = [(" > ".join(a.get("ancestorTitles", [])), a["title"], a["status"]) for a in tf["assertionResults"]]
        files.append((name, cases))
    return {"total": d["numTotalTests"], "passed": d["numPassedTests"], "failed": d["numFailedTests"], "files": files}


def content_validation():
    p = BUILD / "content-validate.json"
    if not p.exists():
        return None
    return json.loads(p.read_text(encoding="utf-8"))


def spec_cases(path):
    """Extracts describe/it/test titles from a test file (static parse)."""
    src = (ROOT / path).read_text(encoding="utf-8")
    out = []
    suite = ""
    for line in src.split("\n"):
        s = line.strip()
        m = re.match(r"""(?:test\.)?describe\(\s*(["'`])(.+?)\1""", s)
        if m:
            suite = m.group(2)
            continue
        m = re.match(r"""(?:it|test)(?:\.\w+\([^)]*\))?\(\s*(["'`])(.+?)\1""", s)
        if m and not s.startswith("test.skip(") and not s.startswith("test.setTimeout") and not s.startswith("test.beforeAll"):
            out.append((suite, m.group(2)))
    return out


def env_keys(path):
    p = ROOT / path
    if not p.exists():
        return []
    keys = []
    for line in p.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\s*#?\s*([A-Z][A-Z0-9_]+)=", line)
        if m:
            keys.append(m.group(1))
    return keys


def secrets_from_env():
    """Returns secret values from server/.env for leak checks only. Never print them."""
    p = ROOT / "server/.env"
    vals = []
    if not p.exists():
        return vals
    for line in p.read_text(encoding="utf-8").splitlines():
        m = re.match(r"^\s*(PGPASSWORD|JWT_SECRET)\s*=\s*(.*)$", line)
        if m:
            v = m.group(2).strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
                v = v[1:-1]
            if v and v != "CHANGE_ME":
                vals.append(v)
    return vals


def secret_from_request_doc():
    """The request document contains the original DB password line; extract it for leak checks only."""
    p = ROOT / "docs/개발요청서.md"
    if not p.exists():
        return []
    m = re.search(r"^Password:\s*(.+?)\s*$", p.read_text(encoding="utf-8"), re.M)
    return [m.group(1)] if m else []
