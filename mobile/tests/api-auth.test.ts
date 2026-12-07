import { beforeEach, describe, expect, it, vi } from "vitest";

type Tokens = { accessToken: string; refreshToken: string; accessExpiresAt: string; refreshExpiresAt: string };
type User = { id: string; fullName: string; role?: "jamaah" | "muthowif" };

const state: { tokens: Tokens | null; user: User | null; signOut: ReturnType<typeof vi.fn>; setTokens: (tokens: Tokens) => Promise<void> } = {
  tokens: null,
  user: null,
  signOut: vi.fn(async () => { state.tokens = null; state.user = null; }),
  setTokens: async (tokens) => { state.tokens = tokens; },
};

vi.mock("../src/lib/auth-store", () => ({ useAuthStore: { getState: () => state } }));

const { api } = await import("../src/lib/api");

const later = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
const tokens = (n: number): Tokens => ({ accessToken: `access-${n}`, refreshToken: `refresh-${n}`, accessExpiresAt: later(15), refreshExpiresAt: later(60 * 24) });
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("mobile api auth handling", () => {
  beforeEach(() => {
    state.tokens = tokens(1);
    state.user = { id: "u1", fullName: "Muthowif Demo", role: "muthowif" };
    state.signOut.mockClear();
  });

  it("does not refresh or sign out when a muthowif token hits a jamaah endpoint", async () => {
    const fetchMock = vi.fn(async (url: string) => url.endsWith("/auth/refresh") ? json(200, { data: { tokens: tokens(2) } }) : json(401, { error: { code: "SESSION_EXPIRED", message: "Sesi berakhir." } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(api("/journey")).rejects.toMatchObject({ status: 401 });
    expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith("/auth/refresh"))).toBe(false);
    expect(state.signOut).not.toHaveBeenCalled();
    expect(state.tokens?.accessToken).toBe("access-1");
  });

  it("shares one refresh between parallel 401s and keeps the session", async () => {
    state.user = { id: "j1", fullName: "Jamaah", role: "jamaah" };
    let refreshCalls = 0;
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/refresh")) {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return json(200, { data: { tokens: tokens(2) } });
      }
      const auth = new Headers(init?.headers).get("authorization");
      return auth === "Bearer access-2" ? json(200, { data: { ok: true } }) : json(401, { error: { code: "SESSION_EXPIRED" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(Promise.all([api("/journey"), api("/notifications")])).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(refreshCalls).toBe(1);
    expect(state.signOut).not.toHaveBeenCalled();
  });

  it("renews an access token that is about to expire before calling a muthowif endpoint", async () => {
    state.tokens = { ...tokens(1), accessExpiresAt: later(0.5) };
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url.endsWith("/auth/refresh")) return json(200, { data: { tokens: tokens(2) } });
      const auth = new Headers(init?.headers).get("authorization");
      return auth === "Bearer access-2" ? json(200, { data: [] }) : json(403, { error: { code: "MUTHOWIF_REQUIRED" } });
    });
    vi.stubGlobal("fetch", fetchMock);
    await expect(api("/muthowif/sessions")).resolves.toEqual([]);
    expect(state.tokens?.accessToken).toBe("access-2");
  });

  it("signs out when the refresh token itself is rejected", async () => {
    state.user = { id: "j1", fullName: "Jamaah", role: "jamaah" };
    const fetchMock = vi.fn(async (url: string) => url.endsWith("/auth/refresh") ? json(401, { error: { code: "SESSION_EXPIRED" } }) : json(401, { error: { code: "SESSION_EXPIRED" } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(api("/journey")).rejects.toMatchObject({ status: 401 });
    expect(state.signOut).toHaveBeenCalledTimes(1);
  });
});
