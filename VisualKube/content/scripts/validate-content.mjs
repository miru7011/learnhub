#!/usr/bin/env node
/**
 * VisualKube 콘텐츠 검증 하네스
 *
 * docs/설계서.md §3(콘텐츠 규격)을 기계적으로 검사한다.
 *   - lessons/NN-slug.md : frontmatter 스키마, H2 섹션 순서, 코드 블록, 이미지, 콜아웃
 *   - ```yaml 블록과 labs/**\/*.yaml : js-yaml 파싱(멀티 문서), apiVersion/kind/metadata.name, deprecated API 금지
 *   - "# 실습 파일: labs/stepNN/x.yaml" 헤더가 붙은 본문 블록 ↔ labs 파일 내용 일치
 *   - diagrams/*.svg : XML well-formed(태그 균형), 단일 <svg> 루트, viewBox(16:9), <title>/<desc>, 흰 배경 rect
 *   - guides/*.md : slug/title/description/order
 *
 * 사용법:
 *   node scripts/validate-content.mjs          # 사람이 읽는 리포트
 *   node scripts/validate-content.mjs --json   # 구조화된 JSON 리포트
 *   node scripts/validate-content.mjs --root <dir>  # 다른 content 루트 검사(하네스 자가 테스트용)
 * 종료 코드: 오류 0건이면 0, 아니면 1
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';
import yaml from 'js-yaml';

// ───────────────────────────── 설정(계약) ─────────────────────────────
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const JSON_MODE = args.includes('--json');
const rootIdx = args.indexOf('--root');
const ROOT = rootIdx >= 0 ? path.resolve(args[rootIdx + 1]) : path.resolve(__dirname, '..');

const DIRS = {
  lessons: path.join(ROOT, 'lessons'),
  guides: path.join(ROOT, 'guides'),
  diagrams: path.join(ROOT, 'diagrams'),
  labs: path.join(ROOT, 'labs'),
};

export const CONTRACT = {
  minLessons: 11, // 단계 수는 고정하지 않는다(설계서 §3) — 0부터 연속된 번호만 요구
  h2Order: ['핵심 개념', '비유로 이해하기', '실습', '자주 하는 실수', '정리'],
  levels: ['초급', '중급', '고급'],
  objectives: 3,
  quizMin: 4,
  quizMax: 6,
  options: 4,
  minBodyChars: 2500,
  codeLangs: ['yaml', 'bash', 'dockerfile', 'text'],
  callouts: ['NOTE', 'TIP', 'WARNING'],
  minDiagrams: 40,
  minGlossaryTerms: 40,
  requiredGuides: ['kubectl-cheatsheet', 'glossary', 'faq', 'learning-roadmap', 'operations-checklist', 'ops-command-reference'],
  // 쿠버네티스 리소스가 아닌 YAML(kind 클러스터 설정, Helm values, CI 워크플로 등)은
  // 첫 주석 줄들에 아래 표식을 넣어 apiVersion/kind/metadata.name 검사에서 제외한다(파싱·deprecated 검사는 유지).
  nonK8sMarker: '쿠버네티스 리소스 아님',
  labHeader: /^#\s*실습 파일:\s*(labs\/step\d{2}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.ya?ml)\s*$/,
};

// 제거되었거나 deprecated된 apiVersion (최신 안정 API만 허용)
const DEPRECATED_API = [
  /^extensions\/v1beta1$/,
  /^apps\/v1beta[12]$/,
  /^autoscaling\/v2beta[12]$/,
  /^policy\/v1beta1$/,
  /^batch\/v1beta1$/,
  /^networking\.k8s\.io\/v1beta1$/,
  /^rbac\.authorization\.k8s\.io\/v1(alpha1|beta1)$/,
  /^storage\.k8s\.io\/v1(alpha1|beta1)$/,
  /^admissionregistration\.k8s\.io\/v1beta1$/,
  /^apiextensions\.k8s\.io\/v1beta1$/,
  /^apiregistration\.k8s\.io\/v1beta1$/,
  /^certificates\.k8s\.io\/v1beta1$/,
  /^coordination\.k8s\.io\/v1beta1$/,
  /^discovery\.k8s\.io\/v1beta1$/,
  /^events\.k8s\.io\/v1beta1$/,
  /^flowcontrol\.apiserver\.k8s\.io\/v1beta[123]$/,
  /^node\.k8s\.io\/v1beta1$/,
  /^scheduling\.k8s\.io\/v1beta1$/,
  /^gateway\.networking\.k8s\.io\/v1(alpha2|beta1)$/,
];

// ───────────────────────────── 리포트 수집기 ─────────────────────────────
const report = { root: ROOT, checks: {}, errors: [], warnings: [], stats: {} };
function err(scope, file, message) {
  report.errors.push({ scope, file: rel(file), message });
}
function warn(scope, file, message) {
  report.warnings.push({ scope, file: rel(file), message });
}
function pass(scope) {
  report.checks[scope] = (report.checks[scope] || 0) + 1;
}
function rel(p) {
  return p ? path.relative(ROOT, p).split(path.sep).join('/') : '-';
}
function listFiles(dir, re) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isFile() && re.test(d.name))
    .map((d) => path.join(dir, d.name))
    .sort();
}
function walk(dir, re) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) out.push(...walk(p, re));
    else if (re.test(d.name)) out.push(p);
  }
  return out.sort();
}
const read = (p) => fs.readFileSync(p, 'utf8').replace(/^﻿/, '');
const normEol = (s) => s.replace(/\r\n/g, '\n');
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;

// ───────────────────────────── 마크다운 유틸 ─────────────────────────────
/** 펜스 코드 블록 추출 + 펜스 밖 텍스트 반환 */
export function parseFences(body) {
  const lines = normEol(body).split('\n');
  const blocks = [];
  const outside = [];
  let cur = null;
  lines.forEach((line, i) => {
    const m = line.match(/^(\s*)(`{3,}|~{3,})\s*([^\s`]*)\s*$/);
    if (!cur && m) {
      cur = { fence: m[2], lang: m[3] || '', startLine: i + 1, lines: [] };
      return;
    }
    if (cur && m && m[2].startsWith(cur.fence[0]) && m[2].length >= cur.fence.length && !m[3]) {
      blocks.push({ ...cur, content: cur.lines.join('\n') });
      cur = null;
      return;
    }
    if (cur) cur.lines.push(line);
    else outside.push(line);
  });
  return { blocks, outside: outside.join('\n'), unclosed: cur ? cur.startLine : null };
}

