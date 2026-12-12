import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WebView, type WebViewNavigation, type WebViewProps } from "react-native-webview";
import * as Network from "expo-network";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { RefreshCw, WifiOff, ArrowLeft } from "lucide-react-native";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

const EXTERNAL_SCHEMES = [
  "upi://",
  "phonepe://",
  "tez://",
  "gpay://",
  "paytmmp://",
  "whatsapp://",
  "tel:",
  "mailto:",
  "intent://",
];

const TypedWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebView> }
>;

export function CampusWebView({ path = "/" }: { path?: string }) {
  const { school, homeRoute } = useAuth();
  const webViewRef = useRef<WebView>(null);
  const [bridgeUrl, setBridgeUrl] = useState<string | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isOffline, setIsOffline] = useState(false);
  const [loadingBridge, setLoadingBridge] = useState(true);
  const [error, setError] = useState("");

  const targetPath = path && path.startsWith("/") ? path : homeRoute || "/";

  const initBridge = useCallback(async () => {
    setError("");
    setLoadingBridge(true);
    try {
      try {
        const net = await Network.getNetworkStateAsync();
        if (net.isConnected === false) {
          setIsOffline(true);
          setLoadingBridge(false);
          return;
        }
      } catch {
        // Proceed if expo-network check is unavailable in Expo Go
      }
      setIsOffline(false);

      const res = await apiRequest<{
        ok: boolean;
        redirectUrl: string;
        bridgeUrl: string;
      }>(`/api/mobile/webview-session?next=${encodeURIComponent(targetPath)}`, {
        schoolSlug: school?.slug,
      });
      setBridgeUrl(res.bridgeUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not establish ERP session."
      );
    } finally {
      setLoadingBridge(false);
    }
  }, [school?.slug, targetPath]);

  useEffect(() => {
    void initBridge();
  }, [initBridge]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [canGoBack]);

  async function handleFileDownload(url: string) {
    try {
      const filename = `campuscore-${Date.now()}.pdf`;
      const downloaded = await File.downloadFileAsync(
        url,
        new File(Paths.cache, filename)
      );
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(downloaded.uri);
      }
    } catch {
      void Linking.openURL(url);
    }
  }

  function handleShouldStartLoad(req: { url: string }): boolean {
    const url = req.url;
    const lower = url.toLowerCase();

    if (EXTERNAL_SCHEMES.some((scheme) => lower.startsWith(scheme))) {
      void Linking.openURL(url);
      return false;
    }

    if (
      lower.includes(".pdf") ||
      lower.includes("/api/fees/tally-export") ||
      lower.includes("download=1")
    ) {
      void handleFileDownload(url);
      return false;
    }

    return true;
  }

  if (isOffline) {
    return (
      <View style={styles.center}>
        <WifiOff size={44} color="#64748b" />
        <Text style={styles.offlineTitle}>You are offline</Text>
        <Text style={styles.offlineSub}>
          Check your internet connection and retry to load the CampusCore ERP portal.
        </Text>
        <Pressable style={styles.retryBtn} onPress={initBridge}>
          <RefreshCw size={16} color="#ffffff" />
          <Text style={styles.retryText}>Retry Connection</Text>
        </Pressable>
      </View>
    );
  }

  if (loadingBridge) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#dc2626" />
        <Text style={styles.loadingText}>Connecting securely to {school?.name}...</Text>
      </View>
    );
  }

  if (error || !bridgeUrl) {
    return (
      <View style={styles.center}>
        <Text style={styles.offlineTitle}>Could not load ERP</Text>
        <Text style={styles.offlineSub}>{error || "Session unavailable."}</Text>
        <Pressable style={styles.retryBtn} onPress={initBridge}>
          <RefreshCw size={16} color="#ffffff" />
          <Text style={styles.retryText}>Retry</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {progress > 0 && progress < 1 ? (
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      ) : null}

      {canGoBack ? (
        <View style={styles.miniBar}>
          <Pressable
            style={styles.miniBack}
            onPress={() => webViewRef.current?.goBack()}
          >
            <ArrowLeft size={14} color="#dc2626" />
            <Text style={styles.miniBackText}>Back</Text>
          </Pressable>
          <Pressable onPress={() => webViewRef.current?.reload()}>
            <RefreshCw size={14} color="#475569" />
          </Pressable>
        </View>
      ) : null}

      <TypedWebView
        ref={webViewRef}
        source={{ uri: bridgeUrl }}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowFileAccess
        onLoadProgress={(e) => setProgress(e.nativeEvent.progress)}
        onNavigationStateChange={(nav: WebViewNavigation) => setCanGoBack(nav.canGoBack)}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onFileDownload={({ nativeEvent }) => {
          void handleFileDownload(nativeEvent.downloadUrl);
        }}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#ffffff" },
  webview: { flex: 1 },
  progressTrack: {
    height: 3,
    backgroundColor: "#e2e8f0",
    width: "100%",
  },
  progressFill: {
    height: 3,
    backgroundColor: "#dc2626",
  },
  miniBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: "#f8fafc",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  miniBack: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  miniBackText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#dc2626",
  },
  center: {
    flex: 1,
    backgroundColor: "#f8fafc",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  offlineTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0f172a",
  },
  offlineSub: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
  },
  loadingText: {
    fontSize: 13,
    color: "#475569",
    fontWeight: "600",
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#dc2626",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 12,
    marginTop: 6,
  },
  retryText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});
