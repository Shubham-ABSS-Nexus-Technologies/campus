import React, { useCallback, useEffect, useState } from "react";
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
import { ArrowRight, MapPin, RefreshCw, School, Search } from "lucide-react-native";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { SchoolInfo } from "@/lib/types";

const SUNRISE_FALLBACK: SchoolInfo = {
  id: "sunrise-fallback",
  slug: "sunrise",
  name: "Sunrise Public School",
  logoUrl: null,
  board: "CBSE",
  city: "New Delhi",
  primaryColor: "#dc2626",
  portalUrl: "https://sunrise.campuscore.website",
};

export default function SchoolFinderScreen() {
  const router = useRouter();
  const { selectSchool } = useAuth();
  const [query, setQuery] = useState("");
  const [schools, setSchools] = useState<SchoolInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchSchools = useCallback(async (searchText: string) => {
    setLoading(true);
    setError("");
    try {
      const res = await apiRequest<{ schools: SchoolInfo[] }>(
        `/api/mobile/bootstrap?q=${encodeURIComponent(searchText.trim())}`,
        { useRoot: true }
      );
      setSchools(res.schools ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not reach CampusCore servers."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchSchools(query);
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchSchools, query]);

  async function handlePickSchool(school: SchoolInfo) {
    await selectSchool(school);
    router.replace("/login");
  }

  async function handleContinue() {
    const trimmed = query.trim();
    if (!trimmed) {
      setError("Please enter your school code (e.g. sunrise) or school name.");
      return;
    }

    setError("");
    setSubmitting(true);
    try {
      const res = await apiRequest<{ schools: SchoolInfo[] }>(
        `/api/mobile/bootstrap?q=${encodeURIComponent(trimmed)}`,
        { useRoot: true }
      );
      const found = res.schools ?? [];
      setSchools(found);

      if (found.length === 0) {
        setError(`No active school found matching "${trimmed}".`);
        return;
      }

      const exact = found.find(
        (s) =>
          s.slug.toLowerCase() === trimmed.toLowerCase() ||
          s.name.toLowerCase() === trimmed.toLowerCase()
      );
      if (exact) {
        await handlePickSchool(exact);
        return;
      }
      if (found.length === 1) {
        await handlePickSchool(found[0]);
        return;
      }
      setError("Multiple schools matched — tap your school below.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to look up school."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View style={styles.brandBadge}>
          <School size={28} color="#ffffff" />
        </View>
        <Text style={styles.title}>Find Your School</Text>
        <Text style={styles.subtitle}>
          Enter your School Code (e.g. sunrise) or School Name to continue
        </Text>
      </View>

      <View style={styles.searchBox}>
        <Search size={18} color="#64748b" />
        <TextInput
          style={styles.searchInput}
          placeholder="School code (sunrise) or name..."
          placeholderTextColor="#94a3b8"
          value={query}
          onChangeText={(t) => {
            setQuery(t);
            if (error) setError("");
          }}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          onSubmitEditing={() => void handleContinue()}
        />
      </View>

      <Pressable
        style={[styles.continueBtn, submitting && { opacity: 0.7 }]}
        disabled={submitting}
        onPress={() => void handleContinue()}
      >
        {submitting ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <>
            <Text style={styles.continueText}>Continue</Text>
            <ArrowRight size={17} color="#ffffff" />
          </>
        )}
      </Pressable>

      {error ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <View style={styles.errorActions}>
            <Pressable
              style={styles.retryChip}
              onPress={() => void fetchSchools(query)}
            >
              <RefreshCw size={12} color="#ffffff" />
              <Text style={styles.retryChipText}>Retry</Text>
            </Pressable>
            <Pressable
              style={styles.fallbackChip}
              onPress={() => void handlePickSchool(SUNRISE_FALLBACK)}
            >
              <Text style={styles.fallbackChipText}>Use Demo: sunrise</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {loading && schools.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#ef4444" />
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
                Try &ldquo;sunrise&rdquo; or tap below to connect to the Sunrise demo school.
              </Text>
              <Pressable
                style={styles.fallbackBtn}
                onPress={() => void handlePickSchool(SUNRISE_FALLBACK)}
              >
                <Text style={styles.fallbackChipText}>
                  Open Sunrise Public School (sunrise)
                </Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [
                styles.schoolCard,
                pressed && styles.schoolCardPressed,
              ]}
              onPress={() => void handlePickSchool(item)}
            >
              <View style={styles.schoolLogoWrap}>
                {item.logoUrl ? (
                  <Image source={{ uri: item.logoUrl }} style={styles.schoolLogo} />
                ) : (
                  <School size={24} color="#dc2626" />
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

              <ArrowRight size={18} color="#dc2626" />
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
    paddingTop: 18,
    paddingBottom: 14,
  },
  brandBadge: {
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  title: {
    fontSize: 23,
    fontWeight: "800",
    color: "#ffffff",
  },
  subtitle: {
    fontSize: 13,
    color: "#94a3b8",
    textAlign: "center",
    marginTop: 5,
    paddingHorizontal: 10,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 48,
    gap: 10,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: "#0f172a",
  },
  continueBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#dc2626",
    borderRadius: 12,
    height: 46,
    gap: 8,
    marginBottom: 12,
  },
  continueText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  errorBox: {
    backgroundColor: "#7f1d1d",
    borderWidth: 1,
    borderColor: "#ef4444",
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 10,
  },
  errorText: {
    color: "#fee2e2",
    fontSize: 12,
    fontWeight: "600",
  },
  errorActions: {
    flexDirection: "row",
    gap: 8,
  },
  retryChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#dc2626",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  retryChipText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  fallbackChip: {
    backgroundColor: "#1e293b",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  fallbackChipText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  fallbackBtn: {
    marginTop: 12,
    backgroundColor: "#dc2626",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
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
    paddingVertical: 30,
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
    backgroundColor: "#fef2f2",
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
    backgroundColor: "#fef2f2",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  boardText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#b91c1c",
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
