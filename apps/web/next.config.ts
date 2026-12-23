import { existsSync } from "node:fs";
import type { NextConfig } from "next";

// One .env at the top of the project serves both apps. Values already set win over it.
if (existsSync("../../.env")) process.loadEnvFile("../../.env");

const api = process.env.API_URL ?? "http://127.0.0.1:4000";

const config: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  devIndicators: false,
  transpilePackages: ["@stackwise/core"],
  // The browser only ever talks to this site, so sign-in cookies stay first-party.
  rewrites: async () => [{ source: "/api/:path*", destination: `${api}/api/:path*` }],
  headers: async () => [{ source: "/:path*", headers: [{ key: "X-Frame-Options", value: "DENY" }, { key: "X-Content-Type-Options", value: "nosniff" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] }],
};
export default config;
