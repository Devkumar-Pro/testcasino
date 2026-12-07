import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Dev only: Next blocks its dev assets/HMR for hosts other than localhost, so a page
 * opened via this machine's LAN IP (e.g. from a phone) never hydrates. Allow this
 * machine's own IPv4 addresses, nothing else. Ignored by `next build`/`next start`.
 */
const ownLanAddresses = () =>
  Object.values(networkInterfaces())
    .flat()
    .flatMap((info) => (info && info.family === "IPv4" && !info.internal ? [info.address] : []));

// CSP is set per request in proxy.ts (nonce-based), not here.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(isProd
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

const nextConfig: NextConfig = {
  allowedDevOrigins: isProd ? [] : ownLanAddresses(),
  serverExternalPackages: ["redis"],
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // JSON only: nothing in an API response should ever execute or be framed.
      {
        source: "/api/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" },
        ],
      },
    ];
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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
