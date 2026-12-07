import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { FlatList, Image, Linking, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";

import cardArt from "../../../assets/home/v3/kartu-paket-contoh.jpg";
import { MetallicGold } from "@/components/metallic-gold";
import { PressableScale } from "@/components/motion";
import { flattenPackageDepartures } from "@/lib/package-departures";
import { colors, glowGold } from "@/theme";
import type { Package } from "@/types";

const consultUrl = "https://wa.me/6281809627499?text=Assalamu%27alaikum%2C%20saya%20ingin%20konsultasi%20paket%20umroh%20JAM%20WISATA.";

export const HIGHLIGHT_HEIGHT = 199;

type Slide = {
  key: string;
  label: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Package photo (fills the card); the welcome slide uses the bundled reference art instead. */
  image?: string;
  slug?: string;
};

const AUTOPLAY_MS = 5000;

function formatDate(isoDate: string) {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(`${isoDate}T00:00:00+07:00`));
}

/** Opening slide: a greeting on the reference art, before the packages. */
const welcomeSlide: Slide = { key: "welcome", label: "JAM WISATA", title: "UMROH BERSAMA KAMI", subtitle: "Setiap Waktu Bernilai Ibadah", icon: "sparkles-outline" };

/** Welcome slide, then one slide per package (its nearest open departure, in date order) with the package's own photo. */
function buildSlides(packages?: Package[]): Slide[] {
  const today = new Date().toISOString().slice(0, 10);
  const seen = new Set<string>();
  const slides: Slide[] = [welcomeSlide];
  for (const { packageItem, departure } of flattenPackageDepartures(packages)) {
    if (!departure.selectable || seen.has(packageItem.id)) continue;
    const iso = /^\d{4}-\d{2}-\d{2}$/.test(departure.departureDate) ? departure.departureDate : null;
    if (iso && iso < today) continue;
    seen.add(packageItem.id);
    slides.push({
      key: packageItem.id,
      label: slides.length === 1 ? "KEBERANGKATAN TERDEKAT" : "PAKET PILIHAN",
      title: packageItem.name,
      subtitle: `Berangkat ${iso ? formatDate(iso) : departure.dateLabel}`,
      icon: "calendar-outline",
      image: packageItem.image || undefined,
      slug: packageItem.id,
    });
    if (slides.length === 6) break;
  }
  return slides;
}

function openSlide(slide: Slide) {
  if (slide.slug) router.push({ pathname: "/package/[slug]", params: { slug: slide.slug } });
  else router.push("/(tabs)/packages");
}

function SlideView({ slide, width }: { slide: Slide; width: number }) {
  return (
    <View style={{ width, height: HIGHLIGHT_HEIGHT }}>
      {slide.image ? (
        <>
          {/* Each package's own photo fills the card; gradients keep the text and buttons readable. */}
          <Image alt={`Foto ${slide.subtitle}`} source={{ uri: slide.image }} resizeMode="cover" style={[styles.poster, { width, height: width * 1.5 }]} />
          <LinearGradient pointerEvents="none" colors={["rgba(6,27,56,0.9)", "rgba(6,27,56,0.6)", "rgba(6,27,56,0)"]} locations={[0, 0.28, 0.52]} style={styles.fill} />
          <LinearGradient pointerEvents="none" colors={["rgba(6,27,56,0)", "rgba(6,27,56,0.55)", "rgba(6,27,56,0.92)"]} locations={[0.5, 0.7, 1]} style={styles.fill} />
        </>
      ) : (
        <Image alt="" source={cardArt} resizeMode="cover" style={styles.art} />
      )}
      <LinearGradient pointerEvents="none" colors={["rgba(6,27,56,0.55)", "rgba(6,27,56,0)"]} start={{ x: 0, y: 0 }} end={{ x: 0.75, y: 0 }} style={styles.textShade} />
      {/* The pressable must fill the card itself: with only the inner view absolute, the pressable had zero
          height and Android dropped the text overlay (no package name or date on the package slides). */}
      <PressableScale accessibilityRole="button" accessibilityLabel={slide.slug ? `Lihat detail ${slide.title}, ${slide.subtitle}` : "Lihat semua paket umroh"} pressedScale={1} hoverLift={0} onPress={() => openSlide(slide)} containerStyle={styles.fill} style={styles.fill}>
        <View style={styles.copy}>
          <View style={styles.labelRow}>
            <Ionicons name={slide.icon} size={14} color="#EFCB66" />
            <Text numberOfLines={1} style={styles.label}>{slide.label}</Text>
          </View>
          <Text numberOfLines={2} maxFontSizeMultiplier={1.1} style={[styles.title, slide.title.length > 22 && styles.titleLong]}>{slide.title}</Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.subtitle}>{slide.subtitle}</Text>
        </View>
      </PressableScale>
      <PressableScale accessibilityRole="button" onPress={() => (slide.slug ? openSlide(slide) : router.push("/schedule"))} containerStyle={styles.primaryWrap} style={styles.primary}>
        <MetallicGold style={styles.primaryFill}>
          <Ionicons name={slide.slug ? "bag-handle-outline" : "calendar-outline"} size={16} color="#0B1F3F" />
          <Text style={styles.primaryText}>{slide.slug ? "LIHAT PAKET" : "LIHAT JADWAL"}</Text>
          <Ionicons name="arrow-forward" size={16} color="#0B1F3F" />
        </MetallicGold>
      </PressableScale>
      <PressableScale accessibilityRole="button" onPress={() => void Linking.openURL(consultUrl)} containerStyle={styles.secondaryWrap} style={styles.secondary}>
        <Ionicons name="logo-whatsapp" size={17} color={colors.white} />
        <Text style={styles.secondaryText}>Konsultasi</Text>
      </PressableScale>
    </View>
  );
}

