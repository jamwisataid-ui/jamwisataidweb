import { useAuthStore, type Tokens } from "./auth-store";

const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://www.jamwisata.id/api/mobile/v1").replace(/\/$/, "");
type ApiEnvelope<T> = { data: T; meta?: Record<string, unknown> };
type ApiFailure = { error?: { code?: string; message?: string; fieldErrors?: Record<string, string[]> } };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public fieldErrors?: Record<string, string[]>) { super(message); }
}

// One refresh at a time: refresh tokens rotate, so two parallel refreshes with the same token
// would revoke each other and the loser used to sign the user out.
let refreshing: Promise<string> | null = null;

async function runRefresh(refreshToken: string) {
  const response = await fetch(`${API_URL}/auth/refresh`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ refreshToken }) });
  if (!response.ok) throw new ApiError(response.status, "REFRESH_FAILED", "Sesi berakhir. Silakan masuk kembali.");
  const payload = await response.json() as ApiEnvelope<{ tokens: Tokens }>;
  await useAuthStore.getState().setTokens(payload.data.tokens);
  return payload.data.tokens.accessToken;
}

function refresh(refreshToken: string) {
  refreshing ??= runRefresh(refreshToken).finally(() => { refreshing = null; });
  return refreshing;
}

async function refreshOrSignOut(refreshToken: string) {
  try { return await refresh(refreshToken); }
  catch (error) {
    // Sign out only when the refresh token we tried is still the stored one. If another request
    // rotated it in the meantime, the session is fine and this request just retries with the new token.
    const current = useAuthStore.getState().tokens;
    if (current?.refreshToken && current.refreshToken !== refreshToken) return current.accessToken;
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await useAuthStore.getState().signOut();
    throw error;
  }
}

const EXPIRY_MARGIN_MS = 60_000;

export async function api<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const isAuthPath = path.startsWith("/auth/");
  let tokens = useAuthStore.getState().tokens;
  // Muthowif endpoints answer an expired token with 403, so renew access tokens shortly before they expire
  // instead of waiting for a 401 that never comes.
  if (tokens?.refreshToken && !isAuthPath && new Date(tokens.accessExpiresAt).getTime() - Date.now() < EXPIRY_MARGIN_MS) {
    await refreshOrSignOut(tokens.refreshToken).catch(() => undefined);
    tokens = useAuthStore.getState().tokens;
  }
  const headers = new Headers(init.headers);
  if (!(init.body instanceof FormData)) headers.set("content-type", "application/json");
  if (tokens?.accessToken) headers.set("authorization", `Bearer ${tokens.accessToken}`);
  let response = await fetch(`${API_URL}${path}`, { ...init, headers });
  // A muthowif token is rejected by jamaah endpoints with 401; that is a role mismatch, not an expired
  // session, so it must not trigger a refresh (and never a sign-out).
  const roleMismatch = useAuthStore.getState().user?.role === "muthowif" && !path.startsWith("/muthowif/");
  if (response.status === 401 && retry && tokens?.refreshToken && !isAuthPath && !roleMismatch) {
    try {
      headers.set("authorization", `Bearer ${await refreshOrSignOut(tokens.refreshToken)}`);
      response = await fetch(`${API_URL}${path}`, { ...init, headers });
    } catch { /* signed out above when the session is really gone; surface the original 401 below */ }
  }
  const payload = await response.json().catch(() => ({})) as ApiEnvelope<T> & ApiFailure;
  if (!response.ok) throw new ApiError(response.status, payload.error?.code || "REQUEST_FAILED", payload.error?.message || "Terjadi kendala. Silakan coba lagi.", payload.error?.fieldErrors);
  return payload.data;
}

export { API_URL };
