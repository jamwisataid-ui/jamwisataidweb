import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Image, ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import headerImage from "../../assets/home/v3/beranda-header.jpg";
import { HighlightCarousel } from "@/components/home/highlight-card";
import { HomeHeader } from "@/components/home/home-header";
import { QuickMenuGrid } from "@/components/home/quick-menu-grid";
import { FadeInView } from "@/components/motion";
import { api } from "@/lib/api";
import { useAuthStore } from "@/lib/auth-store";
import { colors } from "@/theme";
import type { AccountProfile, Package } from "@/types";

type HomeNotification = { id: string; readAt?: string | null };

/** Header photo (sky + clock tower from the client reference): 1170×779, card line at 41.3% of its width. */
const HEADER_RATIO = 779 / 1170;
const HEADER_CARD_LINE = 165 / 390;

/**
 * Beranda (client reference): header photo, greeting, package card, LAYANAN card.
 * Everything fits one screen; extra height on tall phones is shared between the sky above
 * the logo and the gaps around the package card instead of leaving an empty band above the tab bar.
 */
export default function HomeScreen() {
  const tokens = useAuthStore((state) => state.tokens);
  const user = useAuthStore((state) => state.user);
  const guest = !tokens;
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [sceneHeight, setSceneHeight] = useState(windowHeight - 80 - insets.bottom);
  const [cardTop, setCardTop] = useState(0);
  const width = Math.min(windowWidth, 480);

  const packages = useQuery({ queryKey: ["packages", "umrah"], queryFn: () => api<Package[]>("/packages?category=umrah") });
  // Jamaah-only endpoints; a muthowif token gets 401 there, so Beranda uses the stored name instead.
  const isMuthowif = useAuthStore((state) => state.user?.role === "muthowif");
  const profile = useQuery({ queryKey: ["me"], queryFn: () => api<AccountProfile>("/me"), enabled: !guest && !isMuthowif });
  const notifications = useQuery({ queryKey: ["notifications"], queryFn: () => api<HomeNotification[]>("/notifications"), enabled: !guest && !isMuthowif });
  const unreadCount = notifications.data?.filter((item) => !item.readAt).length ?? 0;

  // The photo is pinned to the package card: its horizon sits where the reference card starts,
  // and the flat navy sky above it is extended up to the status bar.
  const headerTop = cardTop - width * HEADER_CARD_LINE;
  const headerHeight = width * HEADER_RATIO;

  return (
    <View style={styles.root} onLayout={(event) => setSceneHeight(event.nativeEvent.layout.height)}>
      <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ minHeight: sceneHeight }}>
        <View style={[styles.sky, { height: Math.max(0, headerTop) + 2 }]} />
        <Image alt="" source={headerImage} resizeMode="cover" style={[styles.headerImage, { top: headerTop, height: headerHeight }]} />
        <View style={[styles.stage, { minHeight: sceneHeight, paddingTop: insets.top + 8 }]}>
          <View style={styles.skyGap} />
          <HomeHeader guest={guest} name={profile.data?.fullName ?? user?.fullName} unreadCount={unreadCount} verified={Boolean(profile.data?.jamaahNumber)} />
          <View style={styles.cardGap} />
          <View style={styles.card} onLayout={(event) => setCardTop(event.nativeEvent.layout.y)}>
            <FadeInView distance={16}>
              <HighlightCarousel packages={packages.data} width={width - 28} />
            </FadeInView>
          </View>
          <View style={styles.servicesGap} />
          <View style={styles.services}>
            <QuickMenuGrid guest={guest} />
          </View>
          <View style={{ height: 14 }} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: "100%", maxWidth: 480, alignSelf: "center", backgroundColor: colors.ivory },
  sky: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: "#03254C" },
  headerImage: { position: "absolute", left: 0, right: 0, width: "100%" },
  stage: { flexGrow: 1 },
  skyGap: { flexGrow: 2, maxHeight: 40 },
  cardGap: { flexGrow: 3, minHeight: 14, maxHeight: 34 },
  card: { marginHorizontal: 14 },
  servicesGap: { flexGrow: 2, minHeight: 12, maxHeight: 20 },
  services: { flexGrow: 1, minHeight: 238, maxHeight: 256, marginHorizontal: 10 },
});
