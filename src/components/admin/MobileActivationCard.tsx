"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Copy, ExternalLink, KeyRound, LockOpen, RotateCcw, ShieldOff } from "lucide-react";

type Status = { status: string; activatedAt: string | null; invitationExpiresAt: string | null; source: "admin" | "self" | "google" | null; verifiedAt: string | null; googleLinked: boolean; lockedUntil: string | null };

export function MobileActivationCard({ pilgrimId }: { pilgrimId: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [links, setLinks] = useState<{ activationUrl: string; whatsappUrl: string } | null>(null);
  const load = async () => { const response = await fetch(`/api/admin/mobile/activation/${pilgrimId}`); if (response.ok) setStatus(await response.json()); };
  useEffect(() => {
    let active = true;
    void fetch(`/api/admin/mobile/activation/${pilgrimId}`).then(async (response) => {
      if (active && response.ok) setStatus(await response.json());
    });
    return () => { active = false; };
  }, [pilgrimId]);
  const invite = async () => {
    setBusy(true); setMessage("");
    const response = await fetch(`/api/admin/mobile/activation/${pilgrimId}`, { method: "POST" });
    const payload = await response.json();
    if (!response.ok) setMessage(payload.error || "Link aktivasi gagal dibuat.");
    else { setLinks(payload); setMessage("Link baru siap dikirim dan berlaku 24 jam."); await load(); }
    setBusy(false);
  };
  const patch = async (action: "verify" | "unlock", done: string) => {
    setBusy(true); setMessage("");
    const response = await fetch(`/api/admin/mobile/activation/${pilgrimId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action }) });
    setMessage(response.ok ? done : "Perubahan gagal disimpan."); await load(); setBusy(false);
  };
  const revoke = async () => {
    setBusy(true); setMessage("");
    const response = await fetch(`/api/admin/mobile/activation/${pilgrimId}`, { method: "DELETE" });
    setMessage(response.ok ? "Akses aplikasi jamaah sudah dicabut." : "Akses gagal dicabut.");
    setLinks(null); await load(); setBusy(false);
  };
  const active = status?.status === "active";
  const unverified = active && status?.source === "self" && !status.verifiedAt;
  const sourceLabel = status?.source === "self" ? "Daftar sendiri di aplikasi" : status?.source === "google" ? "Daftar dengan Google" : status?.source === "admin" ? "Diaktifkan admin" : null;
  return <div className="management-mobile-activation">
    <div>
      <span className={`management-status ${active && !unverified ? "good" : "pending"}`}>{active ? (unverified ? "Aktif · belum diverifikasi" : "Aplikasi aktif") : status?.status === "revoked" ? "Akses dicabut" : "Belum aktif"}</span>
      {sourceLabel ? <small> {sourceLabel}{status?.googleLinked ? " · terhubung Google" : ""}</small> : null}
      <p>{unverified
        ? "Akun ini dibuat sendiri oleh pemilik nomor tanpa verifikasi. Pastikan nomor WhatsApp benar milik jamaah ini, lalu tandai terverifikasi. Jika bukan, cabut akses."
        : active
          ? "Jika jamaah lupa PIN dan tidak punya email, kirim link reset PIN. Link hanya bisa dipakai sekali dan mengeluarkan akun dari perangkat lain."
          : "Aktivasi menghubungkan aplikasi ke data jamaah ini. Link hanya bisa dipakai sekali."}</p>
      {status?.lockedUntil ? <p className="management-form-note">Akun terkunci sementara karena PIN salah berulang kali sampai {new Date(status.lockedUntil).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}.</p> : null}
    </div>
    <div className="management-mobile-activation-actions">
      {unverified ? <button type="button" disabled={busy} onClick={() => patch("verify", "Akun ditandai terverifikasi.")} className="management-primary-button"><BadgeCheck /> Tandai terverifikasi</button> : null}
      <button type="button" disabled={busy} onClick={invite} className={unverified ? "management-secondary-button" : "management-primary-button"}>{active ? <RotateCcw /> : <KeyRound />}{active ? "Kirim link reset PIN" : "Buat link aktivasi"}</button>
      {status?.lockedUntil ? <button type="button" disabled={busy} onClick={() => patch("unlock", "Kunci akun dibuka.")} className="management-secondary-button"><LockOpen /> Buka kunci</button> : null}
      {active ? <button type="button" disabled={busy} onClick={revoke} className="management-secondary-button"><ShieldOff /> Cabut akses</button> : null}
    </div>
    {links ? <div className="management-mobile-activation-link"><code>{links.activationUrl}</code><button type="button" onClick={() => navigator.clipboard.writeText(links.activationUrl)}><Copy /> Salin</button><a href={links.whatsappUrl} target="_blank" rel="noreferrer"><ExternalLink /> Kirim via WhatsApp</a></div> : null}
    {message ? <small>{message}</small> : null}
  </div>;
}
