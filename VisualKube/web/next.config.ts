import path from "node:path";
import type { NextConfig } from "next";

/** API server origin. The browser only ever talks to :8703; Next proxies /api/* to the Express server. */
const API_ORIGIN = (process.env.API_ORIGIN ?? "http://localhost:8704").replace(/\/+$/, "");

const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  agentRules: false,
  ...(basePath ? { basePath } : {}),
  // 10MB attachments + multipart overhead must pass through the proxy untouched.
  experimental: {
    proxyClientMaxBodySize: "12mb",
  },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` }];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // GIS popup needs same-origin-allow-popups to post the credential back.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
    ];
  },
  turbopack: {
    // root and server/ each have a lockfile; pin the app root so Next does not guess the workspace
    root: path.resolve(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
