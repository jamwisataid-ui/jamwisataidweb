import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { LinearGradient } from "expo-linear-gradient";
import { Children, createContext, useContext } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { colors, glowGold, gradients } from "@/theme";
import { FadeInView } from "@/components/motion";

type IconName = keyof typeof Ionicons.glyphMap;

const FOCUSED_WIDTH = 80;
const FRAME_PADDING = 6;
const MAX_APP_WIDTH = 480;
const BAR_PADDING = 6;
const BAR_BORDER = 2;
// Inner width of the bar (from the window width, which the bar always spans) and its item count. Slots get explicit widths from
// this because Android's flex sharing left the idle tabs uneven ("Notifik..." cut off, a wide gap before "Akun").
const BarLayout = createContext<{ inner: number; count: number } | null>(null);

const icons: Record<string, IconName> = {
  index: "home",
  packages: "bag-handle",
  worship: "moon",
  notifications: "notifications",
  account: "person",
};

/** Floating navy pill with a gold border; the active tab is a glossy gold pill (icon above label). */
export function GoldPillTab({ icon, label }: { icon: IconName; label: string }) {
  return (
    <View style={styles.activePill}>
      <LinearGradient colors={["#FFF2BE", "#F4D372", "#E2B444", "#C9971F"]} locations={[0, 0.35, 0.7, 1]} start={{ x: 0.3, y: 0 }} end={{ x: 0.6, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 25 }]} />
      <View pointerEvents="none" style={styles.activeEdge} />
      <Ionicons name={icon} size={22} color="#0B1F3F" />
      <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.activeLabel}>{label}</Text>
    </View>
  );
}

export function TabBarShell({ children, bottom }: { children: React.ReactNode; bottom: number }) {
  // The bar always spans the (capped) window width, so its inner width is known without measuring.
  const { width } = useWindowDimensions();
  const inner = Math.min(width, MAX_APP_WIDTH) - FRAME_PADDING * 2 - BAR_PADDING * 2 - BAR_BORDER * 2;
  const count = Children.toArray(children).length;
  return (
    <View style={[styles.frame, { paddingBottom: bottom + 8 }]}>
      <View role="tablist" style={styles.bar}>
        <LinearGradient pointerEvents="none" colors={gradients.tabBar} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 32 }]} />
        <BarLayout.Provider value={inner > 0 ? { inner, count } : null}>{children}</BarLayout.Provider>
      </View>
    </View>
  );
}

export function TabItem({ icon, label, onPress, onLongPress, badge, focused, width }: { icon: IconName; label: string; onPress: () => void; onLongPress?: () => void; badge?: string | number; focused: boolean; width?: number }) {
  const layout = useContext(BarLayout);
  const focusedWidth = Math.max(width ?? FOCUSED_WIDTH, FOCUSED_WIDTH);
  // The focused slot keeps its pill width; the idle slots split what is left equally.
  const slot = layout && layout.count > 1 ? (focused ? focusedWidth : (layout.inner - focusedWidth) / (layout.count - 1)) : undefined;
  return (
    <Pressable
      role="tab"
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={badge ? `${label}, ${badge} belum dibaca` : label}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [focused ? [styles.itemFocused, { flexBasis: focusedWidth }] : styles.item, slot ? { width: slot, flexBasis: slot, flexGrow: 0, flexShrink: 0 } : null, pressed && !focused && { opacity: 0.7 }]}
    >
      {focused ? (
        <FadeInView key={label} distance={0} duration={260}>
          <View style={{ width: focusedWidth - 2 }}><GoldPillTab icon={icon} label={label} /></View>
        </FadeInView>
      ) : (
        <View style={[styles.idle, slot ? { width: slot } : null]}>
          <View>
            <Ionicons name={`${icon}-outline` as IconName} size={24} color={colors.white} />
            {badge !== undefined ? <View style={styles.dot} /> : null}
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.label}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

export function LuxuryTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  return (
    <TabBarShell bottom={insets.bottom}>
      {state.routes.map((route, index) => {
        const focused = index === state.index;
        const { options } = descriptors[route.key];
        const label = typeof options.title === "string" ? options.title : route.name;
        const onPress = () => {
          const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigateToTab(route.key);
        };
        return (
          <TabItem
            key={route.key}
            icon={icons[route.name] ?? "ellipse"}
            label={label}
            focused={focused}
            badge={options.tabBarBadge}
            onPress={onPress}
            onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
          />
        );
      })}
    </TabBarShell>
  );
}

const styles = StyleSheet.create({
  frame: { paddingHorizontal: FRAME_PADDING, paddingTop: 6, backgroundColor: colors.ivory },
  bar: { height: 66, borderRadius: 34, paddingHorizontal: BAR_PADDING, flexDirection: "row", alignItems: "center", backgroundColor: "#0B2C58", borderWidth: BAR_BORDER, borderColor: "#E8C35A", ...glowGold, shadowOpacity: 0.6 },
  item: { flex: 1, minWidth: 0, height: 54, alignItems: "center", justifyContent: "center" },
  itemFocused: { flexBasis: FOCUSED_WIDTH, flexGrow: 0, flexShrink: 0, height: 54, alignItems: "center", justifyContent: "center" },
  idle: { alignItems: "center", gap: 3, paddingHorizontal: 2 },
  label: { color: colors.white, fontFamily: "Montserrat_500Medium", fontSize: 10, lineHeight: 12 },
  activePill: { width: "100%", height: 49, borderRadius: 25, alignItems: "center", justifyContent: "center", gap: 2, paddingHorizontal: 8, backgroundColor: "#E2B444", ...glowGold, shadowColor: "#F2CD64", shadowOpacity: 0.55, shadowRadius: 10, elevation: 0 },
  activeEdge: { position: "absolute", top: 1, left: 14, right: 14, height: 1, backgroundColor: "rgba(255,255,255,0.8)" },
  activeLabel: { color: "#0B1F3F", fontFamily: "Montserrat_700Bold", fontSize: 10, lineHeight: 12 },
  dot: { position: "absolute", top: -2, right: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.notification, borderWidth: 1.5, borderColor: "#0F3463" },
});