// ───────────────────────────── YAML 검사 ─────────────────────────────
function checkYamlText(text, file, where) {
  const scope = 'yaml';
  let docs;
  try {
    docs = yaml.loadAll(text);
  } catch (e) {
    err(scope, file, `${where}: YAML 파싱 실패 — ${e.reason || e.message}`);
    return;
  }
  const head = normEol(text)
    .split('\n')
    .filter((l) => l.trim().startsWith('#'))
    .slice(0, 5)
    .join('\n');
  const nonK8s = head.includes(CONTRACT.nonK8sMarker);
  const real = docs.filter((d) => d !== null && d !== undefined);
  if (real.length === 0) {
    err(scope, file, `${where}: 비어 있는 YAML`);
    return;
  }
  real.forEach((doc, idx) => {
    const tag = real.length > 1 ? `${where} [문서 ${idx + 1}]` : where;
    if (typeof doc !== 'object' || Array.isArray(doc)) {
      if (!nonK8s) err(scope, file, `${tag}: 최상위가 매핑(object)이 아님`);
      return;
    }
    if (typeof doc.apiVersion === 'string') {
      if (DEPRECATED_API.some((re) => re.test(doc.apiVersion))) {
        err(scope, file, `${tag}: deprecated/제거된 apiVersion "${doc.apiVersion}"`);
      }
    }
    if (nonK8s) {
      report.stats.nonK8sYaml = (report.stats.nonK8sYaml || 0) + 1;
      pass(scope);
      return;
    }
    const missing = [];
    if (!isNonEmptyString(doc.apiVersion)) missing.push('apiVersion');
    if (!isNonEmptyString(doc.kind)) missing.push('kind');
    if (!doc.metadata || !isNonEmptyString(doc.metadata.name)) missing.push('metadata.name');
    if (missing.length) err(scope, file, `${tag}: 필수 필드 누락 — ${missing.join(', ')}`);
    else pass(scope);
    report.stats.k8sYamlDocs = (report.stats.k8sYamlDocs || 0) + 1;
  });
}

