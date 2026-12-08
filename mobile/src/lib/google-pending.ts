import { create } from "zustand";

/**
 * A Google sign-in that found no jamaah yet. The registration form uses it to prefill the name,
 * lock the verified email and link the new account. Google ID tokens live about an hour, so a
 * pending profile older than 50 minutes is treated as gone.
 */
type PendingGoogle = { fullName: string; email: string; idToken: string; createdAt: number };
const TTL_MS = 50 * 60 * 1000;

export const useGooglePending = create<{ pending: PendingGoogle | null; set: (value: Omit<PendingGoogle, "createdAt">) => void; clear: () => void }>((set) => ({
  pending: null,
  set: (value) => set({ pending: { ...value, createdAt: Date.now() } }),
  clear: () => set({ pending: null }),
}));

export function freshGooglePending(pending: PendingGoogle | null) {
  return pending && Date.now() - pending.createdAt < TTL_MS ? pending : null;
}
