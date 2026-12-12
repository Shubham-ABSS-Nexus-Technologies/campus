import React, { useCallback, useEffect, useMemo, useState } from "react";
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
  Briefcase,
  Building2,
  Bus,
  Calendar,
  CheckSquare,
  ChevronDown,
  FileBadge,
  FileText,
  GraduationCap,
  HeartPulse,
  LayoutDashboard,
  Library,
  LifeBuoy,
  QrCode,
  Receipt,
  School,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Users,
  Wallet,
} from "lucide-react-native";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { MobileDashboardData, QuickModule } from "@/lib/types";

function renderModuleIcon(iconName: string) {
  const props = { size: 22, color: "#dc2626" };
  switch (iconName) {
    case "LayoutDashboard":
      return <LayoutDashboard {...props} />;
    case "BookOpen":
      return <BookOpen {...props} />;
    case "Calendar":
      return <Calendar {...props} />;
    case "GraduationCap":
      return <GraduationCap {...props} />;
    case "UserPlus":
      return <UserPlus {...props} />;
    case "Users":
      return <Users {...props} />;
    case "FileBadge":
      return <FileBadge {...props} />;
    case "Briefcase":
      return <Briefcase {...props} />;
    case "Wallet":
      return <Wallet {...props} />;
    case "CheckSquare":
      return <CheckSquare {...props} />;
    case "Bus":
      return <Bus {...props} />;
    case "Library":
      return <Library {...props} />;
    case "Receipt":
      return <Receipt {...props} />;
    case "ShieldAlert":
      return <ShieldAlert {...props} />;
    case "LifeBuoy":
      return <LifeBuoy {...props} />;
    case "ShieldCheck":
      return <ShieldCheck {...props} />;
    case "Sparkles":
      return <Sparkles {...props} />;
    case "Settings":
      return <Settings {...props} />;
    case "Building2":
      return <Building2 {...props} />;
    case "HeartPulse":
      return <HeartPulse {...props} />;
    case "FileText":
      return <FileText {...props} />;
    case "Award":
      return <Award {...props} />;
    case "QrCode":
      return <QrCode {...props} />;
    case "Bell":
      return <Bell {...props} />;
    default:
      return <LayoutDashboard {...props} />;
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

  const groupedModules = useMemo(() => {
    const modules = data?.quickModules ?? [];
    const groups: Array<{ title: string; items: QuickModule[] }> = [];
    for (const m of modules) {
      const title = m.group ?? "Campus Modules";
      let existing = groups.find((g) => g.title === title);
      if (!existing) {
        existing = { title, items: [] };
        groups.push(existing);
      }
      existing.items.push(m);
    }
    return groups;
  }, [data?.quickModules]);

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
              <School size={20} color="#dc2626" />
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
            tintColor="#dc2626"
          />
        }
      >
        {loading && !data ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#dc2626" />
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

            {/* Grouped Modules Launcher matching Website Sidebar */}
            {groupedModules.map((group) => (
              <View key={group.title} style={styles.section}>
                <Text style={styles.sectionTitle}>{group.title}</Text>
                <View style={styles.modulesGrid}>
                  {group.items.map((mod) => (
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
            ))}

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
    backgroundColor: "#dc2626",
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
  kpiSub: { fontSize: 11, color: "#dc2626", fontWeight: "600" },
  section: { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "800", color: "#0f172a", textTransform: "uppercase", letterSpacing: 0.5 },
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
    backgroundColor: "#fef2f2",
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
    backgroundColor: "#fef2f2",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  pinText: { fontSize: 9, fontWeight: "800", color: "#b91c1c" },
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
    backgroundColor: "#fef2f2",
    borderColor: "#dc2626",
  },
  roleOptionText: { fontSize: 14, fontWeight: "600", color: "#334155" },
  roleOptionTextActive: { color: "#b91c1c", fontWeight: "800" },
});
