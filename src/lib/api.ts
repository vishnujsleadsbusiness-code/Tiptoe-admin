/**
 * Talks to the TIPTOE API (the tiptoeapi project). Every list, form and action in the admin panel
 * reads and saves its data through here; the API decides whether that is Firestore or MySQL.
 */

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4010").replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

let getToken: () => string | null = () => null;
let onUnauthorized: () => void = () => {};

/** Wired up by the auth store, so this file does not import it (no import loop). */
export function configureApi(opts: { token: () => string | null; unauthorized: () => void }) {
  getToken = opts.token;
  onUnauthorized = opts.unauthorized;
}

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export async function api<T>(method: Method, path: string, body?: unknown, opts: { auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const token = getToken();
  if (token && opts.auth !== false) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your internet connection or that the API is running.");
  }

  let json: { ok?: boolean; data?: T; error?: string } | null = null;
  try {
    json = await res.json();
  } catch {
    // not JSON (e.g. a proxy error page)
  }
  if (res.status === 401 && opts.auth !== false) onUnauthorized();
  if (!res.ok || !json?.ok) throw new ApiError(res.status, json?.error ?? `The server answered with an error (${res.status}).`);
  return json.data as T;
}

export const errorMessage = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");
