import { Ionicons } from "@expo/vector-icons";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import { Easing as RNEasing, type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import { colors, glowGold, gradients } from "@/theme";

export type IconName = keyof typeof Ionicons.glyphMap;
export type TabBarItem = { key: string; icon: IconName; label: string; badge?: string | number };

// One curve for every motion in the bar (transitions.dev "tabs sliding"): it starts moving on the
// frame of the tap and settles softly, so the pill never feels like it waits before leaving.
const EASE = Easing.bezier(0.22, 1, 0.36, 1);
const PILL_MS = 260;
const FADE_MS = 180;
const PRESS_MS = 120;

const BAR_HEIGHT = 66;
const BAR_BORDER = 2;
const BAR_PADDING = 6;
const PILL_HEIGHT = 50;
const PILL_INSET = 2;

/**
 * Tab-scene options shared by the jamaah and muthowif tab navigators: a short crossfade so a tab
 * switch never hard-cuts, but no slide (tabs are peers, not a hierarchy).
 */
export const tabSceneOptions = {
  headerShown: false,
  sceneStyle: { backgroundColor: colors.ivory },
  animation: "fade" as const,
  transitionSpec: { animation: "timing" as const, config: { duration: FADE_MS, easing: RNEasing.bezier(0.23, 1, 0.32, 1) } },
};

/**
 * Floating navy bar with a gold border. Every tab gets an equal slot that never changes size, and a
 * single gold pill slides underneath the active one, so switching tabs moves one thing instead of
 * re-laying-out the whole row.
 */
export function AnimatedTabBar({ items, activeIndex, onPress, onLongPress, bottom }: { items: TabBarItem[]; activeIndex: number; onPress: (index: number) => void; onLongPress?: (index: number) => void; bottom: number }) {
  const [innerWidth, setInnerWidth] = useState(0);
  const reduced = useReducedMotion();
  const slot = innerWidth > 0 ? innerWidth / items.length : 0;
  const x = useSharedValue(0);
  const placed = useRef(false);

  useEffect(() => {
    if (!slot) return;
    const target = activeIndex * slot;
    // First paint snaps into place; only later changes animate.
    if (!placed.current || reduced) { x.set(target); placed.current = true; return; }
    x.set(withTiming(target, { duration: PILL_MS, easing: EASE }));
  }, [activeIndex, slot, reduced, x]);

  const pillStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  const onLayout = (event: LayoutChangeEvent) => {
    const width = event.nativeEvent.layout.width - BAR_PADDING * 2 - BAR_BORDER * 2;
    if (Math.abs(width - innerWidth) > 0.5) setInnerWidth(width);
  };

  return (
    <View style={[styles.frame, { paddingBottom: bottom + 8 }]}>
      <View role="tablist" style={styles.bar} onLayout={onLayout}>
        <LinearGradient pointerEvents="none" colors={gradients.tabBar} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 32 }]} />
        {slot > 0 ? (
          <Animated.View pointerEvents="none" style={[styles.pill, { width: slot - PILL_INSET * 2 }, pillStyle]}>
            <LinearGradient colors={["#FFF2BE", "#F4D372", "#E2B444", "#C9971F"]} locations={[0, 0.35, 0.7, 1]} start={{ x: 0.3, y: 0 }} end={{ x: 0.6, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: PILL_HEIGHT / 2 }]} />
            <View style={styles.pillEdge} />
          </Animated.View>
        ) : null}
        {items.map((item, index) => (
          <TabButton
            key={item.key}
            item={item}
            focused={index === activeIndex}
            width={slot || undefined}
            reduced={reduced}
            onPress={() => onPress(index)}
            onLongPress={onLongPress ? () => onLongPress(index) : undefined}
          />
        ))}
      </View>
    </View>
  );
}

