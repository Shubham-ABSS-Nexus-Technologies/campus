import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const routes = [
    "/",
    "/about",
    "/schools",
    "/colleges",
    "/features",
    "/pricing",
    "/roles",
    "/admissions",
    "/book-demo",
    "/support",
    "/jobs",
    "/status",
    "/privacy",
    "/privacy-policy",
    "/terms",
    "/refund-policy",
  ];

  return routes.map((route) => ({
    url: route === "/" ? SITE_URL : `${SITE_URL}${route}`,
    lastModified: now,
    changeFrequency: route === "/" ? "weekly" : "monthly",
    priority: route === "/" ? 1 : 0.7,
  }));
}
