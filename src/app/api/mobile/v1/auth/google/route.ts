import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";

import { requireDatabase } from "@/db";
import { mobileAccounts, pilgrims } from "@/db/schema";
import { createMobileSession } from "@/lib/mobile/auth";
import { mobileData, mobileError, MobileApiError, requestMetadata } from "@/lib/mobile/api";
import { verifyGoogleIdToken } from "@/lib/mobile/google";
import { hitRateLimit } from "@/lib/mobile/rate-limit";

const schema = z.object({ idToken: z.string().min(100).max(4096) });

/**
 * "Masuk dengan Google". Signs in the jamaah whose account is linked to this Google account, or
 * links it by verified email when exactly one active jamaah has that email. Otherwise the app
 * continues to registration with the Google name/email prefilled (see /auth/register).
 */
export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new MobileApiError(400, "VALIDATION_ERROR", "Data masuk Google tidak lengkap.");
    const metadata = requestMetadata(request);
    if (await hitRateLimit(`mobile-google|${metadata.ipAddress ?? "unknown"}`, 10 * 60 * 1000, 20)) {
      throw new MobileApiError(429, "TOO_MANY_ATTEMPTS", "Terlalu banyak percobaan. Coba lagi dalam 10 menit.");
    }
    const identity = await verifyGoogleIdToken(parsed.data.idToken);
    if (!identity) throw new MobileApiError(401, "INVALID_GOOGLE_TOKEN", "Masuk dengan Google gagal. Silakan coba lagi.");
    if (!identity.emailVerified) throw new MobileApiError(403, "EMAIL_NOT_VERIFIED", "Email Google ini belum terverifikasi. Gunakan nomor WhatsApp dan PIN.");

    const database = requireDatabase();
    const signIn = async (accountId: string, pilgrim: typeof pilgrims.$inferSelect) => {
      await database.update(mobileAccounts).set({ status: "active", failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date(), updatedAt: new Date() }).where(eq(mobileAccounts.id, accountId));
      const tokens = await createMobileSession(accountId, metadata);
      return mobileData({ status: "signed_in" as const, tokens, user: { id: pilgrim.id, fullName: pilgrim.fullName, whatsapp: pilgrim.whatsapp, email: pilgrim.email ?? null } });
    };

    // 1. Already linked.
    const [linked] = await database.select({ account: mobileAccounts, pilgrim: pilgrims })
      .from(mobileAccounts).innerJoin(pilgrims, eq(mobileAccounts.pilgrimId, pilgrims.id))
      .where(and(eq(mobileAccounts.googleSub, identity.sub), eq(mobileAccounts.role, "jamaah"))).limit(1);
    if (linked) {
      if (linked.account.status === "revoked" || linked.pilgrim.status !== "active") throw new MobileApiError(403, "ACCOUNT_REVOKED", "Akses akun ini sudah dicabut. Hubungi admin Jam Wisata.");
      return signIn(linked.account.id, linked.pilgrim);
    }

    // 2. Match by verified email. Families often share one email, so only link an unambiguous match.
    const matches = await database.select().from(pilgrims)
      .where(and(eq(pilgrims.status, "active"), sql`lower(trim(${pilgrims.email})) = ${identity.email}`));
    if (matches.length > 1) {
      throw new MobileApiError(409, "EMAIL_SHARED", "Email ini terdaftar untuk beberapa jamaah. Silakan masuk dengan nomor WhatsApp dan PIN masing-masing.");
    }
    if (matches.length === 1) {
      const pilgrim = matches[0];
      const account = await database.query.mobileAccounts.findFirst({ where: eq(mobileAccounts.pilgrimId, pilgrim.id) });
      if (account?.status === "revoked") throw new MobileApiError(403, "ACCOUNT_REVOKED", "Akses akun ini sudah dicabut. Hubungi admin Jam Wisata.");
      if (account?.googleSub && account.googleSub !== identity.sub) {
        throw new MobileApiError(409, "GOOGLE_MISMATCH", "Akun jamaah ini sudah terhubung dengan akun Google lain. Masuk dengan nomor WhatsApp dan PIN.");
      }
      if (account) {
        await database.update(mobileAccounts).set({ googleSub: identity.sub, updatedAt: new Date() }).where(eq(mobileAccounts.id, account.id));
        return signIn(account.id, pilgrim);
      }
      // Jamaah entered by admin with this email but never activated: the verified email is the proof.
      const [created] = await database.insert(mobileAccounts).values({ pilgrimId: pilgrim.id, status: "active", activatedAt: new Date(), source: "google", googleSub: identity.sub, verifiedAt: new Date() }).returning();
      return signIn(created.id, pilgrim);
    }

    // 3. New jamaah: the app shows the registration form prefilled with this profile.
    return mobileData({ status: "needs_registration" as const, profile: { fullName: identity.name ?? "", email: identity.email } });
  } catch (error) {
    return mobileError(error, "google-sign-in");
  }
}
