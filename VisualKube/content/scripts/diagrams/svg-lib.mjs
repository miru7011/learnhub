// VisualKube 다이어그램 공통 헬퍼 (손으로 배치한 좌표 → 정적 SVG 문자열)
export const C = {
  blue: '#326CE5', slate: '#475569', green: '#10B981', ink: '#0F172A', line: '#CBD5E1',
  blueBg: '#EBF1FC', greenBg: '#E7F8F1', slateBg: '#F1F5F9', white: '#FFFFFF', amber: '#B45309', amberBg: '#FEF3E2', red: '#B91C1C', redBg: '#FDECEC',
};
export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function tw(str, size) {
  let w = 0;
  for (const ch of str) w += /[ᄀ-ᇿ㄰-㆏가-힯　-〿＀-￯]/.test(ch) ? 1 : ch === ' ' ? 0.3 : 0.56;
  return w * size;
}
export const problems = [];
let current = '';
export function begin(name) { current = name; }
function check(text, size, maxW, where) {
  const w = tw(text, size);
  if (maxW && w > maxW) problems.push(`${current}: "${text}" 폭 ${Math.round(w)} > ${Math.round(maxW)} (${where})`);
}

export function svg({ title, desc, heading, sub, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720" role="img" aria-labelledby="title desc" font-family="'Pretendard','Noto Sans KR',system-ui,sans-serif">
<title id="title">${esc(title)}</title>
<desc id="desc">${esc(desc)}</desc>
<defs>
  <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.slate}"/></marker>
  <marker id="ahg" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.green}"/></marker>
  <marker id="ahb" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.blue}"/></marker>
  <marker id="ahr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.red}"/></marker>
