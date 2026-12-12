import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Network from "expo-network";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { WebView, type WebViewNavigation, type WebViewProps } from "react-native-webview";
import { RefreshCw, School, WifiOff } from "lucide-react-native";

const DEFAULT_ENTRY_URL = "https://campuscore.website/login";
const SAVED_SCHOOL_KEY = "campuscore_saved_school_origin";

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

export default function CampusCoreWebApp() {
  const webViewRef = useRef<WebView>(null);
  const lastBackPressRef = useRef<number>(0);

  const [entryUrl, setEntryUrl] = useState<string | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isOffline, setIsOffline] = useState(false);

  const checkConnectivityAndLoad = useCallback(async () => {
    try {
      const net = await Network.getNetworkStateAsync();
      if (net.isConnected === false) {
        setIsOffline(true);
        return;
      }
    } catch {
      // Proceed if expo-network check is unavailable
    }
    setIsOffline(false);

    let savedOrigin: string | null = null;
    try {
      savedOrigin = await AsyncStorage.getItem(SAVED_SCHOOL_KEY);
    } catch {
      savedOrigin = null;
    }

    setEntryUrl(savedOrigin ? `${savedOrigin}/login` : DEFAULT_ENTRY_URL);
  }, []);

  useEffect(() => {
    const fallbackTimer = setTimeout(() => {
      setEntryUrl((prev) => prev ?? DEFAULT_ENTRY_URL);
    }, 500);

    void checkConnectivityAndLoad().finally(() => {
      clearTimeout(fallbackTimer);
    });

    return () => clearTimeout(fallbackTimer);
  }, [checkConnectivityAndLoad]);

  useEffect(() => {
    if (Platform.OS !== "android") return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }

      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        BackHandler.exitApp();
        return true;
      }

      lastBackPressRef.current = now;
      ToastAndroid.show("Press back again to exit", ToastAndroid.SHORT);
      return true;
    });

    return () => sub.remove();
  }, [canGoBack]);

  function handleNavigationStateChange(nav: WebViewNavigation) {
    setCanGoBack(nav.canGoBack);

    try {
      const parsed = new URL(nav.url);
      const host = parsed.hostname.toLowerCase();

      if (
        (host === "campuscore.website" || host === "www.campuscore.website") &&
        parsed.pathname === "/login"
      ) {
        void AsyncStorage.removeItem(SAVED_SCHOOL_KEY).catch(() => {});
        return;
      }

      if (host.endsWith(".campuscore.website")) {
        const sub = host.slice(0, -".campuscore.website".length);
        if (sub && sub !== "www" && sub !== "admin") {
          void AsyncStorage.setItem(
            SAVED_SCHOOL_KEY,
            `https://${sub}.campuscore.website`
          ).catch(() => {});
        }
      }
    } catch {
      // Ignore non-standard URLs
    }
  }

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
      void Linking.openURL(url).catch(() => {});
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
      <SafeAreaView style={styles.safe}>
        <View style={styles.offlineContainer}>
          <View style={styles.offlineBadge}>
            <WifiOff size={36} color="#dc2626" />
          </View>
          <Text style={styles.offlineTitle}>No Internet Connection</Text>
          <Text style={styles.offlineSubtitle}>
            Please check your Wi-Fi or mobile data connection and try again to access
            CampusCore.
          </Text>
          <Pressable
            style={styles.retryButton}
            onPress={() => {
              void checkConnectivityAndLoad();
              webViewRef.current?.reload();
            }}
          >
            <RefreshCw size={16} color="#ffffff" />
            <Text style={styles.retryText}>Retry Connection</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (!entryUrl) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingScreen}>
          <View style={styles.brandIcon}>
            <School size={28} color="#ffffff" />
          </View>
          <ActivityIndicator size="large" color="#dc2626" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      {progress > 0 && progress < 1 ? (
        <View style={styles.progressTrack}>
          <View
            style={[styles.progressBar, { width: `${Math.round(progress * 100)}%` }]}
          />
        </View>
      ) : null}

      <TypedWebView
        ref={webViewRef}
        source={{ uri: entryUrl }}
        style={styles.webview}
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        geolocationEnabled
        allowFileAccess
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        pullToRefreshEnabled
        setSupportMultipleWindows={false}
        applicationNameForUserAgent="CampusCoreAndroidApp/1.0"
        injectedJavaScriptBeforeContentLoaded={`
          (function() {
            var origOpen = window.open;
            window.open = function(url) {
              if (url && typeof url === 'string') {
                window.location.href = url;
                return null;
              }
              return origOpen ? origOpen.apply(window, arguments) : null;
            };
          })();
          true;
        `}
        onOpenWindow={(e: { nativeEvent?: { targetUrl?: string } }) => {
          const targetUrl = e?.nativeEvent?.targetUrl;
          if (targetUrl) {
            webViewRef.current?.injectJavaScript(
              `window.location.href = ${JSON.stringify(targetUrl)}; true;`
            );
          }
        }}
        onLoadProgress={(e) => setProgress(e.nativeEvent.progress)}
        onNavigationStateChange={handleNavigationStateChange}
        onShouldStartLoadWithRequest={handleShouldStartLoad}
        onFileDownload={({ nativeEvent }) => {
          void handleFileDownload(nativeEvent.downloadUrl);
        }}
        onError={() => setIsOffline(true)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  webview: {
    flex: 1,
  },
  progressTrack: {
    height: 2,
    width: "100%",
    backgroundColor: "#e2e8f0",
  },
  progressBar: {
    height: 2,
    backgroundColor: "#dc2626",
  },
  loadingScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    backgroundColor: "#f8fafc",
  },
  brandIcon: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
  },
  offlineContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 12,
    backgroundColor: "#f8fafc",
  },
  offlineBadge: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: "#fef2f2",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  offlineTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#0f172a",
  },
  offlineSubtitle: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 20,
  },
  retryButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#dc2626",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 8,
  },
  retryText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
});
