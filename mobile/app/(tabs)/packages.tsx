import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";

import { PackageCard, PackageCardSkeleton } from "@/components/packages/package-card";
import { PackageFilterTabs, type PackageFilter } from "@/components/packages/package-filter-tabs";
import { EmptyPackageState, PackageErrorState } from "@/components/packages/package-list-state";
import { PageHero } from "@/components/page-hero";
import { CircleButton } from "@/components/ui";
import { api } from "@/lib/api";
import { colors } from "@/theme";
import type { Package } from "@/types";
import { FadeInView } from "@/components/motion";
import { useLocalSearchParams } from "expo-router";
import { useAuthStore } from "@/lib/auth-store";
import { freshGooglePending, useGooglePending } from "@/lib/google-pending";

function matchesFilter(item: Package, filter: PackageFilter) {
  if (filter === "all") return true;
  if (filter === "plus") return item.packageType === "plus";
  if (filter === "regular") return item.packageType === "reguler" || item.packageType === "bintang-5";
  const searchable = `${item.name} ${item.badge || ""}`.toLocaleLowerCase("id-ID");
  return searchable.includes("ramadhan") || searchable.includes("ramadan");
}

export default function PackageListScreen() {
  const [filter, setFilter] = useState<PackageFilter>("all");
  const query = useQuery({ queryKey: ["packages", "umrah"], queryFn: () => api<Package[]>("/packages?category=umrah") });
  const signedIn = useAuthStore((state) => Boolean(state.tokens));
  const googlePending = freshGooglePending(useGooglePending((state) => state.pending));
  const { daftar } = useLocalSearchParams<{ daftar?: string }>();
  const packages = useMemo(() => (query.data ?? []).filter((item) => matchesFilter(item, filter)), [filter, query.data]);

  return (
    <View style={styles.safe}>
      <PageHero eyebrow="KOLEKSI PERJALANAN" title="Paket Umroh" subtitle="Pilih keberangkatan yang paling pas untuk Anda." overlap={0} right={<CircleButton dark icon="search-outline" label="Cari paket" onPress={() => router.push("/search")} />} />

      {googlePending && !signedIn ? (
        <View style={styles.googleNote}>
          <Ionicons name="logo-google" size={18} color={colors.navy} />
          <Text style={styles.googleNoteText}>Akun Google {googlePending.email} belum terdaftar. Pilih paket untuk mendaftar, nama dan email Anda terisi otomatis.</Text>
        </View>
      ) : daftar === "1" && !signedIn ? (
        <View style={styles.googleNote}>
          <Ionicons name="person-add-outline" size={18} color={colors.navy} />
          <Text style={styles.googleNoteText}>Pilih paket, lalu pilih jadwal keberangkatan dan tekan Daftar. Akun jamaah Anda dibuat di langkah pendaftaran.</Text>
        </View>
      ) : null}
      <View style={styles.filterFrame}><PackageFilterTabs value={filter} onChange={setFilter} /></View>

      {query.isError ? (
        <PackageErrorState onRetry={() => void query.refetch()} />
      ) : (
        <FlatList
          data={packages}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => <FadeInView delay={Math.min(index, 5) * 70}><PackageCard item={item} /></FadeInView>}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={query.isPending ? <View style={styles.skeletons}><PackageCardSkeleton /><PackageCardSkeleton /></View> : <EmptyPackageState filtered={filter !== "all"} />}
          contentContainerStyle={[styles.list, !query.isPending && packages.length === 0 && styles.emptyList]}
          refreshControl={<RefreshControl refreshing={query.isRefetching && !query.isPending} onRefresh={() => void query.refetch()} tintColor={colors.navy} colors={[colors.navy]} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  googleNote: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 18, marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: "#F6EFDC", borderWidth: 1, borderColor: "#E8D49A" },
  googleNoteText: { flex: 1, color: colors.ink, fontFamily: "Montserrat_500Medium", fontSize: 13, lineHeight: 19 },
  safe: { flex: 1, width: "100%", maxWidth: 480, alignSelf: "center", backgroundColor: colors.ivory },
  filterFrame: { paddingTop: 14 },
  list: { paddingHorizontal: 18, paddingTop: 17, paddingBottom: 34 },
  emptyList: { flexGrow: 1 },
  separator: { height: 16 },
  skeletons: { gap: 17 },
});
