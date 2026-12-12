import React from "react";
import { Redirect } from "expo-router";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useAuth } from "@/lib/auth-context";

export default function IndexGate() {
  const { isReady, token, school, user } = useAuth();

  if (!isReady) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color="#6366f1" />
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
  },
});
