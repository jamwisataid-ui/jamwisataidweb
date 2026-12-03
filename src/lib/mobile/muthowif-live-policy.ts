import { MobileApiError } from "./api";

export type MuthowifSessionStatus = "scheduled" | "live" | "ended" | "cancelled";

// An ended session can be broadcast again by its assigned muthowif (the same rombongan often
// needs several guidance sessions); only a cancelled session is closed for good.
export function assertMuthowifSessionBroadcastable(status: MuthowifSessionStatus) {
  if (status === "cancelled") {
    throw new MobileApiError(409, "LIVE_SESSION_CANCELLED", "Sesi ini telah dibatalkan.");
  }
}

export function isMuthowifSessionRestart(status: MuthowifSessionStatus) {
  return status === "ended";
}

export function clampLiveListenerCount(listenerCount: number, capacity: number) {
  return Math.max(0, Math.min(Math.trunc(listenerCount), Math.max(0, capacity)));
}
