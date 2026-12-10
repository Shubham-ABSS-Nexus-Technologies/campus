import { getAppDomain } from "./host";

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
        const suffix = pattern.slice(1); // ".campuscore.website"
        return normalized.endsWith(suffix) || normalized === pattern.slice(2);
      }
      return normalized === pattern;
    });
  }

  // Automatic allowlist from NEXT_PUBLIC_APP_DOMAIN
  const appDomain = getAppDomain();
  if (
    appDomain !== "localhost" &&
    (normalized === appDomain || normalized.endsWith(`.${appDomain}`))
  ) {
    return true;
  }

  // Allow localhost / *.localhost / 127.0.0.1 only outside production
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
  const secret = process.env.TURNSTILE_SECRET;
  if (!secret || secret.trim().length === 0) {
    console.warn(
      "[TURNSTILE] TURNSTILE_SECRET is not set — skipping server-side siteverify."
    );
    return { ok: true, skipped: true };
  }

  if (typeof token !== "string" || token.length === 0 || token.length > 2048) {
    return { ok: false, error: "Please complete the human verification check." };
  }

  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      ...(clientIp ? { remoteip: clientIp } : {}),
    });

    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(10_000),
        body,
      }
    );

    if (!res.ok) {
      return { ok: false, error: "Verification service unavailable." };
    }

    const result = (await res.json()) as {
      success?: boolean;
      action?: string;
      hostname?: string;
    };

    if (
      result.success !== true ||
      result.action !== expectedAction ||
      !isAllowedHostname(result.hostname)
    ) {
      return {
        ok: false,
        error: "Human verification failed. Please retry.",
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Verification check timed out. Please retry.",
    };
  }
}
