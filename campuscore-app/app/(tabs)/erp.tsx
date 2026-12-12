import React from "react";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CampusWebView } from "@/components/CampusWebView";
import { useAuth } from "@/lib/auth-context";

export default function ErpWebViewTab() {
  const { path } = useLocalSearchParams<{ path?: string }>();
  const { homeRoute } = useAuth();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#ffffff" }} edges={["top"]}>
      <CampusWebView path={typeof path === "string" ? path : homeRoute} />
    </SafeAreaView>
  );
}
