import type { NextConfig } from "next";

// While the API moves into this app (planB.md), requests for routes not moved yet are
// forwarded to NestJS. The browser always sees one site, so SameSite=Lax cookies work.
const apiProxyTarget = process.env.API_PROXY_TARGET?.replace(/\/+$/, "");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  async rewrites() {
    // `fallback` runs only when no route here matches, including dynamic ones.
    return {
      beforeFiles: [],
      afterFiles: [],
      fallback: apiProxyTarget
        ? [{ source: "/api/:path*", destination: `${apiProxyTarget}/api/:path*` }]
        : [],
    };
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
