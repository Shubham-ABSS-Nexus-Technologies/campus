import type { Metadata } from "next";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") ||
  (process.env.NEXT_PUBLIC_APP_DOMAIN?.trim()
    ? `https://${process.env.NEXT_PUBLIC_APP_DOMAIN.trim()
        .replace(/^https?:\/\//i, "")
        .replace(/\/.*$/, "")
        .split(":")[0]
        .toLowerCase()}`
    : "https://campuscore.website");

export function buildPublicMetadata({
  title,
  description,
  path,
  noIndex = false,
}: {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
}): Metadata {
  const canonicalUrl = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: "website",
    },
    ...(noIndex ? { robots: { index: false, follow: false } } : {}),
  };
}
