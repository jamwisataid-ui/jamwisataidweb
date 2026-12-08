import { Platform, TurboModuleRegistry } from "react-native";

/**
 * Google Sign-In, loaded lazily. The same JS bundle reaches app builds that were compiled before
 * the native module existed (over-the-air updates share one runtime), and importing the library
 * there would crash at startup. So the button only appears when the native module is present and
 * a web client id is configured.
 */
// OAuth "Web application" client id (Google Cloud project jam-wisata-app): the audience of the ID
// token the server verifies. Client ids are public; the client secret is never used by the app.
const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || "669577103338-u8a69v9tjs41ic6u7a9t9mj540j1nd2k.apps.googleusercontent.com";

// Apple requires "Sign in with Apple" whenever Google sign-in is offered on iOS; until that is
// added, the Google button is Android-only.
export const googleSignInAvailable = Platform.OS === "android" && Boolean(WEB_CLIENT_ID) && TurboModuleRegistry.get("RNGoogleSignin") != null;

type GoogleModule = typeof import("@react-native-google-signin/google-signin");
let configured = false;

function load(): GoogleModule {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const google = require("@react-native-google-signin/google-signin") as GoogleModule;
  if (!configured) {
    google.GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, offlineAccess: false });
    configured = true;
  }
  return google;
}

export type GoogleResult = { status: "success"; idToken: string } | { status: "cancelled" } | { status: "error"; message: string };

export async function signInWithGoogle(): Promise<GoogleResult> {
  if (!googleSignInAvailable) return { status: "error", message: "Masuk dengan Google belum tersedia di perangkat ini." };
  const { GoogleSignin, isErrorWithCode, statusCodes } = load();
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Always show the account picker, so a shared family phone can choose the right Google account.
    await GoogleSignin.signOut().catch(() => undefined);
    const response = await GoogleSignin.signIn();
    if (response.type === "cancelled") return { status: "cancelled" };
    const idToken = response.data.idToken;
    if (!idToken) return { status: "error", message: "Google tidak mengirim data masuk. Silakan coba lagi." };
    return { status: "success", idToken };
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED) return { status: "cancelled" };
      if (error.code === statusCodes.IN_PROGRESS) return { status: "cancelled" };
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) return { status: "error", message: "Google Play Services tidak tersedia di HP ini. Gunakan nomor WhatsApp dan PIN." };
    }
    return { status: "error", message: "Masuk dengan Google gagal. Silakan coba lagi atau gunakan nomor WhatsApp dan PIN." };
  }
}
