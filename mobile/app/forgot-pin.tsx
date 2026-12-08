import { useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppBar, Button, Card, Field } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuthStore, type Tokens } from "@/lib/auth-store";
import { colors } from "@/theme";

const ADMIN_WHATSAPP = "6281809627499";

type RequestResult = { channel: "email"; maskedEmail: string; expiresInMinutes: number } | { channel: "admin" };
type Step = { name: "phone" } | { name: "code"; maskedEmail: string; minutes: number } | { name: "admin" };

/**
 * "Lupa PIN": a 6-digit code to the email on file, or — for jamaah without email — a WhatsApp
 * message to the admin, who verifies them and sends a reset link from the dashboard.
 */
export default function ForgotPinScreen() {
  const params = useLocalSearchParams<{ whatsapp?: string }>();
  const signIn = useAuthStore((state) => state.signIn);
  const [step, setStep] = useState<Step>({ name: "phone" });
  const [whatsapp, setWhatsapp] = useState(params.whatsapp ?? "");
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const requestCode = async () => {
    setErrors({}); setMessage("");
    if (whatsapp.replace(/\D/g, "").length < 9) { setErrors({ whatsapp: "Masukkan nomor WhatsApp yang terdaftar." }); return; }
    setBusy(true);
    try {
      const result = await api<RequestResult>("/auth/pin-reset/request", { method: "POST", body: JSON.stringify({ whatsapp }) }, false);
      setStep(result.channel === "email" ? { name: "code", maskedEmail: result.maskedEmail, minutes: result.expiresInMinutes } : { name: "admin" });
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : "Tidak dapat terhubung ke server.");
    } finally { setBusy(false); }
  };

  const confirm = async () => {
    const next: Record<string, string> = {};
    if (!/^\d{6}$/.test(code)) next.code = "Kode terdiri dari 6 angka.";
    if (!/^\d{6}$/.test(pin)) next.pin = "PIN harus 6 angka.";
    else if (pin !== confirmation) next.confirmation = "Konfirmasi PIN belum sama.";
    setErrors(next); setMessage("");
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const result = await api<{ tokens: Tokens; user: { id: string; fullName: string; whatsapp: string; email: string | null } }>("/auth/pin-reset/confirm", { method: "POST", body: JSON.stringify({ whatsapp, code, pin }) }, false);
      await signIn(result.tokens, { ...result.user, role: "jamaah" });
      router.replace("/(tabs)");
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors?.code) setErrors({ code: error.fieldErrors.code[0] });
      else setMessage(error instanceof ApiError ? error.message : "Tidak dapat terhubung ke server.");
    } finally { setBusy(false); }
  };

  const contactAdmin = () => {
    const text = `Assalamu'alaikum Admin Jam Wisata, saya lupa PIN aplikasi. Nomor WhatsApp akun saya: ${whatsapp}. Mohon dibantu kirimkan link untuk membuat PIN baru.`;
    void Linking.openURL(`https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(text)}`);
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <AppBar title="Lupa PIN" />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {step.name === "phone" ? (
          <Card>
            <Text style={styles.lead}>Masukkan nomor WhatsApp yang dipakai saat mendaftar. Kami bantu buat PIN baru.</Text>
            <Field label="Nomor WhatsApp" keyboardType="phone-pad" autoComplete="tel" value={whatsapp} onChangeText={setWhatsapp} placeholder="08xxxxxxxxxx" error={errors.whatsapp} />
            {message ? <Text style={styles.error}>{message}</Text> : null}
            <Button label="LANJUT" onPress={requestCode} loading={busy} />
          </Card>
        ) : null}

        {step.name === "code" ? (
          <Card>
            <View style={styles.notice}>
              <Ionicons name="mail-outline" size={22} color={colors.navy} />
              <Text style={styles.noticeText}>Kode 6 angka sudah dikirim ke <Text style={styles.strong}>{step.maskedEmail}</Text>. Cek juga folder Spam. Kode berlaku {step.minutes} menit.</Text>
            </View>
            <Field label="Kode dari email" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} placeholder="123456" error={errors.code} autoComplete="one-time-code" textContentType="oneTimeCode" />
            <Field label="PIN baru (6 angka)" keyboardType="number-pad" secureTextEntry maxLength={6} value={pin} onChangeText={setPin} error={errors.pin} />
            <Field label="Ulangi PIN baru" keyboardType="number-pad" secureTextEntry maxLength={6} value={confirmation} onChangeText={setConfirmation} error={errors.confirmation} />
            {message ? <Text style={styles.error}>{message}</Text> : null}
            <Button label="SIMPAN PIN BARU" onPress={confirm} loading={busy} />
            <Button secondary label="Kirim ulang kode" onPress={requestCode} disabled={busy} />
            <Button secondary icon="logo-whatsapp" label="Tidak bisa buka email? Hubungi admin" onPress={contactAdmin} />
          </Card>
        ) : null}

        {step.name === "admin" ? (
          <Card>
            <View style={styles.notice}>
              <Ionicons name="shield-checkmark-outline" size={22} color={colors.navy} />
              <Text style={styles.noticeText}>Demi keamanan, PIN baru dibantu langsung oleh admin Jam Wisata. Admin akan memastikan data Anda, lalu mengirim link untuk membuat PIN baru lewat WhatsApp.</Text>
            </View>
            <Button icon="logo-whatsapp" label="HUBUNGI ADMIN VIA WHATSAPP" onPress={contactAdmin} />
            <Text style={styles.hint}>Tips: tambahkan email di menu Akun → Profil, supaya lain kali bisa membuat PIN baru sendiri.</Text>
          </Card>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, width: "100%", maxWidth: 480, alignSelf: "center", backgroundColor: colors.ivory },
  content: { padding: 20, paddingBottom: 40, gap: 20 },
  lead: { color: colors.ink, fontFamily: "Montserrat_400Regular", fontSize: 15, lineHeight: 22 },
  notice: { flexDirection: "row", gap: 10, padding: 14, borderRadius: 14, backgroundColor: "#F6EFDC", borderWidth: 1, borderColor: "#E8D49A" },
  noticeText: { flex: 1, color: colors.ink, fontFamily: "Montserrat_400Regular", fontSize: 14, lineHeight: 21 },
  strong: { fontFamily: "Montserrat_700Bold" },
  error: { color: colors.danger, fontFamily: "Montserrat_500Medium" },
  hint: { color: colors.muted, fontFamily: "Montserrat_400Regular", fontSize: 12.5, lineHeight: 19, textAlign: "center" },
});
