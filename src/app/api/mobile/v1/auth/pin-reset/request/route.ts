import { and, eq, isNull } from "drizzle-orm";

import { requireDatabase } from "@/db";
import { mobilePinResetCodes } from "@/db/schema";
import { mobileData, mobileError, MobileApiError, requestMetadata, zodFieldErrors } from "@/lib/mobile/api";
import { emailConfigured, findJamaahByWhatsapp, generateResetCode, hashResetCode, maskEmail, RESET_CODE_TTL_MINUTES, sendResetCodeEmail } from "@/lib/mobile/pin-reset";
import { hitRateLimit } from "@/lib/mobile/rate-limit";
import { pinResetRequestSchema } from "@/lib/mobile/validation";

/**
 * Step 1 of "Lupa PIN". With an email on file a code is emailed; otherwise the app routes the
 * jamaah to an admin over WhatsApp. Unknown numbers get the same "admin" answer as accounts
 * without email, so this endpoint cannot be used to discover who is registered.
 */
export async function POST(request: Request) {
  try {
    const parsed = pinResetRequestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new MobileApiError(400, "VALIDATION_ERROR", "Periksa nomor WhatsApp.", zodFieldErrors(parsed.error));
    const { whatsapp } = parsed.data;
    const ip = requestMetadata(request).ipAddress ?? "unknown";
    if (await hitRateLimit(`pin-reset-request|${ip}`, 30 * 60 * 1000, 10) || await hitRateLimit(`pin-reset-request|${whatsapp}`, 30 * 60 * 1000, 3)) {
      throw new MobileApiError(429, "TOO_MANY_ATTEMPTS", "Permintaan kode terlalu sering. Coba lagi dalam 30 menit.");
    }

    const found = await findJamaahByWhatsapp(whatsapp);
    const email = found?.pilgrim.email?.trim();
    if (!found || !email || found.account.status === "revoked" || found.account.role !== "jamaah" || !emailConfigured()) {
      return mobileData({ channel: "admin" as const });
    }

    const database = requireDatabase();
    const code = generateResetCode();
    // Only the newest code is valid.
    await database.update(mobilePinResetCodes).set({ usedAt: new Date() }).where(and(eq(mobilePinResetCodes.accountId, found.account.id), isNull(mobilePinResetCodes.usedAt)));
    const [row] = await database.insert(mobilePinResetCodes).values({
      accountId: found.account.id,
      codeHash: hashResetCode(found.account.id, code),
      expiresAt: new Date(Date.now() + RESET_CODE_TTL_MINUTES * 60 * 1000),
    }).returning();

    const { error } = await sendResetCodeEmail(email, found.pilgrim.fullName, code);
    if (error) {
      await database.delete(mobilePinResetCodes).where(eq(mobilePinResetCodes.id, row.id));
      console.error("PIN reset email failed:", error.message);
      throw new MobileApiError(502, "EMAIL_FAILED", "Email kode belum dapat dikirim. Coba lagi sebentar lagi atau hubungi admin.");
    }
    return mobileData({ channel: "email" as const, maskedEmail: maskEmail(email), expiresInMinutes: RESET_CODE_TTL_MINUTES });
  } catch (error) {
    return mobileError(error, "pin-reset-request");
  }
}
