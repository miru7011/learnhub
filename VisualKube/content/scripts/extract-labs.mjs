#!/usr/bin/env node
/**
 * 강의 본문에서 "# 실습 파일: labs/stepNN/x.yaml" 헤더가 붙은 ```yaml 블록을 찾아
 * labs/ 아래 파일로 그대로 저장한다(본문 = 실습 파일 단일 원천).
 *   node scripts/extract-labs.mjs          # 쓰기
 *   node scripts/extract-labs.mjs --check  # 쓰지 않고 차이만 보고(차이 있으면 exit 1)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import matter from 'gray-matter';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK = process.argv.includes('--check');
const HEADER = /^#\s*실습 파일:\s*(labs\/step\d{2}\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.ya?ml)\s*$/;
const lessonsDir = path.join(ROOT, 'lessons');
const targets = new Map();
let conflicts = 0;

for (const name of fs.readdirSync(lessonsDir).filter((n) => n.endsWith('.md')).sort()) {
  const body = matter(fs.readFileSync(path.join(lessonsDir, name), 'utf8')).content.replace(/\r\n/g, '\n');
  const re = /^```yaml\n([\s\S]*?)^```$/gm;
  let m;
  while ((m = re.exec(body))) {
    const content = m[1].replace(/\n$/, '');
    const h = content.split('\n')[0].match(HEADER);
    if (!h) continue;
    const prev = targets.get(h[1]);
    if (prev && prev.content !== content) {
      console.error(`✘ 충돌: ${h[1]} — ${prev.from} 와 ${name} 의 내용이 다름`);
      conflicts++;
    }
    targets.set(h[1], { content, from: name });
  }
}
let changed = 0;
for (const [rel, { content, from }] of targets) {
  const abs = path.join(ROOT, rel);
  const next = content + '\n';
  const cur = fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8').replace(/\r\n/g, '\n') : null;
  if (cur === next) continue;
  changed++;
  if (CHECK) console.log(`△ 다름: ${rel} (${from})`);
  else {
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, next, 'utf8');
    console.log(`✎ 저장: ${rel} ← ${from}`);
  }
}
console.log(`실습 파일 ${targets.size}개, 변경 ${changed}개, 충돌 ${conflicts}개`);
process.exit(conflicts || (CHECK && changed) ? 1 : 0);
