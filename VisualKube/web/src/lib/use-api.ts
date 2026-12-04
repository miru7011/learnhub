"use client";

import { useEffect, useState } from "react";
import { api, ApiError, errorMessage } from "./api";

export interface ApiResource<T> {
  data: T | null;
  error: { status: number; message: string } | null;
  loading: boolean;
}

/** GET a JSON resource; results are keyed by path so stale responses never show for a new path. */
export function useApi<T>(path: string | null): ApiResource<T> {
  const [state, setState] = useState<{ path: string; data?: T; error?: { status: number; message: string } } | null>(null);

  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    api<T>(path, { signal: ctrl.signal })
      .then((data) => setState({ path, data }))
      .catch((err) => {
        if (ctrl.signal.aborted) return;
        setState({ path, error: { status: err instanceof ApiError ? err.status : 0, message: errorMessage(err) } });
      });
    return () => ctrl.abort();
  }, [path]);

  const current = state && state.path === path ? state : null;
  return { data: current?.data ?? null, error: current?.error ?? null, loading: !!path && !current };
}
