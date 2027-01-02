import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/"],
        disallow: [
          "/dashboard",
          "/dashboard/",
          "/api/",
          "/verify/",
          "/login",
          "/forgot-password",
          "/reset-password",
          "/change-password",
          "/admission-enquiry",
          "/demo-portal",
          "/admin/",
          "/super-admin/",
          "/student/",
          "/teacher/",
          "/parent/",
          "/accountant/",
          "/gatekeeper/",
          "/ops/",
          "/staff/",
          "/profile/",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
