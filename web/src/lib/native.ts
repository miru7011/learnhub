import { curriculum, type Lesson } from "../../../NiFiStep/content/curriculum";

export type { Block, Lesson, QuizItem } from "../../../NiFiStep/content/curriculum";

const modules: Record<string, Lesson[]> = {
  nifistep: curriculum,
};

export function lessonsFor(slug: string): Lesson[] | null {
  return modules[slug] ?? null;
}
