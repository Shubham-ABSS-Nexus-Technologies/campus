import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getAppDomain } from "./host";

function getTurnstileSecret(): string | undefined {
  let raw = process.env.TURNSTILE_SECRET;
  if (!raw) {
    try {
      const ctx = getCloudflareContext();
      const envRecord = ctx?.env as unknown as Record<string, unknown> | undefined;
      if (envRecord?.TURNSTILE_SECRET) {
        raw = String(envRecord.TURNSTILE_SECRET);
      }
    } catch {
      // Not in Cloudflare Worker context
    }
  }
  const cleaned = raw?.trim().replace(/^["']|["']$/g, "").trim();
  return cleaned || undefined;
}

export interface TurnstileVerifyResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

function isAllowedHostname(hostname: string | undefined): boolean {
  if (!hostname) return false;
  const normalized = hostname.toLowerCase().trim();

  const configured = (process.env.TURNSTILE_HOSTNAMES ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);

  if (configured.length > 0) {
    return configured.some((pattern) => {
      if (pattern.startsWith("*.")) {
        const suffix = pattern.slice(1);
        return normalized.endsWith(suffix) || normalized === pattern.slice(2);
      }
      return normalized === pattern;
    });
  }

  const appDomain = getAppDomain();
  if (
    appDomain !== "localhost" &&
    (normalized === appDomain || normalized.endsWith(`.${appDomain}`))
  ) {
    return true;
  }

  if (process.env.NODE_ENV !== "production") {
    if (
      normalized === "localhost" ||
      normalized === "127.0.0.1" ||
      normalized.endsWith(".localhost")
    ) {
      return true;
    }
  }

  return false;
}

export async function verifyTurnstileToken({
  token,
  expectedAction,
  clientIp,
}: {
  token: unknown;
  expectedAction: string;
  clientIp?: string | null;
}): Promise<TurnstileVerifyResult> {
  const secret = getTurnstileSecret();
  if (!secret) {
    console.warn(
      "[TURNSTILE] TURNSTILE_SECRET is not set — skipping server-side siteverify."
    );
    return { ok: true, skipped: true };
  }

  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return { ok: false, error: "Please complete the human verification check." };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10_000);

  try {
    const cleanIp =
      clientIp && clientIp !== "unknown" ? clientIp.split(",")[0].trim() : undefined;

    const formData = new FormData();
    formData.append("secret", secret);
    formData.append("response", token);
    if (cleanIp) {
      formData.append("remoteip", cleanIp);
    }

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        signal: controller.signal,
        body: formData,
      }
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const safeSnippet = errText.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
      console.error("Turnstile siteverify HTTP error:", res.status, safeSnippet);
      return {
        ok: false,
        error: `Verification service unavailable (HTTP ${res.status}${safeSnippet ? `: ${safeSnippet}` : ""}).`,
      };
    }

    const result = (await res.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
      "error-codes"?: string[];
    };

    if (
      result.success !== true ||
      result.action !== expectedAction ||
      !isAllowedHostname(result.hostname)
    ) {
      console.warn("Turnstile verification rejected:", {
        success: result.success,
        action: result.action,
        expectedAction,
        hostname: result.hostname,
        errors: result["error-codes"],
      });
      return {
        ok: false,
        error: "Human verification failed. Please retry.",
      };
    }

    return { ok: true };
  } catch (err) {
    console.error("Turnstile siteverify exception:", err);
    return {
      ok: false,
      error: "Verification check timed out. Please retry.",
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
