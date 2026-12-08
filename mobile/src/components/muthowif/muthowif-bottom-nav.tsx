import type { BottomTabBarProps } from "expo-router/js-tabs";

import { AnimatedTabBar, type IconName, type TabBarItem } from "@/components/tab-bar";

const tabs: Record<string, { label: string; icon: IconName }> = {
  index: { label: "Beranda", icon: "home" },
  live: { label: "Live", icon: "radio" },
  jamaah: { label: "Jamaah", icon: "people" },
  settings: { label: "Pengaturan", icon: "settings" },
};

/** Muthowif tab bar: the same animated bar as the jamaah tabs, hidden on the login screen. */
export function MuthowifTabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const routes = state.routes.filter((route) => route.name in tabs);
  const current = state.routes[state.index];
  if (!current || !(current.name in tabs)) return null;
  const items: TabBarItem[] = routes.map((route) => ({ key: route.key, ...tabs[route.name] }));
  return (
    <AnimatedTabBar
      items={items}
      activeIndex={routes.findIndex((route) => route.key === current.key)}
      bottom={insets.bottom}
      onPress={(index) => {
        const route = routes[index];
        const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
        if (route.key !== current.key && !event.defaultPrevented) navigateToTab(route.key);
      }}
    />
  );
}
