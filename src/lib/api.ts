export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  inMemoryCsrfToken = token;
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

// Fast in-memory GET cache + in-flight request deduplication (cleared on any mutation or auth change)
const GET_CACHE_TTL_MS = 15_000;
const responseCache = new Map<string, { data: unknown; expiresAt: number }>();
const inflightRequests = new Map<string, Promise<unknown>>();

export function clearApiCache() {
  responseCache.clear();
  inflightRequests.clear();
}

export function peekApiCache<T>(path: string): T | null {
  const entry = responseCache.get(path);
  if (!entry) return null;
  if (entry.expiresAt < Date.now()) {
    responseCache.delete(path);
    return null;
  }
  return entry.data as T;
}

async function rawFetchJson<T>(path: string, options: RequestInit, method: string): Promise<T> {
  const headers = new Headers(options.headers || {});
  const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
  if (!isFormData && options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    const csrf = inMemoryCsrfToken || readCookie("petgo_csrf");
    if (csrf) {
      headers.set("x-csrf-token", csrf);
    }
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: "include",
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    const err = json?.error || {};
    throw new ApiClientError(
      res.status,
      err.code || "REQUEST_FAILED",
      err.message || "So'rovni bajarishda xatolik yuz berdi.",
      err.details
    );
  }

  return json.data as T;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const isBrowser = typeof window !== "undefined";
  const skipCache = options.cache === "no-store" || path.startsWith("/api/auth/me");

  if (isBrowser && method === "GET" && !skipCache) {
    const cached = peekApiCache<T>(path);
    if (cached !== null) {
      // Background refresh if older than 5s so data stays fresh without blocking UI
      const entry = responseCache.get(path);
      if (entry && entry.expiresAt - Date.now() < GET_CACHE_TTL_MS - 5_000 && !inflightRequests.has(path)) {
        const bg = rawFetchJson<T>(path, options, method)
          .then((fresh) => {
            responseCache.set(path, { data: fresh, expiresAt: Date.now() + GET_CACHE_TTL_MS });
            return fresh;
          })
          .catch(() => cached)
          .finally(() => inflightRequests.delete(path));
        inflightRequests.set(path, bg);
      }
      return cached;
    }

    const inflight = inflightRequests.get(path);
    if (inflight) return inflight as Promise<T>;

    const req = rawFetchJson<T>(path, options, method)
      .then((data) => {
        responseCache.set(path, { data, expiresAt: Date.now() + GET_CACHE_TTL_MS });
        return data;
      })
      .finally(() => inflightRequests.delete(path));

    inflightRequests.set(path, req);
    return req;
  }

  const data = await rawFetchJson<T>(path, options, method);

  // Invalidate cached GET data after any mutating request so UI always reflects updates immediately
  if (isBrowser && method !== "GET" && method !== "HEAD" && method !== "OPTIONS") {
    clearApiCache();
  }

  return data;
}
