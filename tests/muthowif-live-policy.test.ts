import { describe, expect, it } from "vitest";

import { MobileApiError } from "../src/lib/mobile/api";
import { assertMuthowifSessionBroadcastable, clampLiveListenerCount, isMuthowifSessionRestart } from "../src/lib/mobile/muthowif-live-policy";

describe("muthowif live policy", () => {
  it.each(["scheduled", "live", "ended"] as const)("allows a %s session to connect", (status) => {
    expect(() => assertMuthowifSessionBroadcastable(status)).not.toThrow();
  });

  it("rejects a cancelled session", () => {
    expect.assertions(2);
    try { assertMuthowifSessionBroadcastable("cancelled"); }
    catch (error) { expect(error).toBeInstanceOf(MobileApiError); expect((error as MobileApiError).code).toBe("LIVE_SESSION_CANCELLED"); }
  });

  it("treats only an ended session as a restart", () => {
    expect(isMuthowifSessionRestart("ended")).toBe(true);
    expect(isMuthowifSessionRestart("scheduled")).toBe(false);
    expect(isMuthowifSessionRestart("live")).toBe(false);
  });

  it("keeps listener metrics inside room capacity", () => {
    expect(clampLiveListenerCount(38, 45)).toBe(38);
    expect(clampLiveListenerCount(80, 45)).toBe(45);
    expect(clampLiveListenerCount(-2, 45)).toBe(0);
  });
});
