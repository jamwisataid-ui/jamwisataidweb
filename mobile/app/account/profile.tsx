import { useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { ProfileAvatar } from "@/components/account/profile-avatar";
import { api, ApiError } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { colors } from "@/theme";
import type { AccountProfile } from "@/types";
import { Pressable } from "react-native";
import { AppBar as LuxuryAppBar } from "@/components/ui";

const gender: Record<string, string> = { male: "Laki-laki", female: "Perempuan", laki_laki: "Laki-laki", perempuan: "Perempuan" };
function date(value?: string | null) { return value ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(`${value}T00:00:00`)) : "Belum diisi"; }

function ProfileRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value?: string | null }) {
  return <View style={styles.row}><View style={styles.icon}><Ionicons name={icon} size={20} color={colors.navy} /></View><View style={styles.rowCopy}><Text style={styles.label}>{label}</Text><Text selectable style={styles.value}>{value || "Belum diisi"}</Text></View></View>;
}

/** Email row with an inline editor: the email is what lets a jamaah reset a forgotten PIN themselves. */
function EmailRow({ value, onSaved }: { value?: string | null; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState(value ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true); setError("");
    try { await api("/me/email", { method: "PUT", body: JSON.stringify({ email: email.trim() }) }); setEditing(false); onSaved(); }
    catch (cause) { setError(cause instanceof ApiError ? (cause.fieldErrors?.email?.[0] ?? cause.message) : "Email belum dapat disimpan."); }
    finally { setBusy(false); }
  };
  return <View style={styles.row}>
    <View style={styles.icon}><Ionicons name="mail-outline" size={20} color={colors.navy} /></View>
    <View style={styles.rowCopy}>
      <Text style={styles.label}>Email</Text>
      {editing ? <>
        <TextInput value={email} onChangeText={setEmail} autoFocus keyboardType="email-address" autoCapitalize="none" autoComplete="email" placeholder="nama@email.com" placeholderTextColor="#9298A2" style={styles.emailInput} />
        <Text style={styles.emailHint}>Dipakai untuk membuat PIN baru sendiri jika lupa PIN.</Text>
        {error ? <Text style={styles.emailError}>{error}</Text> : null}
        <View style={styles.emailActions}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={save} style={styles.emailSave}><Text style={styles.emailSaveText}>{busy ? "Menyimpan…" : "Simpan"}</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setEditing(false); setEmail(value ?? ""); setError(""); }}><Text style={styles.emailCancel}>Batal</Text></Pressable>
        </View>
      </> : <Text selectable style={styles.value}>{value || "Belum diisi"}</Text>}
    </View>
    {!editing ? <Pressable accessibilityRole="button" accessibilityLabel={value ? "Ubah email" : "Tambah email"} hitSlop={10} onPress={() => setEditing(true)}><Text style={styles.emailEdit}>{value ? "Ubah" : "Tambah"}</Text></Pressable> : null}
  </View>;
}

export default function ProfileScreen() {
  const tokens = useAuthStore((state) => state.tokens);
  const query = useQuery({ queryKey: ["me"], queryFn: () => api<AccountProfile>("/me"), enabled: Boolean(tokens) });
  const profile = query.data;
  return <SafeAreaView style={styles.safe}><LuxuryAppBar title="Profil Saya" /><ScrollView contentContainerStyle={styles.content}>{!tokens ? <Text style={styles.empty}>Masuk untuk melihat profil jamaah.</Text> : query.isLoading ? <Text style={styles.empty}>Memuat data profil…</Text> : query.isError || !profile ? <Text style={styles.empty}>Data profil belum dapat dimuat.</Text> : <><View style={styles.summary}><ProfileAvatar name={profile.fullName} /><View style={{ flex: 1, gap: 4 }}><Text style={styles.name}>{profile.fullName}</Text><Text style={styles.number}>No. Jamaah: {profile.jamaahNumber || "Belum terdaftar paket"}</Text></View></View><View style={styles.list}><ProfileRow icon="call-outline" label="Nomor WhatsApp" value={profile.whatsapp} /><EmailRow value={profile.email} onSaved={() => void query.refetch()} /><ProfileRow icon="calendar-outline" label="Tanggal lahir" value={date(profile.birthDate)} /><ProfileRow icon="people-outline" label="Jenis kelamin" value={profile.gender ? gender[profile.gender] || profile.gender : null} /><ProfileRow icon="flag-outline" label="Kewarganegaraan" value={profile.nationality} /><ProfileRow icon="id-card-outline" label="Nomor paspor" value={profile.passportNumber} /><ProfileRow icon="time-outline" label="Masa berlaku paspor" value={date(profile.passportExpiry)} /></View><View style={styles.note}><Ionicons name="information-circle-outline" size={20} color={colors.gold} /><Text style={styles.noteText}>Untuk perubahan data identitas sensitif, hubungi admin Jam Wisata agar data pendaftaran tetap sesuai dokumen resmi.</Text></View></>}</ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  emailInput: { marginTop: 6, minHeight: 46, borderWidth: 1, borderColor: "#D8DDE3", borderRadius: 12, paddingHorizontal: 12, backgroundColor: colors.white, color: colors.ink, fontFamily: "Montserrat_400Regular", fontSize: 15 },
  emailHint: { marginTop: 6, color: colors.muted, fontFamily: "Montserrat_400Regular", fontSize: 12, lineHeight: 17 },
  emailError: { marginTop: 4, color: colors.danger, fontFamily: "Montserrat_500Medium", fontSize: 12.5 },
  emailActions: { flexDirection: "row", alignItems: "center", gap: 18, marginTop: 10 },
  emailSave: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.navy },
  emailSaveText: { color: colors.white, fontFamily: "Montserrat_700Bold", fontSize: 13 },
  emailCancel: { color: colors.muted, fontFamily: "Montserrat_600SemiBold", fontSize: 13 },
  emailEdit: { color: colors.goldText, fontFamily: "Montserrat_700Bold", fontSize: 13 },
  safe: { flex: 1, width: "100%", maxWidth: 480, alignSelf: "center", backgroundColor: colors.ivory },
  header: { height: 60, paddingHorizontal: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  back: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  title: { color: colors.navy, fontFamily: "Montserrat_700Bold", fontSize: 21 },
  content: { padding: 18, paddingBottom: 40, gap: 18 },
  summary: { padding: 16, flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 20, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line },
  name: { color: colors.navy, fontFamily: "Montserrat_700Bold", fontSize: 19 },
  number: { color: colors.muted, fontFamily: "Montserrat_400Regular", fontSize: 12 },
  list: { overflow: "hidden", borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white },
  row: { minHeight: 67, marginLeft: 15, paddingRight: 15, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  icon: { width: 38, height: 38, borderRadius: 13, backgroundColor: "#F8F1DC", alignItems: "center", justifyContent: "center" },
  rowCopy: { flex: 1, gap: 2 },
  label: { color: colors.muted, fontFamily: "Montserrat_400Regular", fontSize: 11.5 },
  value: { color: colors.navy, fontFamily: "Montserrat_500Medium", fontSize: 14.5 },
  note: { padding: 15, flexDirection: "row", gap: 10, borderRadius: 15, backgroundColor: "#F8F1DC" },
  noteText: { flex: 1, color: colors.muted, fontFamily: "Montserrat_400Regular", fontSize: 12.5, lineHeight: 19 },
  empty: { padding: 22, color: colors.muted, fontFamily: "Montserrat_400Regular", textAlign: "center" },
});
