import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://campuscore.website";
  const now = new Date();
  const routes = [
    "/",
    "/features",
    "/roles",
    "/pricing",
    "/about",
    "/demo-portal",
    "/status",
    "/support",
    "/campus-hub",
    "/jobs",
    "/book-demo",
    "/privacy",
    "/privacy-policy",
    "/terms",
    "/refund-policy",
    "/delete-account",
  ];

  return routes.map((route) => ({
    url: `${base}${route}`,
    lastModified: now,
    changeFrequency: route === "/" ? "weekly" : "monthly",
    priority: route === "/" ? 1 : 0.7,
  }));
}
