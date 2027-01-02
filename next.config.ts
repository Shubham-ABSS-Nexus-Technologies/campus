import type { NextConfig } from "next";

const EDGE_PUBLIC_CACHE = "public, s-maxage=60, stale-while-revalidate=300";

const nextConfig: NextConfig = {
  compress: true,
  generateEtags: true,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async redirects() {
    return [
      {
        source: "/demo-portal",
        destination: "/book-demo",
        permanent: false,
      },
    ];
  },
  async headers() {
    const publicMarketingPaths = [
      "/features",
      "/roles",
      "/pricing",
      "/about",
      "/book-demo",
      "/privacy",
      "/privacy-policy",
      "/terms",
      "/refund-policy",
      "/status",
      "/support",
      "/campus-hub",
      "/jobs",
    ];

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
      {
        source: "/images/(.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
          { key: "Vary", value: "Accept-Encoding" },
        ],
      },
      ...publicMarketingPaths.map((source) => ({
        source,
        headers: [
          { key: "Cache-Control", value: EDGE_PUBLIC_CACHE },
          { key: "Vary", value: "Accept-Encoding" },
        ],
      })),
    ];
  },
};

export default nextConfig;
