import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { curriculum } from '../../NiFiStep/content/curriculum.ts';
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

assert.equal(curriculum.length, 5);
for (const lesson of curriculum) {
  assert.ok(diagrams.includes(lesson.diagram), lesson.slug);
  assert.ok(lesson.seeFirst.length >= 3, lesson.slug);
  assert.ok(lesson.quiz.length >= 2 && lesson.quiz.length <= 3, lesson.slug);
  for (const quiz of lesson.quiz) {
    assert.ok(quiz.answer >= 0 && quiz.answer < quiz.options.length);
  }
}

console.log('learnhub course registry ok');
