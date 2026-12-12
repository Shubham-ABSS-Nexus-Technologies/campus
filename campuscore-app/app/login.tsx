import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Redirect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ArrowRight, Eye, EyeOff, Lock, Mail, RefreshCw, School } from "lucide-react-native";
import { useAuth } from "@/lib/auth-context";

const SUNRISE_DEMO_ROLES = [
  { label: "Admin", email: "admin@sunrise.com" },
  { label: "Teacher", email: "teacher@sunrise.com" },
  { label: "Parent", email: "parent@sunrise.com" },
  { label: "Student", email: "student@sunrise.com" },
  { label: "Gatekeeper", email: "gatekeeper@sunrise.com" },
  { label: "Driver", email: "driver@sunrise.com" },
];

export default function SchoolLoginScreen() {
  const router = useRouter();
  const { school, signIn, clearSchool } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!school) {
    return <Redirect href="/school-finder" />;
  }

  async function handleLogin(loginEmail = email, loginPassword = password) {
    setError("");
    if (!loginEmail.trim() || !loginPassword) {
      setError("Please enter your email and password.");
      return;
    }
    setLoading(true);
    try {
      await signIn(loginEmail.trim(), loginPassword);
      router.replace("/(tabs)");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  }

  async function handleChangeSchool() {
    await clearSchool();
    router.replace("/school-finder");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.banner}>
            <View style={styles.logoOuter}>
              <View style={styles.logoInner}>
                {school.logoUrl ? (
                  <Image source={{ uri: school.logoUrl }} style={styles.logoImg} />
                ) : (
                  <School size={34} color="#4f46e5" />
                )}
              </View>
            </View>
            <Text style={styles.welcomeLabel}>WELCOME TO</Text>
            <Text style={styles.schoolName}>{school.name}</Text>
            <Text style={styles.schoolSub}>
              {school.board}
              {school.city ? ` • ${school.city}` : ""}
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Sign in to Portal</Text>
              <Pressable onPress={handleChangeSchool} style={styles.changeBtn}>
                <RefreshCw size={12} color="#4f46e5" />
                <Text style={styles.changeText}>Change School</Text>
              </Pressable>
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email Address</Text>
              <View style={styles.inputWrap}>
                <Mail size={16} color="#64748b" />
                <TextInput
                  style={styles.input}
                  placeholder="you@school.com"
                  placeholderTextColor="#94a3b8"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Password</Text>
              <View style={styles.inputWrap}>
                <Lock size={16} color="#64748b" />
                <TextInput
                  style={styles.input}
                  placeholder="Enter your password"
                  placeholderTextColor="#94a3b8"
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <Pressable onPress={() => setShowPassword((v) => !v)} hitSlop={8}>
                  {showPassword ? (
                    <EyeOff size={18} color="#475569" />
                  ) : (
                    <Eye size={18} color="#475569" />
                  )}
                </Pressable>
              </View>
            </View>

            <Pressable
              style={[styles.submitBtn, loading && styles.submitDisabled]}
              disabled={loading}
              onPress={() => handleLogin()}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Text style={styles.submitText}>Sign In</Text>
                  <ArrowRight size={18} color="#ffffff" />
                </>
              )}
            </Pressable>

            {school.slug === "sunrise" ? (
              <View style={styles.demoWrap}>
                <Text style={styles.demoTitle}>DEMO QUICK SIGN-IN (Password@123)</Text>
                <View style={styles.demoGrid}>
                  {SUNRISE_DEMO_ROLES.map((item) => (
                    <Pressable
                      key={item.email}
                      style={styles.demoChip}
                      onPress={() => {
                        setEmail(item.email);
                        setPassword("Password@123");
                        void handleLogin(item.email, "Password@123");
                      }}
                    >
                      <Text style={styles.demoChipText}>{item.label}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </View>

          <Text style={styles.footerText}>powered by CampusCore</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    gap: 20,
  },
  banner: {
    alignItems: "center",
  },
  logoOuter: {
    padding: 6,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.12)",
    marginBottom: 12,
  },
  logoInner: {
    width: 68,
    height: 68,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logoImg: {
    width: 60,
    height: 60,
    resizeMode: "contain",
  },
  welcomeLabel: {
    color: "#a5b4fc",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2.5,
  },
  schoolName: {
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 4,
  },
  schoolSub: {
    color: "#94a3b8",
    fontSize: 12,
    marginTop: 4,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 20,
    gap: 14,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  changeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#eef2ff",
  },
  changeText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#4f46e5",
  },
  errorBox: {
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 12,
    fontWeight: "600",
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 48,
    gap: 8,
    backgroundColor: "#f8fafc",
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#0f172a",
  },
  submitBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#4f46e5",
    height: 50,
    borderRadius: 12,
    gap: 8,
    marginTop: 4,
  },
  submitDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  demoWrap: {
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 12,
    gap: 8,
  },
  demoTitle: {
    fontSize: 10,
    fontWeight: "700",
    color: "#64748b",
  },
  demoGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  demoChip: {
    backgroundColor: "#f1f5f9",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  demoChipText: {
    fontSize: 11,
    fontWeight: "600",
    color: "#334155",
  },
  footerText: {
    textAlign: "center",
    color: "#64748b",
    fontSize: 12,
  },
});
