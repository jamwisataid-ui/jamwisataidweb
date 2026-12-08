import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

import { requireDatabase } from "@/db";
import { authRateLimits } from "@/db/schema";

/**
 * Fixed-window counter in `auth_rate_limits`. Returns true when the caller is already over the
 * limit (and does not count that attempt); otherwise records the attempt and returns false.
 */
export async function hitRateLimit(key: string, windowMs: number, max: number) {
  const database = requireDatabase();
  const now = Date.now();
  const rate = await database.query.authRateLimits.findFirst({ where: eq(authRateLimits.key, key) });
  const active = Boolean(rate && now - rate.lastRequest < windowMs);
  if (active && rate!.count >= max) return true;
  const count = active ? rate!.count + 1 : 1;
  await database.insert(authRateLimits).values({ id: rate?.id ?? randomUUID(), key, count, lastRequest: now }).onConflictDoUpdate({
    target: authRateLimits.key,
    set: { count, lastRequest: now },
  });
  return false;
}

export async function clearRateLimit(key: string) {
  await requireDatabase().delete(authRateLimits).where(eq(authRateLimits.key, key));
}

/**
 * Per-account ceiling on wrong PINs, on top of the caller-scoped limit in the login route.
 * The threshold is deliberately high: a lock on the victim's account is itself an attack (anyone
 * with a jamaah's WhatsApp number could keep them out), so it only exists to cap a distributed
 * brute force. 20 misses lock for 1 hour, each further miss doubles it (max 24 hours). Lupa PIN,
 * Google sign-in and the admin "Buka kunci" all clear it, so the real jamaah is never stuck.
 */
export const LOCK_THRESHOLD = 20;
export function lockDurationMs(failedAttempts: number) {
  if (failedAttempts < LOCK_THRESHOLD) return 0;
  const minutes = 60 * 2 ** (failedAttempts - LOCK_THRESHOLD);
  return Math.min(minutes, 24 * 60) * 60 * 1000;
}

export function lockMessage(until: Date) {
  const minutes = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 60000));
  const wait = minutes >= 60 ? `${Math.ceil(minutes / 60)} jam` : `${minutes} menit`;
  return `Akun dikunci sementara karena PIN salah berulang kali. Coba lagi dalam ${wait}, atau gunakan Lupa PIN.`;
}
