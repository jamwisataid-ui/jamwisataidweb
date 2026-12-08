import { Tabs } from "expo-router";

import { MuthowifTabBar } from "@/components/muthowif/muthowif-bottom-nav";
import { tabSceneOptions } from "@/components/tab-bar";

/** Muthowif panel: a real tab navigator, so switching sections moves the pill and fades the page exactly like the jamaah tabs. */
export default function MuthowifLayout() {
  return (
    <Tabs tabBar={(props) => <MuthowifTabBar {...props} />} screenOptions={tabSceneOptions} backBehavior="history">
      <Tabs.Screen name="index" options={{ title: "Beranda" }} />
      <Tabs.Screen name="live" options={{ title: "Live" }} />
      <Tabs.Screen name="jamaah" options={{ title: "Jamaah" }} />
      <Tabs.Screen name="settings" options={{ title: "Pengaturan" }} />
      <Tabs.Screen name="login" options={{ title: "Masuk", href: null }} />
    </Tabs>
  );
}
