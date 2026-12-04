/** Thin client for the Express API (same origin via Next rewrite). Normalizes errors to ApiError. */

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface Options {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  json?: unknown;
  form?: FormData;
  signal?: AbortSignal;
  timeoutMs?: number;
}

const FRIENDLY: Record<number, string> = {
  0: "서버에 연결하지 못했습니다. 네트워크 상태를 확인하고 다시 시도하세요.",
  413: "파일이 너무 큽니다. 10MB 이하로 올려 주세요.",
  429: "요청이 너무 많습니다. 잠시 후 다시 시도하세요.",
  502: "API 서버가 응답하지 않습니다. 잠시 후 다시 시도하세요.",
  503: "서비스를 잠시 사용할 수 없습니다. 잠시 후 다시 시도하세요.",
  504: "API 서버 응답이 늦습니다. 잠시 후 다시 시도하세요.",
};

export async function api<T>(path: string, opts: Options = {}): Promise<T> {
  const { method = "GET", json, form, signal, timeoutMs = 20_000 } = opts;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(new DOMException("timeout", "TimeoutError")), timeoutMs);
  const onAbort = () => ctrl.abort(signal?.reason);
  signal?.addEventListener("abort", onAbort);
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: "same-origin",
      headers: json !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
      signal: ctrl.signal,
      cache: "no-store",
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    const timedOut = (err as Error)?.name === "TimeoutError" || ctrl.signal.reason?.name === "TimeoutError";
    throw new ApiError(0, timedOut ? "TIMEOUT" : "NETWORK", timedOut ? "요청 시간이 초과되었습니다. 다시 시도하세요." : FRIENDLY[0]!);
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    /* non-JSON (proxy error page) */
  }
  if (!res.ok) {
    const e = (body as { error?: { code?: string; message?: string; details?: { path: string; message: string }[] } })?.error;
    throw new ApiError(res.status, e?.code ?? `HTTP_${res.status}`, e?.message ?? FRIENDLY[res.status] ?? `요청에 실패했습니다 (${res.status}).`, e?.details);
  }
  return body as T;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.details?.length) return `${err.message} (${err.details.map((d) => d.message).join(", ")})`;
    return err.message;
  }
  return "알 수 없는 오류가 발생했습니다.";
}

// ---- Response types (mirror server/src/repositories/types.ts as serialized JSON) ----
export interface ApiUser {
  id: number;
  email: string;
  name: string;
  picture: string | null;
  role: "user" | "admin";
}
export interface ApiAuthor {
  id: number;
  name: string;
  picture: string | null;
}
export interface ApiQuestion {
  id: number;
  userId: number;
  author: ApiAuthor;
  lessonSlug: string | null;
  title: string;
  body: string;
  acceptedAnswerId: number | null;
  viewCount: number;
  answerCount: number;
  createdAt: string;
  updatedAt: string;
}
export interface ApiAnswer {
  id: number;
  questionId: number;
  userId: number;
  author: ApiAuthor;
  body: string;
  createdAt: string;
  updatedAt: string;
}
export interface ApiDocument {
  id: number;
  userId: number;
  author: ApiAuthor;
  title: string;
  summary: string;
  body: string;
  category: string;
  tags: string[];
  file: { name: string; size: number; mime: string } | null;
  createdAt: string;
  updatedAt: string;
}
export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export const DOCUMENT_CATEGORIES: { value: string; label: string }[] = [
  { value: "guide", label: "학습 가이드" },
  { value: "cheatsheet", label: "치트시트" },
  { value: "troubleshooting", label: "트러블슈팅" },
  { value: "reference", label: "참고 자료" },
  { value: "etc", label: "기타" },
];
export const categoryLabel = (v: string) => DOCUMENT_CATEGORIES.find((c) => c.value === v)?.label ?? v;

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "short", day: "numeric" }).format(d);
}
export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
