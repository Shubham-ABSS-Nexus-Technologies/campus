import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Award,
  Bell,
  BookOpen,
  Bus,
  Calendar,
  CheckSquare,
  ChevronDown,
  FileText,
  LifeBuoy,
  QrCode,
  School,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react-native";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { MobileDashboardData, QuickModule } from "@/lib/types";

function renderModuleIcon(iconName: string) {
  const props = { size: 22, color: "#4f46e5" };
  switch (iconName) {
    case "CheckSquare":
      return <CheckSquare {...props} />;
    case "Wallet":
      return <Wallet {...props} />;
    case "Award":
      return <Award {...props} />;
    case "BookOpen":
      return <BookOpen {...props} />;
    case "Calendar":
      return <Calendar {...props} />;
    case "FileText":
      return <FileText {...props} />;
    case "QrCode":
      return <QrCode {...props} />;
    case "Bus":
      return <Bus {...props} />;
    case "Sparkles":
      return <Sparkles {...props} />;
    case "ShieldCheck":
      return <ShieldCheck {...props} />;
    case "Bell":
      return <Bell {...props} />;
    default:
      return <LifeBuoy {...props} />;
  }
}

export default function HomeTabScreen() {
  const router = useRouter();
  const { school, user, activeRole, roles, switchRole } = useAuth();
  const [data, setData] = useState<MobileDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest<MobileDashboardData>("/api/mobile/dashboard", {
        schoolSlug: school?.slug,
      });
      setData(res);
    } catch {
      // keep existing state if transient error
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [school?.slug]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  function handleModulePress(mod: QuickModule) {
    if (mod.nativeScreen && mod.nativeScreen !== "WebView") {
      router.push("/(tabs)/action");
      return;
    }
    router.push({
      pathname: "/(tabs)/erp",
      params: { path: mod.webPath },
    });
  }

  async function handleSelectRole(code: string) {
    setRoleModalOpen(false);
    await switchRole(code);
    await loadDashboard();
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* Top School & Role Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.logoWrap}>
            {school?.logoUrl ? (
              <Image source={{ uri: school.logoUrl }} style={styles.logo} />
            ) : (
              <School size={20} color="#4f46e5" />
            )}
          </View>
          <View style={styles.headerText}>
            <Text style={styles.schoolName} numberOfLines={1}>
              {school?.name ?? "CampusCore"}
            </Text>
            <Text style={styles.greeting} numberOfLines={1}>
              Hi, {user?.name ?? "User"}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => {
            if (roles.length > 1) setRoleModalOpen(true);
          }}
          style={styles.roleBadge}
        >
          <Text style={styles.roleBadgeText}>{activeRole ?? user?.role}</Text>
          {roles.length > 1 ? <ChevronDown size={13} color="#ffffff" /> : null}
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadDashboard();
            }}
            tintColor="#4f46e5"
          />
        }
      >
        {loading && !data ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#4f46e5" />
          </View>
        ) : (
          <>
            {/* Live KPI Cards */}
            <View style={styles.kpiGrid}>
              {(data?.kpis ?? []).map((kpi) => (
                <View key={kpi.label} style={styles.kpiCard}>
                  <Text style={styles.kpiLabel}>{kpi.label}</Text>
                  <Text style={styles.kpiValue}>{kpi.value}</Text>
                  <Text style={styles.kpiSub}>{kpi.sublabel}</Text>
                </View>
              ))}
            </View>

            {/* Modules Launcher Grid */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Campus Modules</Text>
              <View style={styles.modulesGrid}>
                {(data?.quickModules ?? []).map((mod) => (
                  <Pressable
                    key={`${mod.label}-${mod.webPath}`}
                    style={({ pressed }) => [
                      styles.moduleCard,
                      pressed && styles.modulePressed,
                    ]}
                    onPress={() => handleModulePress(mod)}
                  >
                    <View style={styles.moduleIconBox}>
                      {renderModuleIcon(mod.icon)}
                    </View>
                    <Text style={styles.moduleLabel} numberOfLines={2}>
                      {mod.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>

            {/* Latest School Notices */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Latest School Notices</Text>
              {(data?.notices ?? []).length === 0 ? (
                <View style={styles.emptyNotice}>
                  <Text style={styles.emptyNoticeText}>No recent notices.</Text>
                </View>
              ) : (
                (data?.notices ?? []).map((n) => (
                  <View key={n.id} style={styles.noticeCard}>
                    <View style={styles.noticeHeader}>
                      <Text style={styles.noticeTitle} numberOfLines={1}>
                        {n.title}
                      </Text>
                      {n.isPinned ? (
                        <View style={styles.pinPill}>
                          <Text style={styles.pinText}>PINNED</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.noticeBody} numberOfLines={2}>
                      {n.content}
                    </Text>
                  </View>
                ))
              )}
            </View>
          </>
        )}
      </ScrollView>

      {/* Multi-Role Switcher Modal */}
      <Modal
        visible={roleModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setRoleModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setRoleModalOpen(false)}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Switch Active Role</Text>
            {roles.map((r) => (
              <Pressable
                key={r.code}
                style={[
                  styles.roleOption,
                  r.code === activeRole && styles.roleOptionActive,
                ]}
                onPress={() => void handleSelectRole(r.code)}
              >
                <Text
                  style={[
                    styles.roleOptionText,
                    r.code === activeRole && styles.roleOptionTextActive,
                  ]}
                >
                  {r.displayName}
                </Text>
              </Pressable>
            ))}
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#0f172a",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logoWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: { width: 34, height: 34, resizeMode: "contain" },
  headerText: { flex: 1 },
  schoolName: { color: "#ffffff", fontSize: 15, fontWeight: "800" },
  greeting: { color: "#94a3b8", fontSize: 12 },
  roleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#4f46e5",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  roleBadgeText: { color: "#ffffff", fontSize: 10, fontWeight: "800" },
  scroll: { padding: 16, gap: 18 },
  loadingBox: { paddingVertical: 60, alignItems: "center" },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  kpiCard: {
    width: "48.4%",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 3,
  },
  kpiLabel: { fontSize: 11, fontWeight: "600", color: "#64748b" },
  kpiValue: { fontSize: 22, fontWeight: "800", color: "#0f172a" },
  kpiSub: { fontSize: 11, color: "#4f46e5", fontWeight: "600" },
  section: { gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: "#0f172a" },
  modulesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  moduleCard: {
    width: "31.2%",
    backgroundColor: "#ffffff",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  modulePressed: { opacity: 0.8 },
  moduleIconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#eef2ff",
    alignItems: "center",
    justifyContent: "center",
  },
  moduleLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: "#1e293b",
    textAlign: "center",
  },
  noticeCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 4,
  },
  noticeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  noticeTitle: { flex: 1, fontSize: 13, fontWeight: "700", color: "#0f172a" },
  pinPill: {
    backgroundColor: "#eef2ff",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pinText: { fontSize: 9, fontWeight: "800", color: "#4338ca" },
  noticeBody: { fontSize: 12, color: "#475569", lineHeight: 17 },
  emptyNotice: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 16,
    alignItems: "center",
  },
  emptyNoticeText: { fontSize: 12, color: "#64748b" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.6)",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 18,
    gap: 10,
  },
  modalTitle: { fontSize: 16, fontWeight: "800", color: "#0f172a", marginBottom: 4 },
  roleOption: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  roleOptionActive: {
    backgroundColor: "#eef2ff",
    borderColor: "#4f46e5",
  },
  roleOptionText: { fontSize: 14, fontWeight: "600", color: "#334155" },
  roleOptionTextActive: { color: "#4338ca", fontWeight: "800" },
});
