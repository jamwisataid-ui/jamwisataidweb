import { eq } from "drizzle-orm";
import { z } from "zod";

import { requireDatabase } from "@/db";
import { pilgrims } from "@/db/schema";
import { requireMobileSession } from "@/lib/mobile/auth";
import { mobileData, mobileError, MobileApiError, zodFieldErrors } from "@/lib/mobile/api";

const schema = z.object({ email: z.string().trim().toLowerCase().email("Format email tidak valid.").max(254).or(z.literal("")) });

/** Lets a signed-in jamaah add or change the email used for "Lupa PIN" without touching other data. */
export async function PUT(request: Request) {
  try {
    const { pilgrim } = await requireMobileSession(request);
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new MobileApiError(400, "VALIDATION_ERROR", "Periksa alamat email.", zodFieldErrors(parsed.error));
    const email = parsed.data.email || null;
    await requireDatabase().update(pilgrims).set({ email, updatedAt: new Date() }).where(eq(pilgrims.id, pilgrim.id));
    return mobileData({ email });
  } catch (error) {
    return mobileError(error, "me-email");
  }
}