function TabButton({ item, focused, width, reduced, onPress, onLongPress }: { item: TabBarItem; focused: boolean; width?: number; reduced: boolean; onPress: () => void; onLongPress?: () => void }) {
  const active = useSharedValue(focused ? 1 : 0);
  const pressed = useSharedValue(1);

  useEffect(() => {
    active.set(reduced ? (focused ? 1 : 0) : withTiming(focused ? 1 : 0, { duration: FADE_MS, easing: EASE }));
  }, [focused, reduced, active]);

  const contentStyle = useAnimatedStyle(() => ({ transform: [{ scale: pressed.get() }] }));
  const activeStyle = useAnimatedStyle(() => ({ opacity: active.get() }));
  const idleStyle = useAnimatedStyle(() => ({ opacity: 1 - active.get() }));
  const press = (to: number) => { if (!reduced) pressed.set(withTiming(to, { duration: PRESS_MS, easing: EASE })); };

  const dot = item.badge !== undefined ? <View style={styles.dot} /> : null;

  return (
    <Pressable
      role="tab"
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={item.badge ? `${item.label}, ${item.badge} belum dibaca` : item.label}
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={() => press(0.94)}
      onPressOut={() => press(1)}
      pressRetentionOffset={16}
      style={[styles.item, width ? { width } : styles.itemFlex]}
    >
      <Animated.View style={[styles.content, contentStyle]}>
        <Animated.View style={[styles.layer, idleStyle]}>
          <View>
            <Ionicons name={`${item.icon}-outline` as IconName} size={23} color={colors.white} />
            {dot}
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.label}>{item.label}</Text>
        </Animated.View>
        <Animated.View style={[styles.layer, StyleSheet.absoluteFill, activeStyle]}>
          <View>
            <Ionicons name={item.icon} size={23} color="#0B1F3F" />
            {dot}
          </View>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={styles.activeLabel}>{item.label}</Text>
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

const icons: Record<string, IconName> = {
  index: "home",
  packages: "bag-handle",
  worship: "moon",
  notifications: "notifications",
  account: "person",
};

/** Jamaah tab bar for the (tabs) navigator. */
export function LuxuryTabBar({ state, descriptors, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const items: TabBarItem[] = state.routes.map((route) => {
    const { options } = descriptors[route.key];
    return { key: route.key, icon: icons[route.name] ?? "ellipse", label: typeof options.title === "string" ? options.title : route.name, badge: options.tabBarBadge };
  });
  return (
    <AnimatedTabBar
      items={items}
      activeIndex={state.index}
      bottom={insets.bottom}
      onPress={(index) => {
        const route = state.routes[index];
        const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
        if (index !== state.index && !event.defaultPrevented) navigateToTab(route.key);
      }}
      onLongPress={(index) => emitter.emit({ type: "tabLongPress", target: state.routes[index].key })}
    />
  );
}

const styles = StyleSheet.create({
  frame: { paddingHorizontal: 6, paddingTop: 6, backgroundColor: colors.ivory },
  bar: { height: BAR_HEIGHT, borderRadius: 34, paddingHorizontal: BAR_PADDING, flexDirection: "row", alignItems: "center", backgroundColor: "#0B2C58", borderWidth: BAR_BORDER, borderColor: "#E8C35A", ...glowGold, shadowOpacity: 0.6 },
  pill: { position: "absolute", left: BAR_PADDING + PILL_INSET, top: (BAR_HEIGHT - BAR_BORDER * 2 - PILL_HEIGHT) / 2, height: PILL_HEIGHT, borderRadius: PILL_HEIGHT / 2, backgroundColor: "#E2B444", shadowColor: "#F2CD64", shadowOpacity: 0.55, shadowRadius: 10, shadowOffset: { width: 0, height: 0 } },
  pillEdge: { position: "absolute", top: 1, left: 22, right: 22, height: 1, backgroundColor: "rgba(255,255,255,0.8)" },
  item: { height: 54, alignItems: "center", justifyContent: "center" },
  itemFlex: { flex: 1 },
  content: { alignSelf: "stretch", alignItems: "center", justifyContent: "center" },
  layer: { alignSelf: "stretch", alignItems: "center", justifyContent: "center", gap: 3, paddingHorizontal: 2 },
  label: { color: colors.white, fontFamily: "Montserrat_500Medium", fontSize: 10, lineHeight: 12 },
  activeLabel: { color: "#0B1F3F", fontFamily: "Montserrat_700Bold", fontSize: 10, lineHeight: 12 },
  dot: { position: "absolute", top: -2, right: -3, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.notification, borderWidth: 1.5, borderColor: "#0F3463" },
});
