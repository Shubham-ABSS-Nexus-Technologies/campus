import React, { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/lib/auth-context";

function RootNavigator() {
  const { isReady } = useAuth();

  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      try {
        void SplashScreen.hideAsync();
      } catch {
        // ignore in Expo Go
      }
    }, 1500);

    if (isReady) {
      try {
        void SplashScreen.hideAsync();
      } catch {
        // ignore
      } finally {
        clearTimeout(fallbackTimer);
      }
    }

    return () => clearTimeout(fallbackTimer);
  }, [isReady]);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
