import { PageHero } from "@/components/page-hero";

/** Header for the account tab; the profile/guest card overlaps its bottom edge by 51px. */
export function AccountHeader() {
  return <PageHero eyebrow="AREA JAMAAH" title="Akun Saya" subtitle="Profil, dokumen, dan perjalanan Anda." overlap={51} />;
}
