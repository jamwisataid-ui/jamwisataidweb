import { generateKeyPairSync, sign } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { hashResetCode, maskEmail, generateResetCode } from "@/lib/mobile/pin-reset";
import { LOCK_THRESHOLD, lockDurationMs } from "@/lib/mobile/rate-limit";
import { verifyGoogleIdToken } from "@/lib/mobile/google";

describe("PIN reset helpers", () => {
  it("masks emails enough to recognise but not to harvest", () => {
    expect(maskEmail("budi.santoso@gmail.com")).toBe("bu***o@gmail.com");
    expect(maskEmail("ab@x.id")).toBe("a***@x.id");
    expect(maskEmail("not-an-email")).toBe("***");
  });

  it("generates 6-digit codes and hashes them per account", () => {
    for (let i = 0; i < 50; i++) expect(generateResetCode()).toMatch(/^\d{6}$/);
    expect(hashResetCode("a", "123456")).not.toBe(hashResetCode("b", "123456"));
    expect(hashResetCode("a", "123456")).toBe(hashResetCode("a", "123456"));
  });

  it("only locks an account after many misses, then escalates up to a day", () => {
    expect(lockDurationMs(LOCK_THRESHOLD - 1)).toBe(0);
    expect(lockDurationMs(LOCK_THRESHOLD)).toBe(60 * 60 * 1000);
    expect(lockDurationMs(LOCK_THRESHOLD + 1)).toBe(2 * 60 * 60 * 1000);
    expect(lockDurationMs(LOCK_THRESHOLD + 30)).toBe(24 * 60 * 60 * 1000);
  });
});

describe("Google ID token verification", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test-kid", alg: "RS256", use: "sig" };
  const now = Math.floor(Date.now() / 1000);
  const base = { iss: "https://accounts.google.com", aud: "web-client.apps.googleusercontent.com", sub: "1234567890", email: "Jamaah@Gmail.com", email_verified: true, name: "Jamaah Uji", exp: now + 3600, iat: now };
  const token = (payload: object, kid = "test-kid") => {
    const head = Buffer.from(JSON.stringify({ alg: "RS256", kid, typ: "JWT" })).toString("base64url");
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    return `${head}.${body}.${sign("RSA-SHA256", Buffer.from(`${head}.${body}`), privateKey).toString("base64url")}`;
  };

  vi.stubEnv("GOOGLE_CLIENT_IDS", "web-client.apps.googleusercontent.com");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }), { headers: { "cache-control": "public, max-age=3600" } })));
  afterEach(() => vi.clearAllMocks());

  it("accepts a valid token and normalises the email", async () => {
    expect(await verifyGoogleIdToken(token(base))).toEqual({ sub: "1234567890", email: "jamaah@gmail.com", emailVerified: true, name: "Jamaah Uji", picture: null });
  });

  it("rejects the wrong audience, issuer, an expired token or a forged signature", async () => {
    expect(await verifyGoogleIdToken(token({ ...base, aud: "someone-else" }))).toBeNull();
    expect(await verifyGoogleIdToken(token({ ...base, iss: "https://evil.example" }))).toBeNull();
    expect(await verifyGoogleIdToken(token({ ...base, exp: now - 3600 }))).toBeNull();
    const [head, body] = token(base).split(".");
    const forged = Buffer.from(JSON.stringify({ ...base, sub: "attacker" })).toString("base64url");
    expect(await verifyGoogleIdToken(`${head}.${forged}.${token(base).split(".")[2]}`)).toBeNull();
    expect(await verifyGoogleIdToken(`${head}.${body}`)).toBeNull();
    expect(await verifyGoogleIdToken(token(base, "unknown-kid"))).toBeNull();
  });
});
