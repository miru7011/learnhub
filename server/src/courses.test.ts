import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCourses } from './courses.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const courses = loadCourses(root);
const slugs = courses.map((c) => c.slug).sort();
assert.deepEqual(slugs, ['nifistep', 'visualkube']);
assert.equal(courses.find((c) => c.slug === 'nifistep')?.kind, 'native');
assert.equal(courses.find((c) => c.slug === 'visualkube')?.kind, 'proxy');

const diagrams = ['nifi-architecture.svg', 'nifi-install.svg', 'nifi-ui.svg', 'nifi-db.svg', 'nifi-etl.svg'];
for (const name of diagrams) {
  const file = path.join(root, 'NiFiStep', 'content', 'diagrams', name);
  assert.ok(fs.existsSync(file), `missing diagram ${name}`);
  const svg = fs.readFileSync(file, 'utf8');
  assert.match(svg, /<svg\b/);
  assert.match(svg, /[\uac00-\ud7a3]/, `${name} should include Korean labels`);
}

// 강의 상세 계약(frontmatter·섹션·그림·실습 파일)은 web/test/content-contract.test.ts가 검사한다.
const lessonFiles = fs.readdirSync(path.join(root, 'NiFiStep', 'content', 'lessons')).filter((f) => /^\d{2}-[a-z0-9-]+\.md$/.test(f));
assert.equal(lessonFiles.length, 13, 'NiFiStep lessons 00..12');

console.log('learnhub course registry ok');
