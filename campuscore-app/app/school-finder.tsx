import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, MapPin, School, Search } from "lucide-react-native";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { SchoolInfo } from "@/lib/types";

export default function SchoolFinderScreen() {
  const router = useRouter();
  const { selectSchool } = useAuth();
  const [query, setQuery] = useState("");
  const [schools, setSchools] = useState<SchoolInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError("");
      try {
        const res = await apiRequest<{ schools: SchoolInfo[] }>(
          `/api/mobile/bootstrap?q=${encodeURIComponent(query.trim())}`,
          { useRoot: true }
        );
        if (!cancelled) {
          setSchools(res.schools ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Could not reach CampusCore servers."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  async function handlePickSchool(school: SchoolInfo) {
    await selectSchool(school);
    router.replace("/login");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.brandBadge}>
          <School size={28} color="#ffffff" />
        </View>
        <Text style={styles.title}>Find Your School</Text>
        <Text style={styles.subtitle}>
          Search your school name, city, or portal code (e.g. sunrise) to continue
        </Text>
      </View>

      <View style={styles.searchBox}>
        <Search size={18} color="#64748b" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search school name or code..."
          placeholderTextColor="#94a3b8"
          value={query}
          onChangeText={setQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
      </View>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#818cf8" />
          <Text style={styles.loadingText}>Finding campuses...</Text>
        </View>
      ) : (
        <FlatList
          data={schools}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>No matching schools found</Text>
              <Text style={styles.emptySub}>
                Try searching &ldquo;sunrise&rdquo; or check your school portal code.
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [
                styles.schoolCard,
                pressed && styles.schoolCardPressed,
              ]}
              onPress={() => handlePickSchool(item)}
            >
              <View style={styles.schoolLogoWrap}>
                {item.logoUrl ? (
                  <Image source={{ uri: item.logoUrl }} style={styles.schoolLogo} />
                ) : (
                  <School size={24} color="#4f46e5" />
                )}
              </View>

              <View style={styles.schoolMeta}>
                <Text style={styles.schoolName} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={styles.schoolTags}>
                  <View style={styles.boardPill}>
                    <Text style={styles.boardText}>{item.board}</Text>
                  </View>
                  {item.city ? (
                    <View style={styles.cityRow}>
                      <MapPin size={12} color="#64748b" />
                      <Text style={styles.cityText}>{item.city}</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={styles.slugText}>{item.slug}.campuscore.website</Text>
              </View>

              <ArrowRight size={18} color="#4f46e5" />
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#0f172a",
    paddingHorizontal: 18,
  },
  header: {
    alignItems: "center",
    paddingTop: 20,
    paddingBottom: 18,
  },
  brandBadge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#4f46e5",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "800",
    color: "#ffffff",
  },
  subtitle: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 12,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 50,
    gap: 10,
    marginBottom: 14,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#0f172a",
  },
  errorBox: {
    backgroundColor: "#450a0a",
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  errorText: {
    color: "#fecaca",
    fontSize: 12,
    fontWeight: "600",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  loadingText: {
    color: "#cbd5e1",
    fontSize: 13,
  },
  listContent: {
    paddingBottom: 24,
    gap: 10,
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyTitle: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  emptySub: {
    color: "#94a3b8",
    fontSize: 13,
    marginTop: 4,
    textAlign: "center",
  },
  schoolCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  schoolCardPressed: {
    opacity: 0.85,
  },
  schoolLogoWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#eef2ff",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  schoolLogo: {
    width: 44,
    height: 44,
    resizeMode: "contain",
  },
  schoolMeta: {
    flex: 1,
    gap: 3,
  },
  schoolName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0f172a",
  },
  schoolTags: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  boardPill: {
    backgroundColor: "#eef2ff",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  boardText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#4338ca",
  },
  cityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  cityText: {
    fontSize: 11,
    color: "#64748b",
  },
  slugText: {
    fontSize: 11,
    color: "#64748b",
  },
});
