import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { Resend } from "resend";

import { requireDatabase } from "@/db";
import { mobileAccounts, pilgrims } from "@/db/schema";
import { normalizeWhatsapp } from "@/lib/management/validation";
import { hashMobileToken } from "@/lib/mobile/auth";

export const RESET_CODE_TTL_MINUTES = 10;
export const RESET_CODE_MAX_ATTEMPTS = 5;

/** The active jamaah account (and its pilgrim record) behind a normalized WhatsApp number. */
export async function findJamaahByWhatsapp(whatsapp: string) {
  const rows = await requireDatabase().select({ account: mobileAccounts, pilgrim: pilgrims })
    .from(mobileAccounts)
    .innerJoin(pilgrims, eq(mobileAccounts.pilgrimId, pilgrims.id))
    .where(eq(pilgrims.status, "active"));
  return rows.find((row) => normalizeWhatsapp(row.pilgrim.whatsapp) === whatsapp) ?? null;
}

export const generateResetCode = () => randomInt(0, 1_000_000).toString().padStart(6, "0");

/** Codes are hashed with the account id so the same 6 digits never hash alike across accounts. */
export const hashResetCode = (accountId: string, code: string) => hashMobileToken(`pin-reset:${accountId}:${code}`);

/** "budi.santoso@gmail.com" → "bu***o@gmail.com": enough for the jamaah to recognise, not to harvest. */
export function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!domain) return "***";
  const visible = name.length <= 2 ? name.slice(0, 1) : `${name.slice(0, 2)}***${name.slice(-1)}`;
  return `${visible}${name.length <= 2 ? "***" : ""}@${domain}`;
}

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export async function sendResetCodeEmail(to: string, fullName: string, code: string) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  const spaced = code.split("").join(" ");
  return resend.emails.send({
    from: process.env.EMAIL_FROM!,
    to,
    subject: `${code} adalah kode untuk mengatur ulang PIN Jam Wisata`,
    text: `Assalamu'alaikum ${fullName},\n\nKode untuk membuat PIN baru aplikasi Jam Wisata: ${code}\n\nKode berlaku ${RESET_CODE_TTL_MINUTES} menit. Jangan berikan kode ini kepada siapa pun, termasuk yang mengaku dari Jam Wisata.\n\nJika Anda tidak meminta pengaturan ulang PIN, abaikan email ini. PIN Anda tetap aman.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#17243a"><div style="background:#071a35;padding:24px;text-align:center"><strong style="color:#fff;font-size:22px;letter-spacing:4px">JAM WISATA</strong></div><div style="padding:30px;border:1px solid #dedbd2"><p style="font-size:16px;line-height:1.7;margin:0 0 6px">Assalamu'alaikum ${escapeHtml(fullName)},</p><p style="font-size:16px;line-height:1.7;margin:0">Gunakan kode berikut di aplikasi Jam Wisata untuk membuat PIN baru:</p><p style="margin:26px 0;text-align:center"><span style="display:inline-block;background:#f6efdc;border:1px solid #e2c46c;border-radius:12px;padding:16px 26px;font-size:32px;font-weight:700;letter-spacing:8px;color:#071a35">${spaced}</span></p><p style="font-size:14px;line-height:1.6;color:#6f7887">Kode berlaku ${RESET_CODE_TTL_MINUTES} menit. <strong>Jangan berikan kode ini kepada siapa pun</strong>, termasuk yang mengaku dari Jam Wisata.</p><p style="font-size:14px;line-height:1.6;color:#6f7887">Jika Anda tidak meminta pengaturan ulang PIN, abaikan email ini. PIN Anda tetap aman.</p></div></div>`,
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}
