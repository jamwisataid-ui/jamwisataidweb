import { useAuthStore } from "@/lib/auth-store";
import { PageHero } from "@/components/page-hero";

/** Header for the account tab; the profile/guest card overlaps its bottom edge by 51px. */
export function AccountHeader() {
  const isMuthowif = useAuthStore((state) => state.user?.role === "muthowif");
  return isMuthowif
    ? <PageHero eyebrow="AREA MUTHOWIF" title="Akun Saya" subtitle="Panel siaran dan rombongan Anda." overlap={51} />
    : <PageHero eyebrow="AREA JAMAAH" title="Akun Saya" subtitle="Profil, dokumen, dan perjalanan Anda." overlap={51} />;
}
