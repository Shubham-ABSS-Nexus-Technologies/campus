import React from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ExternalLink, LogOut, RefreshCw, ShieldCheck, Trash2 } from "lucide-react-native";
import { useAuth } from "@/lib/auth-context";
import { DigitalIdCard } from "@/components/DigitalIdCard";
import { getRootApiBaseUrl } from "@/lib/api";

export default function ProfileTabScreen() {
  const router = useRouter();
  const { school, user, activeRole, roles, switchRole, clearSchool, signOut } = useAuth();

  async function handleSwitchSchool() {
    await clearSchool();
    router.replace("/school-finder");
  }

  async function handleLogout() {
    await signOut();
    router.replace("/login");
  }

  const rootBase = getRootApiBaseUrl();

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.topBar}>
        <Text style={styles.topTitle}>Account &amp; Profile</Text>
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <DigitalIdCard
          schoolName={school?.name ?? "CampusCore"}
          holderName={user?.name ?? "User"}
          roleLabel={activeRole ?? user?.role ?? "MEMBER"}
          codeLabel={user?.email ?? ""}
          subDetail={school ? `${school.board}${school.city ? ` • ${school.city}` : ""}` : undefined}
        />

        {roles.length > 1 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Active Role Switcher</Text>
            <View style={styles.roleList}>
              {roles.map((r) => (
                <Pressable
                  key={r.code}
                  style={[styles.roleChip, r.code === activeRole && styles.roleChipActive]}
                  onPress={() => void switchRole(r.code)}
                >
                  <Text
                    style={[
                      styles.roleChipText,
                      r.code === activeRole && styles.roleChipTextActive,
                    ]}
                  >
                    {r.displayName}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : null}

        <View style={styles.card}>
          <Pressable style={styles.menuRow} onPress={handleSwitchSchool}>
            <RefreshCw size={18} color="#4f46e5" />
            <Text style={styles.menuText}>Switch School Portal</Text>
          </Pressable>

          <Pressable
            style={styles.menuRow}
            onPress={() => void Linking.openURL(`${rootBase}/privacy-policy`)}
          >
            <ShieldCheck size={18} color="#475569" />
            <Text style={styles.menuText}>Privacy Policy</Text>
            <ExternalLink size={14} color="#94a3b8" />
          </Pressable>

          <Pressable
            style={styles.menuRow}
            onPress={() => void Linking.openURL(`${rootBase}/delete-account`)}
          >
            <Trash2 size={18} color="#dc2626" />
            <Text style={[styles.menuText, { color: "#dc2626" }]}>
              Request Account Deletion
            </Text>
            <ExternalLink size={14} color="#94a3b8" />
          </Pressable>
        </View>

        <Pressable style={styles.logoutBtn} onPress={handleLogout}>
          <LogOut size={18} color="#ffffff" />
          <Text style={styles.logoutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },
  topBar: {
    backgroundColor: "#0f172a",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  topTitle: { color: "#ffffff", fontSize: 16, fontWeight: "800" },
  scroll: { padding: 16, gap: 16 },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  cardTitle: { fontSize: 14, fontWeight: "800", color: "#0f172a" },
  roleList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  roleChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  roleChipActive: { backgroundColor: "#4f46e5", borderColor: "#4f46e5" },
  roleChipText: { fontSize: 12, fontWeight: "700", color: "#334155" },
  roleChipTextActive: { color: "#ffffff" },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  menuText: { flex: 1, fontSize: 14, fontWeight: "600", color: "#0f172a" },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#dc2626",
    height: 50,
    borderRadius: 14,
  },
  logoutText: { color: "#ffffff", fontSize: 15, fontWeight: "800" },
});