// ───────────────────────────── 강의 검사 ─────────────────────────────
const labRefs = new Map(); // labs 상대경로 -> [강의 파일]
function checkLessons() {
  const scope = 'lesson';
  const files = listFiles(DIRS.lessons, /\.md$/);
  report.stats.lessons = files.length;
  if (files.length < CONTRACT.minLessons) {
    err(scope, DIRS.lessons, `강의 파일 수 ${files.length}개 — 최소 ${CONTRACT.minLessons}개 필요`);
  }
  const seenSlugs = new Map();
  const seenSteps = new Set();
  const bodyChars = {};

  for (const file of files) {
    const name = path.basename(file);
    const fm = name.match(/^(\d{2})-([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/);
    if (!fm) {
      err(scope, file, '파일명 규칙 위반 — NN-slug.md (소문자·숫자·하이픈)');
      continue;
    }
    const fileStep = Number(fm[1]);
    const fileSlug = fm[2];
    let parsed;
    try {
      parsed = matter(read(file));
    } catch (e) {
      err(scope, file, `frontmatter 파싱 실패 — ${e.message}`);
      continue;
    }
    const d = parsed.data;
    const body = parsed.content;

    // ── frontmatter 스키마
    if (!Number.isInteger(d.step) || d.step < 0 || d.step > 99) err(scope, file, `step은 0 이상 두 자리 정수여야 함 (현재: ${JSON.stringify(d.step)})`);
    else if (d.step !== fileStep) err(scope, file, `step(${d.step}) ≠ 파일 번호(${fileStep})`);
    else if (seenSteps.has(d.step)) err(scope, file, `step ${d.step} 중복`);
    else seenSteps.add(d.step);

    if (!isNonEmptyString(d.slug)) err(scope, file, 'slug 누락');
    else {
      if (d.slug !== fileSlug) err(scope, file, `slug("${d.slug}") ≠ 파일명 slug("${fileSlug}")`);
      if (seenSlugs.has(d.slug)) err(scope, file, `slug 중복 — ${seenSlugs.get(d.slug)}`);
      seenSlugs.set(d.slug, name);
    }
    for (const k of ['title', 'subtitle', 'duration', 'diagramAlt', 'diagramCaption']) {
      if (!isNonEmptyString(d[k])) err(scope, file, `${k} 누락 또는 빈 문자열`);
    }
    if (!CONTRACT.levels.includes(d.level)) err(scope, file, `level은 ${CONTRACT.levels.join('|')} 중 하나 (현재: ${JSON.stringify(d.level)})`);
    if (!Array.isArray(d.objectives) || d.objectives.length !== CONTRACT.objectives || !d.objectives.every(isNonEmptyString)) {
      err(scope, file, `objectives는 비어 있지 않은 문자열 정확히 ${CONTRACT.objectives}개`);
    }
    if (!Array.isArray(d.tags) || d.tags.length === 0 || !d.tags.every(isNonEmptyString)) err(scope, file, 'tags는 비어 있지 않은 문자열 배열');

    if (!isNonEmptyString(d.diagram)) err(scope, file, 'diagram 누락');
    else {
      const want = new RegExp(`^step${String(fileStep).padStart(2, '0')}-[a-z0-9-]+\\.svg$`);
      if (!want.test(d.diagram)) err(scope, file, `diagram 파일명은 step${fm[1]}-<slug>.svg 형식 (현재: ${d.diagram})`);
      if (!fs.existsSync(path.join(DIRS.diagrams, d.diagram))) err(scope, file, `diagram 파일 없음 — diagrams/${d.diagram}`);
      else referencedSvgs.add(d.diagram);
    }

    // ── 퀴즈
    if (!Array.isArray(d.quiz) || d.quiz.length < CONTRACT.quizMin || d.quiz.length > CONTRACT.quizMax) {
      err(scope, file, `quiz는 ${CONTRACT.quizMin}~${CONTRACT.quizMax}문항 (현재: ${Array.isArray(d.quiz) ? d.quiz.length : '없음'})`);
    }
    const answers = [];
    (Array.isArray(d.quiz) ? d.quiz : []).forEach((q, i) => {
      const t = `quiz[${i}]`;
      if (!q || typeof q !== 'object') return err(scope, file, `${t}: 객체가 아님`);
      if (!isNonEmptyString(q.question)) err(scope, file, `${t}.question 누락`);
      if (!Array.isArray(q.options) || q.options.length !== CONTRACT.options || !q.options.every(isNonEmptyString)) {
        err(scope, file, `${t}.options는 비어 있지 않은 문자열 정확히 ${CONTRACT.options}개`);
      } else if (new Set(q.options.map((o) => o.trim())).size !== q.options.length) {
        err(scope, file, `${t}.options 중복 보기`);
      }
      if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 3) err(scope, file, `${t}.answer는 0~3 정수 (현재: ${JSON.stringify(q.answer)})`);
      else answers.push(q.answer);
      if (!isNonEmptyString(q.explanation)) err(scope, file, `${t}.explanation 누락`);
    });
    if (answers.length >= 4 && new Set(answers).size === 1) warn(scope, file, `퀴즈 정답이 모두 ${answers[0]}번 — 분산 권장`);

    // ── 본문
    const { blocks, outside, unclosed } = parseFences(body);
    if (unclosed) err(scope, file, `닫히지 않은 코드 펜스 (본문 ${unclosed}행)`);
    const chars = body.replace(/\s+/g, '').length;
    bodyChars[name] = body.length;
    if (chars < CONTRACT.minBodyChars) err(scope, file, `본문이 너무 짧음 — 공백 제외 ${chars}자 (최소 ${CONTRACT.minBodyChars}자)`);

    const h2 = outside
      .split('\n')
      .filter((l) => /^##\s+/.test(l) && !/^###/.test(l))
      .map((l) => l.replace(/^##\s+/, '').trim());
    if (JSON.stringify(h2) !== JSON.stringify(CONTRACT.h2Order)) {
      err(scope, file, `H2 섹션 순서 불일치 — 기대 [${CONTRACT.h2Order.join(' → ')}], 실제 [${h2.join(' → ')}]`);
    }
    if (/^#\s+/m.test(outside)) warn(scope, file, '본문에 H1(#) 사용 — 제목은 frontmatter title로 표시됨');

    // 콜아웃
    for (const m of outside.matchAll(/^>\s*\[!([A-Za-z]+)\]/gm)) {
      if (!CONTRACT.callouts.includes(m[1])) err(scope, file, `허용되지 않은 콜아웃 [!${m[1]}] — ${CONTRACT.callouts.join('/')}만 사용`);
    }

    // 이미지 참조
    for (const m of outside.matchAll(/!\[([^\]]*)\]\(([^)\s]+)\)/g)) {
      const [, alt, src] = m;
      if (!alt.trim()) err(scope, file, `이미지 alt 비어 있음 — ${src}`);
      const dm = src.match(/^\/diagrams\/([A-Za-z0-9._-]+\.svg)$/);
      if (!dm) {
        err(scope, file, `이미지 경로는 /diagrams/<파일>.svg 형식이어야 함 — ${src}`);
        continue;
      }
      if (!fs.existsSync(path.join(DIRS.diagrams, dm[1]))) err(scope, file, `참조 이미지 없음 — ${src}`);
      else {
        referencedSvgs.add(dm[1]);
        pass('image-ref');
      }
    }

    // 코드 블록
    let yamlIdx = 0;
    for (const b of blocks) {
      const where = `본문 ${b.startLine}행 \`\`\`${b.lang || '(언어 없음)'} 블록`;
      if (!CONTRACT.codeLangs.includes(b.lang)) {
        err(scope, file, `${where}: 코드 블록 언어는 ${CONTRACT.codeLangs.join('/')} 중 하나여야 함`);
        continue;
      }
      if (b.lang === 'yaml') {
        yamlIdx++;
        report.stats.lessonYamlBlocks = (report.stats.lessonYamlBlocks || 0) + 1;
        checkYamlText(b.content, file, `${where}(#${yamlIdx})`);
        const first = b.content.split('\n')[0] || '';
        const lm = first.match(CONTRACT.labHeader);
        if (lm) {
          const labPath = path.join(ROOT, lm[1]);
          const list = labRefs.get(lm[1]) || [];
          list.push(name);
          labRefs.set(lm[1], list);
          const expectedStep = `labs/step${fm[1]}/`;
          if (!lm[1].startsWith(expectedStep)) err('lab-sync', file, `${where}: 실습 파일은 ${expectedStep} 아래여야 함 — ${lm[1]}`);
          if (!fs.existsSync(labPath)) err('lab-sync', file, `${where}: 실습 파일 없음 — ${lm[1]} (npm run extract-labs)`);
          else if (normEol(read(labPath)).trimEnd() !== normEol(b.content).trimEnd()) {
            err('lab-sync', file, `${where}: ${lm[1]} 내용이 본문 블록과 다름 (npm run extract-labs)`);
          } else pass('lab-sync');
        }
      }
      if (b.lang === 'bash') {
        for (const m of b.content.matchAll(/labs\/step\d{2}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.ya?ml/g)) {
          if (!fs.existsSync(path.join(ROOT, m[0]))) err('lab-sync', file, `${where}: 명령이 참조하는 실습 파일 없음 — ${m[0]}`);
          else pass('lab-ref');
        }
      }
    }
    pass(scope);
  }

  // 번호는 0부터 빈칸 없이 이어져야 한다(파일 개수 기반)
  for (let s = 0; s < files.length; s++) {
    if (!seenSteps.has(s)) err(scope, DIRS.lessons, `step ${s} 강의 없음 (00부터 연속 번호 필요)`);
  }
  report.stats.lessonBodyChars = bodyChars;
}

// ───────────────────────────── labs 검사 ─────────────────────────────
function checkLabs() {
  const files = walk(DIRS.labs, /\.ya?ml$/);
  report.stats.labFiles = files.length;
  if (files.length === 0) err('labs', DIRS.labs, '실습 YAML 파일이 하나도 없음');
  for (const f of files) {
    const r = rel(f);
    if (!/^labs\/step\d{2}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.ya?ml$/.test(r)) err('labs', f, '경로 규칙 위반 — labs/stepNN/<name>.yaml');
    checkYamlText(read(f), f, '파일');
    if (!labRefs.has(r)) err('lab-sync', f, '어느 강의 본문에도 "# 실습 파일:" 헤더로 등장하지 않는 고아 파일');
  }
}

// ───────────────────────────── SVG 검사 ─────────────────────────────
const referencedSvgs = new Set();
const ENTITY_OK = /^&(?:[A-Za-z][A-Za-z0-9]*|#\d+|#x[0-9A-Fa-f]+);/;

/** 경량 XML well-formedness 검사(태그 균형·속성 인용·엔티티·단일 루트) */
export function checkXml(src) {
  const problems = [];
  let s = src.replace(/^﻿/, '');
  s = s.replace(/<\?xml[\s\S]*?\?>/g, (m) => ' '.repeat(m.length));
  s = s.replace(/<!--[\s\S]*?-->/g, (m) => (m.slice(4, -3).includes('--') ? (problems.push('주석 안에 "--" 사용'), ' ') : ' '.repeat(m.length)));
  if (s.includes('<!--')) problems.push('닫히지 않은 주석');
  s = s.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, (m) => ' '.repeat(m.length));
  s = s.replace(/<!DOCTYPE[^>]*>/gi, (m) => ' '.repeat(m.length));
  const stack = [];
  const roots = [];
  const tagRe = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[^\s=\/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g;
  let last = 0;
  let m;
  const textChunks = [];
  while ((m = tagRe.exec(s))) {
    textChunks.push(s.slice(last, m.index));
    last = tagRe.lastIndex;
    const [, close, name, attrs, selfClose] = m;
    // 속성 중복
    const names = [...attrs.matchAll(/\s+([^\s=\/>]+)\s*=/g)].map((a) => a[1]);
    if (new Set(names).size !== names.length) problems.push(`<${name}> 중복 속성`);
    for (const av of attrs.matchAll(/=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const v = av[1] ?? av[2];
      if (v.includes('<')) problems.push(`<${name}> 속성값에 "<"`);
      for (const amp of v.matchAll(/&/g)) if (!ENTITY_OK.test(v.slice(amp.index))) problems.push(`<${name}> 속성값에 이스케이프되지 않은 &`);
    }
    if (close) {
      const top = stack.pop();
      if (top !== name) problems.push(`닫는 태그 </${name}>가 <${top ?? '(없음)'}>와 짝이 맞지 않음`);
    } else if (!selfClose) {
      if (stack.length === 0) roots.push(name);
      stack.push(name);
    } else if (stack.length === 0) roots.push(name);
  }
  textChunks.push(s.slice(last));
  const text = textChunks.join('');
  if (/[<>]/.test(text.replace(/&[^;\s]*;/g, ''))) {
    const idx = text.search(/[<]/);
    if (idx >= 0) problems.push('해석되지 않은 "<" (잘못된 태그 또는 속성 인용 오류)');
  }
  for (const amp of text.matchAll(/&/g)) if (!ENTITY_OK.test(text.slice(amp.index))) {
    problems.push('텍스트에 이스케이프되지 않은 &');
    break;
  }
  if (stack.length) problems.push(`닫히지 않은 태그: ${stack.join(' > ')}`);
  if (roots.length !== 1) problems.push(`루트 요소가 ${roots.length}개 (${roots.join(', ')})`);
  else if (roots[0] !== 'svg') problems.push(`루트 요소가 <svg>가 아님 (<${roots[0]}>)`);
  return problems;
}

/** 대략적인 텍스트 폭 추정(한글=1em, 그 외=0.56em) */
function estimateTextWidth(str, size) {
  let w = 0;
  for (const ch of str) w += /[ᄀ-ᇿ㄰-㆏가-힯　-〿＀-￯]/.test(ch) ? 1 : ch === ' ' ? 0.3 : 0.56;
  return w * size;
}

function checkSvgs() {
  const scope = 'svg';
  const files = listFiles(DIRS.diagrams, /\.svg$/);
  report.stats.diagrams = files.length;
  if (files.length < CONTRACT.minDiagrams) err(scope, DIRS.diagrams, `SVG ${files.length}개 — 최소 ${CONTRACT.minDiagrams}개 필요`);
  for (const f of files) {
    const name = path.basename(f);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*\.svg$/.test(name)) err(scope, f, '파일명은 소문자·숫자·하이픈');
    const src = read(f);
    const problems = checkXml(src);
    problems.forEach((p) => err(scope, f, `XML: ${p}`));
    const open = src.match(/<svg\b[^>]*>/);
    if (!open) continue;
    if (!/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(open[0])) err(scope, f, 'xmlns 누락');
    const vb = open[0].match(/viewBox="\s*([-\d.]+)[\s,]+([-\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/);
    if (!vb) err(scope, f, 'viewBox 누락');
    else {
      const [vx, vy, vw, vh] = vb.slice(1).map(Number);
      if (Math.abs(vw / vh - 16 / 9) > 0.01) err(scope, f, `viewBox 비율 ${vw}x${vh} — 16:9 필요`);
      // 텍스트가 viewBox 밖으로 나가는지 대략 검사
      for (const t of src.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)) {
        const a = t[1];
        const content = t[2].replace(/&[a-z#0-9]+;/gi, 'x').trim();
        if (!content) continue;
        const x = Number((a.match(/\bx="([-\d.]+)"/) || [])[1]);
        const size = Number((a.match(/font-size="([\d.]+)"/) || [])[1] || 16);
        if (!Number.isFinite(x) || /transform=/.test(a)) continue;
        const anchor = (a.match(/text-anchor="(\w+)"/) || [])[1] || 'start';
        const w = estimateTextWidth(content, size);
        const left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
        if (left < vx - 2 || left + w > vx + vw + 2) warn(scope, f, `텍스트가 viewBox 밖으로 나갈 수 있음: "${content}"`);
      }
    }
    if (!/<svg\b[^>]*>\s*<title\b[^>]*>[^<]+<\/title>/.test(src)) err(scope, f, '<svg> 첫 자식으로 비어 있지 않은 <title> 필요');
    if (!/<desc\b[^>]*>[^<]+<\/desc>/.test(src)) err(scope, f, '<desc> 누락');
    if (!/role="img"/.test(open[0])) warn(scope, f, 'role="img" 권장');
    if (!/<rect\b[^>]*width="100%"[^>]*fill="#(?:fff|ffffff|FFFFFF|FFF)"|<rect\b[^>]*fill="#(?:fff|ffffff|FFFFFF|FFF)"[^>]*width="100%"/.test(src)) {
      err(scope, f, '다크 모드 대비용 흰 배경 rect(width="100%" fill="#FFFFFF") 누락');
    }
    if (/<image\b|href="https?:/.test(src)) err(scope, f, '외부 이미지/링크 참조 금지(손으로 작성한 벡터만)');
    if (!/<marker\b/.test(src)) warn(scope, f, '화살표 marker 없음');
    if (!problems.length) pass(scope);
  }
  for (const f of files) {
    const n = path.basename(f);
    if (!referencedSvgs.has(n)) warn(scope, f, '어느 강의에서도 참조하지 않는 다이어그램');
  }
}

// ───────────────────────────── 부록 검사 ─────────────────────────────
function checkGuides() {
  const scope = 'guide';
  const files = listFiles(DIRS.guides, /\.md$/);
  report.stats.guides = files.length;
  const slugs = new Set();
  const orders = new Set();
  for (const f of files) {
    let p;
    try {
      p = matter(read(f));
    } catch (e) {
      err(scope, f, `frontmatter 파싱 실패 — ${e.message}`);
      continue;
    }
    const d = p.data;
    const base = path.basename(f, '.md');
    for (const k of ['slug', 'title', 'description']) if (!isNonEmptyString(d[k])) err(scope, f, `${k} 누락`);
    if (!Number.isInteger(d.order)) err(scope, f, 'order는 정수');
    else if (orders.has(d.order)) err(scope, f, `order ${d.order} 중복`);
    else orders.add(d.order);
    if (d.slug && d.slug !== base) err(scope, f, `slug("${d.slug}") ≠ 파일명("${base}")`);
    if (slugs.has(d.slug)) err(scope, f, 'slug 중복');
    slugs.add(d.slug);
    const { blocks, outside, unclosed } = parseFences(p.content);
    if (unclosed) err(scope, f, `닫히지 않은 코드 펜스 (${unclosed}행)`);
    blocks.forEach((b) => {
      if (!CONTRACT.codeLangs.includes(b.lang)) err(scope, f, `${b.startLine}행 코드 블록 언어 "${b.lang}" — ${CONTRACT.codeLangs.join('/')}만 허용`);
      if (b.lang === 'yaml') checkYamlText(b.content, f, `${b.startLine}행 yaml 블록`);
    });
    for (const m of outside.matchAll(/!\[[^\]]*\]\(\/diagrams\/([^)]+)\)/g)) {
      if (!fs.existsSync(path.join(DIRS.diagrams, m[1]))) err(scope, f, `참조 이미지 없음 — ${m[1]}`);
      else referencedSvgs.add(m[1]);
    }
    if (d.slug === 'glossary') {
      const terms = outside.split('\n').filter((l) => /^###\s+\S/.test(l)).length;
      report.stats.glossaryTerms = terms;
      if (terms < CONTRACT.minGlossaryTerms) err(scope, f, `용어 ${terms}개 — 최소 ${CONTRACT.minGlossaryTerms}개(### 제목 기준)`);
    }
    pass(scope);
  }
  for (const g of CONTRACT.requiredGuides) if (!slugs.has(g)) err(scope, DIRS.guides, `필수 부록 누락 — ${g}.md`);
}

// ───────────────────────────── 내부 링크 검사 ─────────────────────────────
/** 본문의 [텍스트](/learn/<slug>) 링크가 실제 강의 slug를 가리키는지 확인 */
function checkLearnLinks() {
  const slugs = new Set(
    listFiles(DIRS.lessons, /\.md$/).map((f) => path.basename(f, '.md').replace(/^\d{2}-/, '')),
  );
  for (const f of [...listFiles(DIRS.lessons, /\.md$/), ...listFiles(DIRS.guides, /\.md$/)]) {
    const { outside } = parseFences(matter(read(f)).content);
    for (const m of outside.matchAll(/\]\(\/learn\/([a-z0-9-]+)\)/g)) {
      if (!slugs.has(m[1])) err('link', f, `존재하지 않는 강의 링크 — /learn/${m[1]}`);
      else pass('learn-link');
    }
  }
}

// ───────────────────────────── 실행 ─────────────────────────────
function main() {
  if (!fs.existsSync(ROOT)) {
    console.error(`content 루트 없음: ${ROOT}`);
    process.exit(1);
  }
  checkLessons();
  checkGuides();
  checkLabs();
  checkSvgs();
  checkLearnLinks();

  const ok = report.errors.length === 0;
  if (JSON_MODE) {
    console.log(JSON.stringify({ ok, ...report }, null, 2));
  } else {
    const byScope = {};
    for (const e of report.errors) (byScope[e.scope] ||= []).push(e);
    console.log('═══ VisualKube 콘텐츠 검증 리포트 ═══');
    console.log(`루트: ${ROOT}`);
    const s = report.stats;
    console.log(
      `강의 ${s.lessons ?? 0} · 부록 ${s.guides ?? 0} · SVG ${s.diagrams ?? 0} · labs ${s.labFiles ?? 0} · 본문 yaml 블록 ${s.lessonYamlBlocks ?? 0} · k8s 문서 ${s.k8sYamlDocs ?? 0} · 비-k8s YAML ${s.nonK8sYaml ?? 0} · 용어 ${s.glossaryTerms ?? 0}`,
    );
    if (s.lessonBodyChars) {
      console.log('── 강의 본문 글자 수');
      for (const [k, v] of Object.entries(s.lessonBodyChars)) console.log(`   ${k.padEnd(34)} ${String(v).padStart(6)}자`);
    }
    console.log('── 통과 항목: ' + Object.entries(report.checks).map(([k, v]) => `${k}=${v}`).join(', '));
    for (const [scope, list] of Object.entries(byScope)) {
      console.log(`✘ [${scope}] ${list.length}건`);
      for (const e of list) console.log(`   - ${e.file}: ${e.message}`);
    }
    if (report.warnings.length) {
      console.log(`⚠ 경고 ${report.warnings.length}건`);
      for (const w of report.warnings) console.log(`   - [${w.scope}] ${w.file}: ${w.message}`);
    }
    console.log(ok ? '✔ 결과: PASS (오류 0건)' : `✘ 결과: FAIL (오류 ${report.errors.length}건)`);
  }
  process.exit(ok ? 0 : 1);
}

main();
