import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

/**
 * Verifies a Google Sign-In ID token without extra dependencies: RS256 signature against Google's
 * published keys, issuer, audience (our OAuth client ids) and expiry.
 */
const CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);

type GoogleKey = JsonWebKey & { kid: string };
let cache: { keys: GoogleKey[]; expiresAt: number } | null = null;

async function googleKeys(forceRefresh = false) {
  if (!forceRefresh && cache && cache.expiresAt > Date.now()) return cache.keys;
  const response = await fetch(CERTS_URL, { cache: "no-store" });
  if (!response.ok) throw new Error(`Google certs ${response.status}`);
  const { keys } = await response.json() as { keys: GoogleKey[] };
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get("cache-control") ?? "")?.[1] ?? 3600);
  cache = { keys, expiresAt: Date.now() + Math.min(maxAge, 6 * 3600) * 1000 };
  return keys;
}

export type GoogleIdentity = { sub: string; email: string; emailVerified: boolean; name: string | null; picture: string | null };

export function googleClientIds() {
  return (process.env.GOOGLE_CLIENT_IDS ?? process.env.GOOGLE_WEB_CLIENT_ID ?? "").split(",").map((id) => id.trim()).filter(Boolean);
}

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

export async function verifyGoogleIdToken(idToken: string): Promise<GoogleIdentity | null> {
  const audiences = googleClientIds();
  if (!audiences.length) throw new Error("GOOGLE_CLIENT_IDS is not configured");
  const parts = idToken.split(".");
  if (parts.length !== 3) return null;
  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;
  try { header = decode(parts[0]); payload = decode(parts[1]); } catch { return null; }
  if (header.alg !== "RS256" || !header.kid) return null;

  let key = (await googleKeys()).find((candidate) => candidate.kid === header.kid);
  if (!key) key = (await googleKeys(true)).find((candidate) => candidate.kid === header.kid); // keys rotate
  if (!key) return null;
  const signatureOk = verify("RSA-SHA256", Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key, format: "jwk" }), Buffer.from(parts[2], "base64url"));
  if (!signatureOk) return null;

  const now = Math.floor(Date.now() / 1000);
  const aud = typeof payload.aud === "string" ? payload.aud : "";
  if (!ISSUERS.has(String(payload.iss)) || !audiences.includes(aud)) return null;
  if (typeof payload.exp !== "number" || payload.exp < now - 60) return null;
  if (typeof payload.sub !== "string" || typeof payload.email !== "string") return null;
  return {
    sub: payload.sub,
    email: payload.email.trim().toLowerCase(),
    emailVerified: payload.email_verified === true || payload.email_verified === "true",
    name: typeof payload.name === "string" ? payload.name : null,
    picture: typeof payload.picture === "string" ? payload.picture : null,
  };
}
