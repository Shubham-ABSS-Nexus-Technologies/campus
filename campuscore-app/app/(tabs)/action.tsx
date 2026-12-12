import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Location from "expo-location";
import { Bus, CheckCircle2, MapPin, QrCode, ShieldCheck, Users } from "lucide-react-native";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { DigitalIdCard } from "@/components/DigitalIdCard";
import type { MobileDashboardData } from "@/lib/types";

type AttendanceStatus = "PRESENT" | "ABSENT" | "LATE";

function TeacherAttendanceAction({ schoolSlug }: { schoolSlug: string }) {
  const [sections, setSections] = useState<Array<{ id: string; label: string }>>([]);
  const [sectionId, setSectionId] = useState("");
  const [students, setStudents] = useState<
    Array<{ studentId: string; firstName: string; lastName: string; rollNumber: number; status: AttendanceStatus }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest<{
          sections: Array<{ id: string; name: string; classLevel: { name: string } }>;
        }>("/api/academics/sections", { schoolSlug });
        const mapped = (res.sections ?? []).map((s) => ({
          id: s.id,
          label: `${s.classLevel.name} - ${s.name}`,
        }));
        setSections(mapped);
        if (mapped[0]) setSectionId(mapped[0].id);
      } finally {
        setLoading(false);
      }
    })();
  }, [schoolSlug]);

  useEffect(() => {
    if (!sectionId) return;
    (async () => {
      setLoading(true);
      try {
        const today = new Date().toISOString().slice(0, 10);
        const res = await apiRequest<{
          students: Array<{
            id: string;
            firstName: string;
            lastName: string;
            rollNumber: number;
            status?: AttendanceStatus;
          }>;
        }>(`/api/attendance?sectionId=${sectionId}&date=${today}`, { schoolSlug });
        setStudents(
          (res.students ?? []).map((s) => ({
            studentId: s.id,
            firstName: s.firstName,
            lastName: s.lastName,
            rollNumber: s.rollNumber,
            status: s.status ?? "PRESENT",
          }))
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [sectionId, schoolSlug]);

  async function submitAttendance() {
    if (!sectionId || students.length === 0) return;
    setSaving(true);
    setMsg("");
    try {
      const today = new Date().toISOString().slice(0, 10);
      await apiRequest("/api/attendance", {
        method: "POST",
        schoolSlug,
        body: JSON.stringify({
          sectionId,
          date: today,
          records: students.map((s) => ({
            studentId: s.studentId,
            status: s.status,
          })),
        }),
      });
      setMsg(`Attendance saved for ${students.length} students!`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Failed to save attendance.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>30-Second Daily Attendance</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {sections.map((sec) => (
          <Pressable
            key={sec.id}
            style={[styles.secChip, sec.id === sectionId && styles.secChipActive]}
            onPress={() => setSectionId(sec.id)}
          >
            <Text style={[styles.secChipText, sec.id === sectionId && styles.secChipTextActive]}>
              {sec.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {msg ? (
        <View style={styles.bannerOk}>
          <Text style={styles.bannerOkText}>{msg}</Text>
        </View>
      ) : null}

      {loading ? (
        <ActivityIndicator size="large" color="#dc2626" style={{ marginTop: 30 }} />
      ) : (
        <View style={{ gap: 8 }}>
          {students.map((st) => (
            <View key={st.studentId} style={styles.studentRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.studentName}>
                  #{st.rollNumber} {st.firstName} {st.lastName}
                </Text>
              </View>
              <View style={styles.attBtnGroup}>
                {(["PRESENT", "ABSENT", "LATE"] as const).map((status) => {
                  const active = st.status === status;
                  return (
                    <Pressable
                      key={status}
                      onPress={() =>
                        setStudents((prev) =>
                          prev.map((x) =>
                            x.studentId === st.studentId ? { ...x, status } : x
                          )
                        )
                      }
                      style={[
                        styles.attChip,
                        active &&
                          (status === "PRESENT"
                            ? styles.attPresent
                            : status === "ABSENT"
                            ? styles.attAbsent
                            : styles.attLate),
                      ]}
                    >
                      <Text style={[styles.attChipText, active && { color: "#ffffff" }]}>
                        {status[0]}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}

          <Pressable
            style={[styles.primaryBtn, saving && { opacity: 0.7 }]}
            disabled={saving || students.length === 0}
            onPress={submitAttendance}
          >
            <Text style={styles.primaryBtnText}>
              {saving ? "Submitting..." : "Submit Attendance"}
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

function GatekeeperScannerAction({ schoolSlug }: { schoolSlug: string }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [passCode, setPassCode] = useState("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function verifyCode(code: string) {
    if (!code.trim()) return;
    setScanned(true);
    try {
      const res = await apiRequest<{
        verified: boolean;
        studentName: string;
        className: string;
      }>("/api/transport/gatepass", {
        method: "PATCH",
        schoolSlug,
        body: JSON.stringify({ passCode: code.trim() }),
      });
      setResult({
        ok: true,
        text: `VERIFIED: ${res.studentName} (${res.className}) — Exit/Entry Recorded`,
      });
    } catch (err) {
      setResult({
        ok: false,
        text: err instanceof Error ? err.message : "Invalid Gate Pass QR",
      });
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>QR Gate Pass Scanner</Text>
      {!permission?.granted ? (
        <View style={styles.card}>
          <QrCode size={36} color="#dc2626" />
          <Text style={styles.cardSub}>Camera permission is needed to scan student QR gate passes.</Text>
          <Pressable style={styles.primaryBtn} onPress={requestPermission}>
            <Text style={styles.primaryBtnText}>Enable Camera</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.cameraBox}>
          <CameraView
            style={styles.camera}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
            onBarcodeScanned={
              scanned
                ? undefined
                : (e) => {
                    void verifyCode(e.data);
                  }
            }
          />
          {scanned ? (
            <Pressable
              style={styles.rescanBtn}
              onPress={() => {
                setScanned(false);
                setResult(null);
              }}
            >
              <Text style={styles.primaryBtnText}>Tap to Scan Next Pass</Text>
            </Pressable>
          ) : null}
        </View>
      )}

      {result ? (
        <View style={result.ok ? styles.bannerOk : styles.bannerErr}>
          <Text style={result.ok ? styles.bannerOkText : styles.bannerErrText}>
            {result.text}
          </Text>
        </View>
      ) : null}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Manual Pass Code Entry</Text>
        <TextInput
          style={styles.textInput}
          placeholder="e.g. GP-7A9K2M"
          value={passCode}
          onChangeText={setPassCode}
          autoCapitalize="characters"
        />
        <Pressable style={styles.primaryBtn} onPress={() => void verifyCode(passCode)}>
          <Text style={styles.primaryBtnText}>Verify Pass Code</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function DriverGpsAction({ schoolSlug }: { schoolSlug: string }) {
  const [routes, setRoutes] = useState<
    Array<{ id: string; routeName: string; vehicleNumber: string; tripStatus: string | null }>
  >([]);
  const [selectedRouteId, setSelectedRouteId] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      const res = await apiRequest<{
        routes: Array<{ id: string; routeName: string; vehicleNumber: string; tripStatus: string | null }>;
      }>("/api/transport/gps", { schoolSlug });
      setRoutes(res.routes ?? []);
      if (res.routes?.[0]) setSelectedRouteId(res.routes[0].id);
    })();
  }, [schoolSlug]);

  async function broadcastLocation(tripStatus: "IN_TRANSIT" | "COMPLETED") {
    if (!selectedRouteId) return;
    setLoading(true);
    setStatusMsg("");
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setStatusMsg("Location permission denied.");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      await apiRequest("/api/transport/gps", {
        method: "POST",
        schoolSlug,
        body: JSON.stringify({
          routeId: selectedRouteId,
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
          speed: Math.round((loc.coords.speed ?? 0) * 3.6),
          tripStatus,
        }),
      });
      setStatusMsg(
        `GPS Ping Sent (${tripStatus}): ${loc.coords.latitude.toFixed(4)}, ${loc.coords.longitude.toFixed(4)}`
      );
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : "GPS broadcast failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>Live Driver GPS Console</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Select Assigned Bus Route</Text>
        {routes.map((r) => (
          <Pressable
            key={r.id}
            style={[styles.secChip, r.id === selectedRouteId && styles.secChipActive]}
            onPress={() => setSelectedRouteId(r.id)}
          >
            <Text style={[styles.secChipText, r.id === selectedRouteId && styles.secChipTextActive]}>
              {r.routeName} ({r.vehicleNumber})
            </Text>
          </Pressable>
        ))}

        {statusMsg ? (
          <View style={styles.bannerOk}>
            <Text style={styles.bannerOkText}>{statusMsg}</Text>
          </View>
        ) : null}

        <Pressable
          style={styles.primaryBtn}
          disabled={loading}
          onPress={() => void broadcastLocation("IN_TRANSIT")}
        >
          <MapPin size={16} color="#ffffff" />
          <Text style={styles.primaryBtnText}>
            {loading ? "Sending GPS..." : "Broadcast Live GPS (In Transit)"}
          </Text>
        </Pressable>

        <Pressable
          style={styles.secondaryBtn}
          disabled={loading}
          onPress={() => void broadcastLocation("COMPLETED")}
        >
          <Text style={styles.secondaryBtnText}>End Trip (Completed)</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function StudentParentIdAction({ schoolSlug }: { schoolSlug: string }) {
  const [dash, setDash] = useState<MobileDashboardData | null>(null);
  const [routes, setRoutes] = useState<
    Array<{ id: string; routeName: string; currentStop: string | null; tripStatus: string | null }>
  >([]);

  useEffect(() => {
    void apiRequest<MobileDashboardData>("/api/mobile/dashboard", { schoolSlug }).then(setDash);
    void apiRequest<{
      routes: Array<{ id: string; routeName: string; currentStop: string | null; tripStatus: string | null }>;
    }>("/api/transport/gps", { schoolSlug }).then((r) => setRoutes(r.routes ?? []));
  }, [schoolSlug]);

  const idCard = dash?.digitalIdCard ?? {};
  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>Digital ID &amp; Live Status</Text>
      <DigitalIdCard
        schoolName={String(idCard.schoolName ?? dash?.school?.name ?? "CampusCore School")}
        holderName={String(idCard.name ?? dash?.user?.name ?? "Student")}
        roleLabel={String(dash?.user?.activeRole ?? "MEMBER")}
        codeLabel={String(
          idCard.admissionNumber ?? idCard.wardAdmissionNo ?? idCard.employeeCode ?? "CAMPUS"
        )}
        subDetail={
          idCard.className
            ? String(idCard.className)
            : idCard.wardClass
            ? `Ward: ${idCard.wardName} (${idCard.wardClass})`
            : undefined
        }
        bloodGroup={idCard.bloodGroup ? String(idCard.bloodGroup) : null}
      />

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Live School Bus Status</Text>
        {routes.length === 0 ? (
          <Text style={styles.cardSub}>No active bus routes configured.</Text>
        ) : (
          routes.map((r) => (
            <View key={r.id} style={styles.routeRow}>
              <Bus size={18} color="#dc2626" />
              <View style={{ flex: 1 }}>
                <Text style={styles.routeName}>{r.routeName}</Text>
                <Text style={styles.cardSub}>
                  Status: {r.tripStatus ?? "NOT_STARTED"}
                  {r.currentStop ? ` • At ${r.currentStop}` : ""}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

function AdminCommandAction({ schoolSlug }: { schoolSlug: string }) {
  const [leaves, setLeaves] = useState<
    Array<{ id: string; reason: string; status: string; applicant?: { name: string } }>
  >([]);
  const [msg, setMsg] = useState("");

  const loadLeaves = useCallback(async () => {
    try {
      const res = await apiRequest<{
        leaves: Array<{ id: string; reason: string; status: string; applicant?: { name: string } }>;
      }>("/api/communication/leaves", { schoolSlug });
      setLeaves((res.leaves ?? []).filter((l) => l.status === "PENDING").slice(0, 6));
    } catch {
      // ignore
    }
  }, [schoolSlug]);

  useEffect(() => {
    void loadLeaves();
  }, [loadLeaves]);

  async function reviewLeave(id: string, status: "APPROVED" | "REJECTED") {
    await apiRequest("/api/communication/leaves", {
      method: "PATCH",
      schoolSlug,
      body: JSON.stringify({ id, status }),
    });
    setMsg(`Leave ${status.toLowerCase()}.`);
    await loadLeaves();
  }

  return (
    <ScrollView contentContainerStyle={styles.scroll}>
      <Text style={styles.title}>Admin Quick Approvals</Text>
      {msg ? (
        <View style={styles.bannerOk}>
          <Text style={styles.bannerOkText}>{msg}</Text>
        </View>
      ) : null}
      <View style={styles.card}>
        <View style={styles.rowHeader}>
          <Users size={18} color="#dc2626" />
          <Text style={styles.cardTitle}>Pending Leave Requests ({leaves.length})</Text>
        </View>
        {leaves.length === 0 ? (
          <Text style={styles.cardSub}>All leave applications are cleared!</Text>
        ) : (
          leaves.map((l) => (
            <View key={l.id} style={styles.leaveCard}>
              <Text style={styles.routeName}>{l.applicant?.name ?? "Applicant"}</Text>
              <Text style={styles.cardSub}>{l.reason}</Text>
              <View style={styles.leaveBtns}>
                <Pressable
                  style={styles.approveBtn}
                  onPress={() => void reviewLeave(l.id, "APPROVED")}
                >
                  <CheckCircle2 size={14} color="#ffffff" />
                  <Text style={styles.smallBtnText}>Approve</Text>
                </Pressable>
                <Pressable
                  style={styles.rejectBtn}
                  onPress={() => void reviewLeave(l.id, "REJECTED")}
                >
                  <Text style={styles.smallBtnText}>Reject</Text>
                </Pressable>
              </View>
            </View>
          ))
        )}
      </View>
    </ScrollView>
  );
}

export default function QuickActionTabScreen() {
  const { school, user, activeRole } = useAuth();
  const slug = school?.slug ?? "";
  const roleCode = activeRole ?? user?.role ?? "STUDENT";

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.topBar}>
        <ShieldCheck size={18} color="#ffffff" />
        <Text style={styles.topBarText}>{roleCode} • Quick Action</Text>
      </View>

      {roleCode === "TEACHER" || roleCode === "CLASS_TEACHER" || roleCode === "SUBJECT_TEACHER" ? (
        <TeacherAttendanceAction schoolSlug={slug} />
      ) : roleCode === "GATEKEEPER" || roleCode === "SECURITY" ? (
        <GatekeeperScannerAction schoolSlug={slug} />
      ) : roleCode === "DRIVER" ? (
        <DriverGpsAction schoolSlug={slug} />
      ) : roleCode === "PARENT" || roleCode === "STUDENT" ? (
        <StudentParentIdAction schoolSlug={slug} />
      ) : (
        <AdminCommandAction schoolSlug={slug} />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f8fafc" },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#0f172a",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  topBarText: { color: "#ffffff", fontSize: 14, fontWeight: "800" },
  scroll: { padding: 16, gap: 14 },
  title: { fontSize: 19, fontWeight: "800", color: "#0f172a" },
  chipRow: { gap: 8, paddingVertical: 4 },
  secChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#cbd5e1",
  },
  secChipActive: { backgroundColor: "#dc2626", borderColor: "#dc2626" },
  secChipText: { fontSize: 12, fontWeight: "700", color: "#334155" },
  secChipTextActive: { color: "#ffffff" },
  studentRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 8,
  },
  studentName: { fontSize: 13, fontWeight: "700", color: "#0f172a" },
  attBtnGroup: { flexDirection: "row", gap: 6 },
  attChip: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
    justifyContent: "center",
  },
  attPresent: { backgroundColor: "#16a34a" },
  attAbsent: { backgroundColor: "#dc2626" },
  attLate: { backgroundColor: "#d97706" },
  attChipText: { fontSize: 12, fontWeight: "800", color: "#334155" },
  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#dc2626",
    height: 48,
    borderRadius: 12,
    marginTop: 6,
  },
  primaryBtnText: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  secondaryBtn: {
    alignItems: "center",
    justifyContent: "center",
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    backgroundColor: "#ffffff",
  },
  secondaryBtnText: { color: "#334155", fontSize: 13, fontWeight: "700" },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    gap: 10,
  },
  cardTitle: { fontSize: 15, fontWeight: "800", color: "#0f172a" },
  cardSub: { fontSize: 12, color: "#64748b" },
  cameraBox: { height: 280, borderRadius: 16, overflow: "hidden", backgroundColor: "#000" },
  camera: { flex: 1 },
  rescanBtn: {
    backgroundColor: "#dc2626",
    paddingVertical: 12,
    alignItems: "center",
  },
  textInput: {
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14,
  },
  bannerOk: {
    backgroundColor: "#ecfdf5",
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 10,
    padding: 12,
  },
  bannerOkText: { color: "#065f46", fontSize: 12, fontWeight: "700" },
  bannerErr: {
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 10,
    padding: 12,
  },
  bannerErrText: { color: "#b91c1c", fontSize: 12, fontWeight: "700" },
  routeRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 },
  routeName: { fontSize: 13, fontWeight: "700", color: "#0f172a" },
  rowHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  leaveCard: {
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 10,
    gap: 6,
  },
  leaveBtns: { flexDirection: "row", gap: 8 },
  approveBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#16a34a",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  rejectBtn: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  smallBtnText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
});
