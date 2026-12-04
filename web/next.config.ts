import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const hub = path.resolve(__dirname, "..");
const apiOrigin = (process.env.API_ORIGIN ?? "http://127.0.0.1:8704").replace(/\/+$/, "");

function courseRewrites(): { source: string; destination: string }[] {
  const rules = [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  if (!fs.existsSync(hub)) return rules;
  for (const name of fs.readdirSync(hub)) {
    const file = path.join(hub, name, "course.json");
    if (!fs.existsSync(file)) continue;
    let course: { slug?: string; kind?: string; upstream?: string };
    try {
      course = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch {
      continue;
    }
    if (course.kind !== "proxy" || !course.slug || !course.upstream) continue;
    const upstream = course.upstream.replace(/\/+$/, "");
    rules.push(
      { source: `/${course.slug}`, destination: `${upstream}/${course.slug}` },
      { source: `/${course.slug}/:path*`, destination: `${upstream}/${course.slug}/:path*` },
    );
  }
  return rules;
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  agentRules: false,
  experimental: { proxyClientMaxBodySize: "12mb", agentUpgrade: false },
  async rewrites() {
    return courseRewrites();
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
    ];
  },
  turbopack: { root: hub },
};

export default nextConfig;
