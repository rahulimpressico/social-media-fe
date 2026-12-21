import { useAuth } from "../store/auth";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fields?: Record<string, string>) {
    super(message);
  }
}

/**
 * Same-origin by default: Netlify proxies /api/* to the backend, which keeps the auth cookie first-party.
 * Set VITE_API_URL (e.g. "https://my-api.onrender.com") only to call a backend directly.
 */
export const BASE = `${(import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "")}/api/v1`;
let refreshing: Promise<string | null> | null = null;

/** Single-flight refresh: concurrent 401s share one rotation (rotation would otherwise trip reuse detection). */
export function refreshAccessToken(): Promise<string | null> {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: "POST", credentials: "include" })
    .then(async (r) => (r.ok ? ((await r.json()).access_token as string) : null))
    .catch(() => null)
    .finally(() => { refreshing = null; });
  return refreshing;
}

async function raw(path: string, init: RequestInit, token: string | null) {
  const headers = new Headers(init.headers);
  if (typeof init.body === "string") headers.set("Content-Type", "application/json"); // FormData sets its own boundary
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(BASE + path, { ...init, headers, credentials: "include" });
}

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  if (json !== undefined) rest.body = JSON.stringify(json);
  let res = await raw(path, rest, useAuth.getState().token);
  if (res.status === 401 && !path.startsWith("/auth/login") && !path.startsWith("/auth/refresh")) {
    const t = await refreshAccessToken();
    if (t) {
      useAuth.getState().setToken(t);
      res = await raw(path, rest, t);
    } else {
      useAuth.getState().clear();
    }
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const e = body?.error;
    throw new ApiError(res.status, e?.code ?? "error", e?.message ?? "Something went wrong", e?.fields);
  }
  return body as T;
}

/** Authenticated file download (the bearer token can't ride along on a plain <a href>). */
export async function download(path: string, filename: string, init: RequestInit & { json?: unknown } = {}) {
  const { json, ...rest } = init;
  if (json !== undefined) rest.body = JSON.stringify(json);
  let res = await raw(path, rest, useAuth.getState().token);
  if (res.status === 401) {
    const t = await refreshAccessToken();
    if (t) { useAuth.getState().setToken(t); res = await raw(path, rest, t); }
  }
  if (!res.ok) throw new ApiError(res.status, "download_failed", "Download failed");
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement("a"), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}
