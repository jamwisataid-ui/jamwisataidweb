import { and, desc, eq, gt, isNull } from "drizzle-orm";

import { requireDatabase } from "@/db";
import { mobileAccounts, mobilePinResetCodes, mobileSessions } from "@/db/schema";
import { hashPassword } from "@/lib/password";
import { createMobileSession } from "@/lib/mobile/auth";
import { mobileData, mobileError, MobileApiError, requestMetadata, zodFieldErrors } from "@/lib/mobile/api";
import { findJamaahByWhatsapp, hashResetCode, RESET_CODE_MAX_ATTEMPTS } from "@/lib/mobile/pin-reset";
import { pinResetConfirmSchema } from "@/lib/mobile/validation";

const INVALID = "Kode salah atau sudah kedaluwarsa. Minta kode baru jika perlu.";

/** Step 2 of "Lupa PIN": a valid emailed code sets the new PIN, unlocks the account and signs out other devices. */
export async function POST(request: Request) {
  try {
    const parsed = pinResetConfirmSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new MobileApiError(400, "VALIDATION_ERROR", "Periksa kode dan PIN baru.", zodFieldErrors(parsed.error));
    const { whatsapp, code, pin } = parsed.data;
    const database = requireDatabase();

    const found = await findJamaahByWhatsapp(whatsapp);
    if (!found || found.account.status === "revoked") throw new MobileApiError(400, "INVALID_CODE", INVALID, { code: [INVALID] });
    const accountId = found.account.id;
    const [latest] = await database.select().from(mobilePinResetCodes)
      .where(and(eq(mobilePinResetCodes.accountId, accountId), isNull(mobilePinResetCodes.usedAt), gt(mobilePinResetCodes.expiresAt, new Date())))
      .orderBy(desc(mobilePinResetCodes.createdAt)).limit(1);
    if (!latest || latest.attempts >= RESET_CODE_MAX_ATTEMPTS) throw new MobileApiError(400, "INVALID_CODE", INVALID, { code: [INVALID] });

    if (latest.codeHash !== hashResetCode(accountId, code)) {
      const attempts = latest.attempts + 1;
      await database.update(mobilePinResetCodes).set({ attempts, usedAt: attempts >= RESET_CODE_MAX_ATTEMPTS ? new Date() : null }).where(eq(mobilePinResetCodes.id, latest.id));
      const left = RESET_CODE_MAX_ATTEMPTS - attempts;
      const message = left > 0 ? `Kode salah. Sisa ${left} kali percobaan.` : "Kode salah terlalu sering. Minta kode baru.";
      throw new MobileApiError(400, "INVALID_CODE", message, { code: [message] });
    }

    const pinHash = await hashPassword(pin);
    await database.update(mobilePinResetCodes).set({ usedAt: new Date() }).where(eq(mobilePinResetCodes.id, latest.id));
    await database.update(mobileAccounts).set({ pinHash, status: "active", failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() }).where(eq(mobileAccounts.id, accountId));
    await database.update(mobileSessions).set({ revokedAt: new Date() }).where(and(eq(mobileSessions.accountId, accountId), isNull(mobileSessions.revokedAt)));
    const tokens = await createMobileSession(accountId, requestMetadata(request));
    return mobileData({ tokens, user: { id: found.pilgrim.id, fullName: found.pilgrim.fullName, whatsapp: found.pilgrim.whatsapp, email: found.pilgrim.email ?? null } });
  } catch (error) {
    return mobileError(error, "pin-reset-confirm");
  }
}
