import React, { useEffect, useState } from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { useAuth } from "@/lib/auth-context";

export default function IndexGate() {
  const { isReady, token, school, user } = useAuth();
  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTimedOut(true);
    }, 2000);
    return () => clearTimeout(timer);
  }, []);

  if (!isReady && !timedOut) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#6366f1" />
        <Text style={styles.text}>Loading CampusCore...</Text>
      </View>
    );
  }

  if (token && school && user) {
    return <Redirect href="/(tabs)" />;
  }

  if (school) {
    return <Redirect href="/login" />;
  }

  return <Redirect href="/school-finder" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  text: {
    color: "#cbd5e1",
    fontSize: 13,
    fontWeight: "600",
  },
});