export function HighlightCarousel({ packages, width }: { packages?: Package[]; width: number }) {
  const slides = buildSlides(packages);
  const [page, setPage] = useState(0);
  const list = useRef<FlatList<Slide>>(null);
  const pausedUntil = useRef(0);
  const inner = width - 3; // 1.5pt gold border on each side
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(event.nativeEvent.contentOffset.x / inner));

  // Gentle autoplay; any touch pauses it for a while so the jamaah can read.
  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => {
      if (Date.now() < pausedUntil.current) return;
      setPage((current) => {
        const next = (current + 1) % slides.length;
        list.current?.scrollToOffset({ offset: next * inner, animated: true });
        return next;
      });
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [slides.length, inner]);

  return (
    <View style={[styles.glow, { width }]}>
      <View style={styles.frame}>
        <FlatList
          ref={list}
          data={slides}
          keyExtractor={(item) => item.key}
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onScrollBeginDrag={() => { pausedUntil.current = Date.now() + 12000; }}
          onMomentumScrollEnd={onScroll}
          getItemLayout={(_, index) => ({ length: inner, offset: inner * index, index })}
          renderItem={({ item }) => <SlideView slide={item} width={inner} />}
        />
        {slides.length > 1 ? (
          <View pointerEvents="none" style={styles.dots}>
            {slides.map((slide, index) => <View key={slide.key} style={index === page ? styles.dotActive : styles.dot} />)}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  glow: { height: HIGHLIGHT_HEIGHT, borderRadius: 17, backgroundColor: "#0A2850", ...glowGold, shadowOpacity: 0.55, shadowRadius: 14, elevation: 10 },
  frame: { flex: 1, borderRadius: 17, overflow: "hidden", borderWidth: 1.5, borderColor: "#E8C35A", backgroundColor: "#0A2850" },
  art: { position: "absolute", top: -1.5, left: -1.5, width: "101%", height: "101.5%" },
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  poster: { position: "absolute", top: 0, left: 0, backgroundColor: "#0A2850" },
  textShade: { position: "absolute", left: 0, top: 0, width: "80%", height: 100 },
  copy: { position: "absolute", left: 15, right: 14, top: 10, gap: 2 },
  labelRow: { flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 1 },
  label: { flexShrink: 1, color: "#EFCB66", fontFamily: "Cinzel_600SemiBold", fontSize: 9.5, letterSpacing: 3 },
  title: { color: colors.white, fontFamily: "Cinzel_700Bold", fontSize: 21, lineHeight: 26, textShadowColor: "rgba(0,8,30,0.6)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 4 },
  titleLong: { fontSize: 17, lineHeight: 21 },
  subtitle: { color: colors.white, fontFamily: "Montserrat_500Medium", fontSize: 13.5, lineHeight: 18, textShadowColor: "rgba(0,8,30,0.6)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  dots: { position: "absolute", top: 138, left: 0, right: 0, flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 4 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.75)" },
  dotActive: { width: 13, height: 5, borderRadius: 3, backgroundColor: "#F2C744" },
  primaryWrap: { position: "absolute", left: 11, top: 150, width: "52%" },
  primary: { height: 35, borderRadius: 10, backgroundColor: "#E2B640", ...glowGold, shadowOpacity: 0.45, shadowRadius: 10, elevation: 0 },
  primaryFill: { flex: 1, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  primaryText: { color: "#0B1F3F", fontFamily: "Montserrat_700Bold", fontSize: 13, letterSpacing: 0.3 },
  secondaryWrap: { position: "absolute", right: 10, top: 150, width: "37.6%" },
  secondary: { height: 34, borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, borderWidth: 1.6, borderColor: colors.goldBorder, backgroundColor: "rgba(3,18,44,0.72)" },
  secondaryText: { color: colors.white, fontFamily: "Montserrat_500Medium", fontSize: 13 },
});
