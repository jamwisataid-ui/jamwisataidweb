import { LinearGradient } from "expo-linear-gradient";
import type { PropsWithChildren, ReactNode } from "react";
import { Image, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import headerImage from "../../assets/home/v3/beranda-header.jpg";
import { colors } from "@/theme";

const IMAGE_RATIO = 779 / 1170;
/** Horizon of the header photo, as a share of its width (same anchor as Beranda). */
const HORIZON = 165 / 390;

/**
 * Navy page header with the Beranda sky and clock tower, so every tab opens in the same world.
 * `overlap` is how far the first card below is pulled up over the hero.
 */
export function PageHero({ eyebrow, title, subtitle, right, overlap = 56, children }: PropsWithChildren<{ eyebrow?: string; title: string; subtitle?: string; right?: ReactNode; overlap?: number }>) {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(windowWidth, 480);
  const imageHeight = width * IMAGE_RATIO;
  return (
    <View style={[styles.hero, { paddingTop: insets.top + 22, paddingBottom: overlap + 18 }]}>
      {/* Explicit pixel width: on Android a percentage width on an absolute child is taken from the padded
          box, so the photo stopped 44pt short and left a hard navy edge on the right. */}
      <Image alt="" source={headerImage} resizeMode="cover" style={[styles.image, { width, height: imageHeight, bottom: overlap - (imageHeight - width * HORIZON) }]} />
      <LinearGradient pointerEvents="none" colors={["rgba(3,30,72,0.82)", "rgba(3,30,72,0.35)", "rgba(3,30,72,0)"]} locations={[0, 0.55, 0.85]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
      <LinearGradient pointerEvents="none" colors={["rgba(242,242,243,0)", colors.ivory]} style={styles.fade} />
      <View style={styles.row}>
        <View style={styles.copy}>
          {eyebrow ? <Text maxFontSizeMultiplier={1.15} style={styles.eyebrow}>{eyebrow}</Text> : null}
          <Text accessibilityRole="header" maxFontSizeMultiplier={1.15} style={styles.title}>{title}</Text>
          {subtitle ? <Text maxFontSizeMultiplier={1.15} style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

const shadow = { textShadowColor: "rgba(0,10,30,0.55)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 5 };

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 22, overflow: "hidden", backgroundColor: "#03254C" },
  image: { position: "absolute", left: 0 },
  fade: { position: "absolute", left: 0, right: 0, bottom: 0, height: 34 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  copy: { flex: 1, gap: 5 },
  eyebrow: { color: "#EDCB66", fontFamily: "Cinzel_600SemiBold", fontSize: 10, letterSpacing: 3, ...shadow },
  title: { color: colors.white, fontFamily: "Cinzel_700Bold", fontSize: 28, lineHeight: 34, ...shadow },
  subtitle: { maxWidth: 250, color: "rgba(255,255,255,0.9)", fontFamily: "CormorantGaramond_600SemiBold_Italic", fontSize: 17, lineHeight: 22, ...shadow },
});
