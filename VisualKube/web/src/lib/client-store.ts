"use client";

import { useSyncExternalStore } from "react";
import { parseStoredProgress, PROGRESS_STORAGE_KEY, type ProgressMap } from "./progress";

/**
 * localStorage-backed progress store for useSyncExternalStore.
 * Server snapshot is empty, so SSR markup and the first hydration pass match; the client snapshot follows.
 */
const EMPTY: ProgressMap = Object.freeze({}) as ProgressMap;
let cache: { raw: string | null; map: ProgressMap } | null = null;
const listeners = new Set<() => void>();
let memoryOverride: ProgressMap | null = null;

function readRaw(): string | null {
  try {
    return window.localStorage.getItem(PROGRESS_STORAGE_KEY);
  } catch {
    return null;
  }
}

export const progressStore = {
  getSnapshot(): ProgressMap {
    const raw = readRaw();
    if (!cache || cache.raw !== raw) cache = { raw, map: parseStoredProgress(raw) };
    return cache.map;
  },
  getServerSnapshot(): ProgressMap {
    return EMPTY;
  },
  subscribe(cb: () => void) {
    listeners.add(cb);
    const onStorage = (e: StorageEvent) => {
      if (e.key === PROGRESS_STORAGE_KEY || e.key === null) cb();
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(cb);
      window.removeEventListener("storage", onStorage);
    };
  },
  write(map: ProgressMap) {
    const raw = JSON.stringify(map);
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, raw);
      cache = { raw, map };
    } catch {
      // storage blocked/full: keep in memory so the UI still reflects the action this session
      cache = { raw: readRaw(), map };
      memoryOverride = map;
    }
    listeners.forEach((l) => l());
  },
  update(fn: (m: ProgressMap) => ProgressMap) {
    progressStore.write(fn(memoryOverride ?? progressStore.getSnapshot()));
  },
};
export function useStoredProgress(): ProgressMap {
  const map = useSyncExternalStore(progressStore.subscribe, () => memoryOverride ?? progressStore.getSnapshot(), progressStore.getServerSnapshot);
  return map;
}

const noopSubscribe = () => () => {};
/** false during SSR and hydration, true afterwards. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/** matchMedia as an external store. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** <html data-theme> as an external store (set by the boot script and the toggle). */
export function useDocumentTheme(): "light" | "dark" | null {
  return useSyncExternalStore(
    (cb) => {
      const obs = new MutationObserver(cb);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => obs.disconnect();
    },
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
    () => null,
  );
}