</defs>
<rect width="100%" height="100%" fill="#FFFFFF"/>
<text x="48" y="58" font-size="28" font-weight="700" fill="${C.ink}">${esc(heading)}</text>
<text x="48" y="90" font-size="16" fill="${C.slate}">${esc(sub)}</text>
${body.join('\n')}
</svg>
`;
}

// 텍스트
export function T(x, y, text, o = {}) {
  const size = o.size ?? 16;
  const anchor = o.anchor ?? 'start';
  check(text, size, o.max, 'text');
  return `<text x="${x}" y="${y}" font-size="${size}"${o.weight ? ` font-weight="${o.weight}"` : ''} fill="${o.fill ?? C.ink}"${anchor !== 'start' ? ` text-anchor="${anchor}"` : ''}>${esc(text)}</text>`;
}
// 사각형
export function R(x, y, w, h, o = {}) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.rx ?? 12}" fill="${o.fill ?? C.white}" stroke="${o.stroke ?? C.line}" stroke-width="${o.sw ?? 1.5}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
}
// 카드: 제목 + 여러 줄 (가운데 정렬 옵션)
export function card(x, y, w, h, title, lines = [], o = {}) {
  const v = o.variant ?? 'plain';
  const fill = { plain: C.white, blue: C.blueBg, green: C.greenBg, slate: C.slateBg, solid: C.blue, amber: C.amberBg, red: C.redBg }[v];
  const stroke = { plain: C.line, blue: C.blue, green: C.green, slate: C.line, solid: C.blue, amber: C.amber, red: C.red }[v];
  const tfill = v === 'solid' ? C.white : o.titleFill ?? C.ink;
  const lfill = v === 'solid' ? '#DCE7FB' : C.slate;
  const ts = o.ts ?? 17;
  const ls = o.ls ?? 14;
  const center = o.center ?? true;
  const cx = center ? x + w / 2 : x + 16;
  const anchor = center ? 'middle' : 'start';
  const total = ts + lines.length * (ls + 7);
  let ty = o.top ? y + 28 : y + (h - total) / 2 + ts - 2;
  const out = [R(x, y, w, h, { fill, stroke, dash: o.dash, rx: o.rx })];
  out.push(T(cx, ty, title, { size: ts, weight: 700, fill: tfill, anchor, max: w - 16 }));
  lines.forEach((l, i) => out.push(T(cx, ty + (i + 1) * (ls + 7) + 2, l, { size: ls, fill: lfill, anchor, max: w - 16 })));
  return out.join('\n');
}
// 패널(구역): 왼쪽 위 라벨
export function panel(x, y, w, h, label, o = {}) {
  const v = o.variant ?? 'slate';
  const fill = { slate: '#F8FAFC', blue: '#F5F8FE', green: '#F3FBF8', white: C.white, amber: '#FFFAF2' }[v];
  const stroke = { slate: C.line, blue: '#A9C1F2', green: '#9FDCC4', white: C.line, amber: '#F1C98A' }[v];
  return [R(x, y, w, h, { fill, stroke, dash: o.dash ?? null, rx: 16 }), T(x + 18, y + 30, label, { size: o.size ?? 16, weight: 700, fill: o.labelFill ?? (v === 'blue' ? C.blue : v === 'green' ? '#047857' : v === 'amber' ? C.amber : C.slate), max: w - 30 })].join('\n');
}
// 화살표
export function A(x1, y1, x2, y2, o = {}) {
  const col = o.color === 'green' ? C.green : o.color === 'blue' ? C.blue : o.color === 'red' ? C.red : C.slate;
  const m = o.color === 'green' ? 'ahg' : o.color === 'blue' ? 'ahb' : o.color === 'red' ? 'ahr' : 'ah';
  const ends = `${o.both ? ` marker-start="url(#${m})"` : ''} marker-end="url(#${m})"`;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${o.w ?? 2}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${ends}/>`;
}
export function P(d, o = {}) {
  const col = o.color === 'green' ? C.green : o.color === 'blue' ? C.blue : o.color === 'red' ? C.red : C.slate;
  const m = o.color === 'green' ? 'ahg' : o.color === 'blue' ? 'ahb' : o.color === 'red' ? 'ahr' : 'ah';
  return `<path d="${d}" fill="none" stroke="${col}" stroke-width="${o.w ?? 2}"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}${o.noArrow ? '' : ` marker-end="url(#${m})"`}/>`;
}
// 화살표 위 라벨(흰 배경 알약)
export function L(x, y, text, o = {}) {
  const size = o.size ?? 13;
  const w = tw(text, size) + 16;
  const col = o.color === 'green' ? '#047857' : o.color === 'blue' ? C.blue : o.color === 'red' ? C.red : C.slate;
  return [`<rect x="${(x - w / 2).toFixed(1)}" y="${y - size - 3}" width="${w.toFixed(1)}" height="${size + 10}" rx="${(size + 10) / 2}" fill="#FFFFFF" stroke="${o.stroke ?? '#E2E8F0'}" stroke-width="1"/>`, T(x, y + 1, text, { size, fill: col, anchor: 'middle' })].join('\n');
}
// 작은 알약 배지
export function pill(x, y, w, text, o = {}) {
  const v = o.variant ?? 'blue';
  const fill = { blue: C.blue, green: C.green, slate: C.slate, light: C.blueBg, amber: C.amber, red: C.red }[v];
  const tf = v === 'light' ? C.blue : C.white;
  const h = o.h ?? 26;
  return [`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${h / 2}" fill="${fill}"/>`, T(x + w / 2, y + h / 2 + 5, text, { size: o.size ?? 13, fill: tf, anchor: 'middle', weight: 600, max: w - 8 })].join('\n');
}
// 번호 원
export function num(x, y, n, o = {}) {
  return [`<circle cx="${x}" cy="${y}" r="${o.r ?? 13}" fill="${o.fill ?? C.blue}"/>`, T(x, y + 5, String(n), { size: 14, weight: 700, fill: o.textFill ?? C.white, anchor: 'middle' })].join('\n');
}
// 하단 범례
export function legend(items, y = 690) {
  let x = 48;
  const out = [];
  for (const it of items) {
    if (it.kind === 'arrow') out.push(A(x, y - 5, x + 34, y - 5, { color: it.color, dash: it.dash }));
    else out.push(R(x, y - 16, 30, 20, { fill: it.fill, stroke: it.stroke, rx: 5 }));
    out.push(T(x + 44, y, it.label, { size: 14, fill: C.slate }));
    x += 44 + tw(it.label, 14) + 36;
  }
  return out.join('\n');
}
