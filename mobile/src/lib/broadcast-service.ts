import { requireOptionalNativeModule } from "expo";
import { Platform } from "react-native";

type BroadcastServiceModule = { start(title: string, body: string): boolean; stop(): boolean };

// Android only, and optional: builds made before the native module existed (and the web preview)
// simply skip the foreground service instead of crashing when they receive this code over the air.
const native = Platform.OS === "android" ? requireOptionalNativeModule<BroadcastServiceModule>("BroadcastService") : null;

/** Shows the ongoing "siaran berlangsung" notification and keeps the microphone alive in the background. */
export function startBroadcastService(sessionTitle: string) {
  try { return native?.start("Siaran Live Muthowif berlangsung", `${sessionTitle} · Ketuk untuk kembali ke panel siaran`) ?? false; }
  catch { return false; }
}

export function stopBroadcastService() {
  try { return native?.stop() ?? false; }
  catch { return false; }
}
