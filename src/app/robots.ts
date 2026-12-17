import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/demo-portal", "/status", "/support", "/campus-hub", "/jobs", "/book-demo"],
        disallow: [
          "/api/",
          "/admin/",
          "/super-admin/",
          "/student/",
          "/teacher/",
          "/parent/",
          "/accountant/",
          "/gatekeeper/",
          "/ops/",
        ],
      },
    ],
    sitemap: "https://campuscore.website/sitemap.xml",
  };
}
