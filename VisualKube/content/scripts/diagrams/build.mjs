import fs from 'node:fs';
import { problems } from './svg-lib.mjs';
const out = 'Y:/NextJs/VisualKube/content/diagrams';
const mods = process.argv.slice(2);
let n = 0;
for (const m of mods) {
  const { D } = await import('./' + m);
  for (const [name, s] of Object.entries(D)) { fs.writeFileSync(`${out}/${name}.svg`, s, 'utf8'); n++; }
}
console.log('written', n);
if (problems.length) { console.log(problems.join('\n')); }
