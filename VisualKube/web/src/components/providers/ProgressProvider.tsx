"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { fromServerItems, mergeProgress, toSyncPayload, type ProgressMap } from "@/lib/progress";
import { progressStore, useHydrated, useStoredProgress } from "@/lib/client-store";
import { useAuth } from "./AuthProvider";

export interface QuizBest {
  lessonSlug: string;
  bestScore: number;
  total: number;
  attempts: number;
}

interface ProgressState {
  map: ProgressMap;
  ready: boolean;
  syncing: boolean;
  quiz: QuizBest[];
  isDone(slug: string): boolean;
  complete(slug: string): Promise<void>;
  uncomplete(slug: string): Promise<void>;
  /** Returns true when saved on the server (logged in). */
  recordQuiz(slug: string, score: number, total: number): Promise<boolean>;
}

const Ctx = createContext<ProgressState | null>(null);

/** Guest progress lives in localStorage; after login it is merged into the server copy (earliest timestamp wins). */
export function ProgressProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const map = useStoredProgress();
  const ready = useHydrated();
  const [syncingFor, setSyncingFor] = useState<number | null>(null);
  // quiz summary is tied to the user it was loaded for, so logging out hides it without an extra state reset
  const [quizState, setQuizState] = useState<{ userId: number; items: QuizBest[] } | null>(null);
  const syncedFor = useRef<number | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (userId === null) {
      syncedFor.current = null;
      return;
    }
    if (!ready || syncedFor.current === userId) return;
    syncedFor.current = userId;
    let cancelled = false;
    const local = progressStore.getSnapshot();
    Promise.resolve()
      .then(() => setSyncingFor(userId))
      .then(() => api("/progress/sync", { method: "POST", json: toSyncPayload(local) }))
      .then(() => api<{ items: { lessonSlug: string; completedAt: string }[]; quiz: QuizBest[] }>("/progress"))
      .then((res) => {
        if (cancelled) return;
        progressStore.update((cur) => mergeProgress(cur, fromServerItems(res.items)));
        setQuizState({ userId, items: res.quiz });
      })
      .catch(() => {
        syncedFor.current = null; // retry on next login / reload
      })
      .finally(() => !cancelled && setSyncingFor(null));
    return () => {
      cancelled = true;
    };
  }, [ready, userId]);

  const complete = useCallback(
    async (slug: string) => {
      const at = new Date().toISOString();
      progressStore.update((m) => ({ ...m, [slug]: m[slug] ?? at }));
      if (userId !== null) await api(`/progress/${encodeURIComponent(slug)}`, { method: "PUT" });
    },
    [userId],
  );

  const uncomplete = useCallback(
    async (slug: string) => {
      progressStore.update((m) => {
        const next = { ...m };
        delete next[slug];
        return next;
      });
      if (userId !== null) {
        try {
          await api(`/progress/${encodeURIComponent(slug)}`, { method: "DELETE" });
        } catch (err) {
          if ((err as { status?: number }).status !== 404) throw err;
        }
      }
    },
    [userId],
  );

  const recordQuiz = useCallback(
    async (slug: string, score: number, total: number) => {
      if (userId === null) return false;
      await api("/quiz-results", { method: "POST", json: { lessonSlug: slug, score, total } });
      setQuizState((s) => {
        const items = s?.userId === userId ? s.items : [];
        const cur = items.find((x) => x.lessonSlug === slug);
        const next = !cur
          ? [...items, { lessonSlug: slug, bestScore: score, total, attempts: 1 }]
          : items.map((x) => (x.lessonSlug === slug ? { ...x, attempts: x.attempts + 1, ...(score / total > x.bestScore / x.total ? { bestScore: score, total } : {}) } : x));
        return { userId, items: next };
      });
      return true;
    },
    [userId],
  );

  const quiz = useMemo(() => (quizState && quizState.userId === userId ? quizState.items : []), [quizState, userId]);
  const syncing = syncingFor !== null && syncingFor === userId;

  const value = useMemo<ProgressState>(
    () => ({ map, ready, syncing, quiz, isDone: (s) => s in map, complete, uncomplete, recordQuiz }),
    [map, ready, syncing, quiz, complete, uncomplete, recordQuiz],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useProgress(): ProgressState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useProgress must be used inside <ProgressProvider>");
  return ctx;
}
