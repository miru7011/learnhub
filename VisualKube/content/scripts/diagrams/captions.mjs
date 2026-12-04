import fs from 'node:fs';
const dir = 'Y:/NextJs/VisualKube/content/lessons';
for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.md')).sort()) {
  const p = `${dir}/${f}`;
  const lines = fs.readFileSync(p, 'utf8').split('\n');
  const step = Number(f.slice(0, 2));
  let k = 1, inFence = false, added = 0;
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^```/.test(l)) inFence = !inFence;
    out.push(l);
    const m = !inFence && l.match(/^!\[([^\]]+)\]\(\/diagrams\/([^)]+)\)\s*$/);
    if (m) {
      const isRep = m[2].startsWith(`step${String(step).padStart(2, '0')}-`);
      const n = isRep ? 1 : ++k;
      if (!/^\*그림 /.test(lines[i + 1] || '')) {
        out.push(`*그림 ${step}-${n}. ${m[1]}*`);
        added++;
      }
    }
  }
  fs.writeFileSync(p, out.join('\n'), 'utf8');
  console.log(f, 'captions added', added);
}
