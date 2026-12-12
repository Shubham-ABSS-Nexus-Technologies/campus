import { getAuthToken, getSelectedSchool } from "./storage";

const DEFAULT_DOMAIN = "campuscore.website";
const REQUEST_TIMEOUT_MS = 8000;

export function getApiDomain(): string {
  const configured = process.env.EXPO_PUBLIC_API_DOMAIN;
  if (configured && configured.trim().length > 0) {
    return configured.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  }
  return DEFAULT_DOMAIN;
}

export function getRootApiBaseUrl(): string {
  const domain = getApiDomain();
  const isLocal = domain.startsWith("localhost") || domain.startsWith("127.0.0.1");
  return `${isLocal ? "http" : "https"}://${domain}`;
}

export function getSchoolBaseUrl(slug: string): string {
  const domain = getApiDomain();
  const isLocal = domain.startsWith("localhost") || domain.startsWith("127.0.0.1");
  return `${isLocal ? "http" : "https"}://${slug.toLowerCase().trim()}.${domain}`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { schoolSlug?: string; useRoot?: boolean } = {}
): Promise<T> {
  const { schoolSlug, useRoot, headers: customHeaders, ...rest } = options;

  let baseUrl = getRootApiBaseUrl();
  if (!useRoot) {
    const slug = schoolSlug ?? (await getSelectedSchool())?.slug;
    if (slug) {
      baseUrl = getSchoolBaseUrl(slug);
    }
  }

  const token = await getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(customHeaders as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const res = await fetch(`${baseUrl}${normalizedPath}`, {
      ...rest,
      headers,
      signal: controller.signal,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const errMsg =
        typeof data?.error === "string"
          ? `${data.error} (HTTP ${res.status})`
          : `Request failed (HTTP ${res.status})`;
      throw new Error(errMsg);
    }
    return data as T;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error("Server request timed out (8s). Check your internet connection.");
    }
    throw err instanceof Error ? err : new Error("Network request failed.");
  } finally {
    clearTimeout(timeoutId);
  }
}
