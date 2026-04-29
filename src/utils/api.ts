/**
 * Minimal API client for care_ask_fe federated plugin.
 *
 * Reuses the host CARE app's auth token (stored in localStorage under
 * `care_access_token`) and reads the backend base URL from build-time env.
 */

const ACCESS_TOKEN_KEY = "care_access_token";

function getApiBaseUrl(): string {
  // Vite injects env vars prefixed with VITE_/REACT_ into import.meta.env.
  const fromEnv =
    (import.meta.env.VITE_CARE_API_URL as string | undefined) ??
    (import.meta.env.REACT_CARE_API_URL as string | undefined);
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  // Fallback: same origin (assumes a reverse proxy in front of /api).
  if (typeof window !== "undefined") return window.location.origin;
  return "";
}

function getAuthHeader(): Record<string, string> {
  if (typeof window === "undefined") return {};
  const token = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

interface FetchPageOptions {
  signal?: AbortSignal;
  queryParams?: Record<string, string | number | boolean | undefined>;
}

async function fetchJson<T>(
  path: string,
  options?: FetchPageOptions,
): Promise<T> {
  const url = new URL(path, getApiBaseUrl() + "/");
  if (options?.queryParams) {
    for (const [key, value] of Object.entries(options.queryParams)) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
  }

  const res = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...getAuthHeader(),
    },
    signal: options?.signal,
  });

  if (!res.ok) {
    throw new Error(`Request failed: ${res.status} ${res.statusText}`);
  }

  return (await res.json()) as T;
}

/**
 * Fetch all pages of a paginated CARE list endpoint.
 *
 * Mirrors the host's `query.paginated` helper: keeps requesting pages until
 * `results.length >= count` (or `maxPages` is reached) and returns the merged
 * list.
 */
export async function fetchAllPages<T>(
  path: string,
  options?: FetchPageOptions & { pageSize?: number; maxPages?: number },
): Promise<{ count: number; results: T[] }> {
  const pageSize = options?.pageSize ?? 50;
  const items: T[] = [];
  let page = 0;
  let count = 0;
  let hasMore = true;

  while (hasMore) {
    const res = await fetchJson<PaginatedResponse<T>>(path, {
      signal: options?.signal,
      queryParams: {
        ...options?.queryParams,
        limit: pageSize,
        offset: page * pageSize,
      },
    });

    count = res.count;
    items.push(...res.results);

    if (options?.maxPages && page >= options.maxPages - 1) hasMore = false;
    if (items.length >= res.count) hasMore = false;
    page++;
  }

  return { count, results: items };
}
