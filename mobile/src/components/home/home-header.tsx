import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import lockup from "../../../assets/home/v3/logo-lockup-putih.png";
import { useNextPrayer } from "@/lib/use-next-prayer";
import { colors, glowGold } from "@/theme";

/** Height of the header block (logo top → bottom of the prayer element). */
export const HEADER_HEIGHT = { guest: 134, member: 200 } as const;

const LOCKUP_LEFT = 21;
const LOCKUP_MAX_WIDTH = 185;
const LOCKUP_RATIO = 179 / 600;
// Space the right-hand buttons take, measured from the screen edge, plus a 10pt gap before them.
const BUTTONS_SPACE = { guest: 122 + 37 + 10, member: 63 + 37 + 10 } as const;

function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toLocaleUpperCase("id-ID") ?? "").join("");
}

function HeaderButton({ icon, label, onPress, style, children }: { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void; style: object; children?: React.ReactNode }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={onPress} style={({ pressed }) => [styles.headerButton, style, pressed && styles.pressed]}>
      <Ionicons name={icon} size={19} color="#F2CE5E" />
      {children}
    </Pressable>
  );
}

/** Guest: compact pill under the greeting (reference image 1). */
function PrayerPill() {
  const next = useNextPrayer();
  if (!next) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Sholat berikutnya ${next.name} pukul ${next.time} di ${next.city}`} onPress={() => router.push("/prayer-times")} style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
      <Ionicons name="moon" size={15} color="#F2CE5E" />
      <Text numberOfLines={1} style={styles.pillText}>{next.name} <Text style={styles.pillTime}>{next.time}</Text> · {next.city} · {next.remaining}</Text>
      <Ionicons name="chevron-forward" size={12} color="rgba(255,255,255,0.85)" />
    </Pressable>
  );
}

/** Member: full-width "Waktu Salat Berikutnya" card (reference image 2). */
function PrayerCard() {
  const next = useNextPrayer();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={next ? `Waktu salat berikutnya ${next.name} pukul ${next.time}, ${next.remainingLong}` : "Jadwal sholat"}
      onPress={() => router.push("/prayer-times")}
      style={({ pressed }) => [styles.prayerCard, pressed && styles.pressed]}
    >
      <LinearGradient pointerEvents="none" colors={["rgba(14,52,102,0.82)", "rgba(6,27,56,0.82)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 14 }]} />
      <MaterialCommunityIcons name="mosque" size={32} color="#F2CE5E" style={styles.mosque} />
      <View style={styles.prayerMain}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.prayerLabel}>Waktu Salat Berikutnya</Text>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.prayerName}>{next?.name ?? "Memuat…"} <Text style={styles.prayerTime}>{next?.time ?? ""}</Text></Text>
      </View>
      <View style={styles.divider} />
      {/* Short form ("5 j 23 m lagi") so the prayer name and time keep their room on narrow phones. */}
      <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={styles.prayerRemaining}>{next?.remaining ?? ""}</Text>
      <Ionicons name="chevron-forward" size={18} color="#F2CE5E" />
    </Pressable>
  );
}

/** Header overlay for Beranda: logo row, greeting and next prayer. Positions are measured from the logo top. */
export function HomeHeader({ name, unreadCount, guest, verified }: { name?: string | null; unreadCount: number; guest: boolean; verified?: boolean }) {
  const { width: screenWidth } = useWindowDimensions();
  // The lockup shrinks on narrow phones so "JAM WISATA" never runs under the search button.
  const lockupWidth = Math.min(LOCKUP_MAX_WIDTH, Math.max(120, Math.min(screenWidth, 480) - LOCKUP_LEFT - (guest ? BUTTONS_SPACE.guest : BUTTONS_SPACE.member)));
  const lockupHeight = Math.round(lockupWidth * LOCKUP_RATIO);
  return (
    <View style={{ height: guest ? HEADER_HEIGHT.guest : HEADER_HEIGHT.member }}>
      <Image alt="Jaris Ammar Madani — JAM WISATA" source={lockup} resizeMode="contain" style={[styles.lockup, { width: lockupWidth, height: lockupHeight, top: Math.round((55 - lockupHeight) / 2) }]} />

      {guest ? (
        <>
          <HeaderButton icon="search-outline" label="Cari paket" onPress={() => router.push("/search")} style={styles.searchGuest} />
          <Pressable accessibilityRole="button" accessibilityLabel="Masuk" onPress={() => router.push("/login")} style={({ pressed }) => [styles.headerButton, styles.login, pressed && styles.pressed]}>
            <Ionicons name="person-outline" size={18} color="#F2CE5E" />
            <Text style={styles.loginText}>Masuk</Text>
          </Pressable>
          <Text style={[styles.salam, { top: 52 }]}>Assalamu&apos;alaikum,</Text>
          <Text style={styles.welcome}>SELAMAT DATANG</Text>
          <View style={styles.pillWrap}><PrayerPill /></View>
        </>
      ) : (
        <>
          <HeaderButton icon="search-outline" label="Cari paket" onPress={() => router.push("/search")} style={styles.searchMember} />
          <HeaderButton icon="notifications-outline" label={unreadCount ? `Notifikasi, ${unreadCount} belum dibaca` : "Notifikasi"} onPress={() => router.push("/(tabs)/notifications")} style={styles.bell}>
            {unreadCount > 0 ? <View style={styles.dot} /> : null}
          </HeaderButton>
          <View style={styles.avatarRing}>
            <LinearGradient colors={["#FCE9A8", "#E2B640", "#B8860B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 31 }]} />
            <View style={styles.avatar}><Text style={styles.avatarText}>{initials(name || "Jamaah")}</Text></View>
          </View>
          <Text maxFontSizeMultiplier={1.15} style={[styles.salam, styles.salamMember]}>Assalamu&apos;alaikum,</Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[styles.name, (name ?? "").length > 16 && styles.nameLong]}>{name || "Jamaah Jam Wisata"}</Text>
          {verified ? (
            <View style={styles.verified}>
              <View style={styles.verifiedCheck}><Ionicons name="checkmark" size={9} color="#F2CE5E" /></View>
              <Text style={styles.verifiedText}>Jamaah Terverifikasi</Text>
            </View>
          ) : null}
          <View style={styles.prayerWrap}><PrayerCard /></View>
        </>
      )}
    </View>
  );
}

const textShadow = { textShadowColor: "rgba(0,10,30,0.6)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 };

const styles = StyleSheet.create({
  pressed: { opacity: 0.82, transform: [{ scale: 0.97 }] },
  lockup: { position: "absolute", left: LOCKUP_LEFT, top: 0 },
  headerButton: { position: "absolute", top: 10, width: 37, height: 37, borderRadius: 19, alignItems: "center", justifyContent: "center", borderWidth: 1.6, borderColor: colors.goldBorder, backgroundColor: "rgba(4,22,52,0.42)", ...glowGold, shadowOpacity: 0.5, shadowRadius: 8, elevation: 0 },
  searchGuest: { right: 122 },
  searchMember: { right: 63 },
  bell: { right: 16 },
  login: { right: 16, width: 95, height: 36, borderRadius: 18, flexDirection: "row", gap: 7 },
  loginText: { color: colors.white, fontFamily: "Montserrat_500Medium", fontSize: 14.5 },
  dot: { position: "absolute", top: 6, right: 7, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.notification, borderWidth: 1, borderColor: "#0B2A55" },
  salam: { position: "absolute", left: 23, color: colors.softGold, fontFamily: "CormorantGaramond_600SemiBold_Italic", fontSize: 18, lineHeight: 21, ...textShadow },
  welcome: { position: "absolute", left: 23, top: 72, color: colors.white, fontFamily: "Cinzel_700Bold", fontSize: 20.5, lineHeight: 25, letterSpacing: 0.3, ...textShadow },
  pillWrap: { position: "absolute", left: 17, top: 108, right: 60 },
  pill: { alignSelf: "flex-start", maxWidth: "100%", height: 26, paddingLeft: 9, paddingRight: 8, borderRadius: 13, flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: "rgba(3,16,40,0.58)", borderWidth: 1, borderColor: "rgba(226,188,85,0.65)" },
  pillText: { flexShrink: 1, color: colors.white, fontFamily: "Montserrat_400Regular", fontSize: 11.5 },
  pillTime: { color: "#F2CE5E", fontFamily: "Montserrat_700Bold" },
  avatarRing: { position: "absolute", left: 20, top: 66, width: 62, height: 62, borderRadius: 31, padding: 2.5, ...glowGold, shadowOpacity: 0.5, shadowRadius: 8 },
  avatar: { flex: 1, borderRadius: 29, alignItems: "center", justifyContent: "center", backgroundColor: "#0E3466" },
  avatarText: { color: "#F2CE5E", fontFamily: "Cinzel_700Bold", fontSize: 21 },
  salamMember: { left: 94, top: 66 },
  name: { position: "absolute", left: 94, right: 18, top: 86, color: colors.white, fontFamily: "CormorantGaramond_700Bold", fontSize: 25, lineHeight: 28, ...textShadow },
  nameLong: { fontSize: 21, lineHeight: 26, top: 88 },
  verified: { position: "absolute", left: 94, top: 116, height: 20, paddingLeft: 3, paddingRight: 10, borderRadius: 10, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "#F2D06B", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(150,105,10,0.5)" },
  verifiedCheck: { width: 14, height: 14, borderRadius: 7, alignItems: "center", justifyContent: "center", backgroundColor: "#0B2A55" },
  verifiedText: { color: "#0B1F3F", fontFamily: "Montserrat_700Bold", fontSize: 9.5 },
  prayerWrap: { position: "absolute", left: 14, right: 14, top: 146 },
  prayerCard: { minHeight: 54, paddingVertical: 6, borderRadius: 14, paddingLeft: 12, paddingRight: 10, flexDirection: "row", alignItems: "center", gap: 10, borderWidth: 1.2, borderColor: "rgba(226,188,85,0.85)", backgroundColor: "rgba(6,27,56,0.6)" },
  mosque: { textShadowColor: "rgba(242,206,94,0.6)", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 8 },
  prayerMain: { flex: 1, gap: 1 },
  prayerLabel: { color: "rgba(255,255,255,0.9)", fontFamily: "Montserrat_500Medium", fontSize: 11 },
  prayerName: { color: colors.white, fontFamily: "Montserrat_700Bold", fontSize: 18, lineHeight: 22 },
  prayerTime: { color: "#F2CE5E" },
  divider: { width: 1, height: 28, backgroundColor: "rgba(255,255,255,0.35)" },
  prayerRemaining: { flexShrink: 0, color: colors.white, fontFamily: "Montserrat_600SemiBold", fontSize: 12.5 },
});
