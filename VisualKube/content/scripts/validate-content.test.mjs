// 검증 하네스 자가 테스트: 일부러 망가뜨린 픽스처를 --root 로 넘겨 각 규칙이 실제로 잡히는지 확인한다.
// 실행: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const VALIDATOR = path.join(HERE, 'validate-content.mjs');
const REAL_ROOT = path.resolve(HERE, '..');

function run(root) {
  const r = spawnSync(process.execPath, [VALIDATOR, '--json', '--root', root], { encoding: 'utf8' });
  return { code: r.status, json: JSON.parse(r.stdout) };
}
/** 실제 content 를 임시 폴더로 복사한 뒤 mutate 로 망가뜨린다 */
function fixture(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-content-'));
  for (const sub of ['lessons', 'guides', 'diagrams', 'labs']) {
    fs.cpSync(path.join(REAL_ROOT, sub), path.join(dir, sub), { recursive: true });
  }
  mutate(dir);
  return dir;
}
const msgs = (json) => json.errors.map((e) => e.message).join('\n');
const edit = (file, fn) => fs.writeFileSync(file, fn(fs.readFileSync(file, 'utf8')));

test('실제 콘텐츠는 통과한다 (exit 0)', () => {
  const { code, json } = run(REAL_ROOT);
  assert.equal(code, 0, msgs(json));
});

test('빈 루트는 실패한다', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'vk-empty-'));
  const { code, json } = run(dir);
  assert.equal(code, 1);
  assert.match(msgs(json), /강의 파일 수 0개/);
});

test('objectives 2개 / answer 범위 초과 / options 3개를 잡는다', () => {
  const dir = fixture((d) =>
    edit(path.join(d, 'lessons', '05-core-objects.md'), (s) =>
      s
        .replace(/objectives:\n(\s+- .*\n)(\s+- .*\n)(\s+- .*\n)/, 'objectives:\n$1$2')
        .replace(/answer: \d/, 'answer: 4')
        .replace(/options: \[("[^"]*"), /, 'options: ['),
    ),
  );
  const out = msgs(run(dir).json);
  assert.match(out, /objectives/);
  assert.match(out, /answer는 0~3/);
  assert.match(out, /options는/);
});

test('H2 순서가 바뀌면 실패한다', () => {
  const dir = fixture((d) =>
    edit(path.join(d, 'lessons', '01-single-server-and-vm.md'), (s) =>
      s.replace('## 비유로 이해하기', '## TEMP').replace('## 핵심 개념', '## 비유로 이해하기').replace('## TEMP', '## 핵심 개념'),
    ),
  );
  assert.match(msgs(run(dir).json), /H2 섹션 순서 불일치/);
});

test('deprecated apiVersion 과 metadata.name 누락을 잡는다', () => {
  const dir = fixture((d) => {
    fs.mkdirSync(path.join(d, 'labs', 'step99'), { recursive: true });
    fs.writeFileSync(path.join(d, 'labs', 'step99', 'bad.yaml'), 'apiVersion: extensions/v1beta1\nkind: Ingress\nmetadata:\n  labels: {}\n');
  });
  const out = msgs(run(dir).json);
  assert.match(out, /deprecated/);
  assert.match(out, /metadata\.name/);
  assert.match(out, /고아 파일/);
});

test('깨진 SVG, 없는 다이어그램 참조, 본문-labs 불일치를 잡는다', () => {
  const dir = fixture((d) => {
    fs.writeFileSync(path.join(d, 'diagrams', 'zz-broken.svg'), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><g><text>A & B</text></svg>');
    edit(path.join(d, 'lessons', '02-containers.md'), (s) => s.replace(/diagram: "[^"]+"/, 'diagram: "step02-nope.svg"'));
    const labDir = path.join(d, 'labs', 'step04');
    const first = fs.readdirSync(labDir)[0];
    edit(path.join(labDir, first), (s) => s + '# drift\n');
  });
  const out = msgs(run(dir).json);
  assert.match(out, /짝이 맞지 않음|닫히지 않은 태그/);
  assert.match(out, /이스케이프되지 않은 &/);
  assert.match(out, /16:9/);
  assert.match(out, /diagram 파일 없음/);
  assert.match(out, /내용이 본문 블록과 다름/);
});

test('코드 블록 언어 누락과 허용되지 않은 콜아웃을 잡는다', () => {
  const dir = fixture((d) =>
    edit(path.join(d, 'lessons', '04-cluster-architecture.md'), (s) => s.replace('## 정리', '```\nno lang\n```\n\n> [!DANGER]\n> x\n\n## 정리')),
  );
  const out = msgs(run(dir).json);
  assert.match(out, /코드 블록 언어/);
  assert.match(out, /허용되지 않은 콜아웃/);
});
