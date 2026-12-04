import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HUB_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface CourseManifest {
  slug: string;
  title: string;
  tagline: string;
  summary: string;
  kind: 'native' | 'proxy';
  order: number;
  accent: string;
  heroDiagram: string;
  upstream?: string;
  folder: string;
}

function readManifest(file: string, folder: string): CourseManifest | null {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  const slug = String(m.slug ?? '');
  const kind = m.kind === 'proxy' ? 'proxy' : m.kind === 'native' ? 'native' : '';
  if (!SLUG.test(slug) || !kind || typeof m.title !== 'string' || typeof m.tagline !== 'string') return null;
  return {
    slug,
    title: m.title,
    tagline: m.tagline,
    summary: typeof m.summary === 'string' ? m.summary : '',
    kind,
    order: typeof m.order === 'number' ? m.order : 100,
    accent: typeof m.accent === 'string' ? m.accent : '#24343c',
    heroDiagram: typeof m.heroDiagram === 'string' ? m.heroDiagram : '',
    upstream: typeof m.upstream === 'string' ? m.upstream : undefined,
    folder,
  };
}

/** Every subdirectory of the hub that contains course.json becomes a course. */
export function loadCourses(root = HUB_ROOT): CourseManifest[] {
  if (!fs.existsSync(root)) return [];
  const found: CourseManifest[] = [];
  for (const name of fs.readdirSync(root)) {
    if (name.startsWith('.') || name === 'node_modules' || name === 'web' || name === 'server' || name === 'scripts') continue;
    const dir = path.join(root, name);
    let st: fs.Stats;
    try {
      st = fs.statSync(dir);
    } catch {
      continue;
    }
    if (!st.isDirectory()) continue;
    const file = path.join(dir, 'course.json');
    if (!fs.existsSync(file)) continue;
    const course = readManifest(file, name);
    if (course) found.push(course);
  }
  return found.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

export function findCourse(slug: string, root = HUB_ROOT): CourseManifest | null {
  if (!SLUG.test(slug)) return null;
  return loadCourses(root).find((c) => c.slug === slug) ?? null;
}
