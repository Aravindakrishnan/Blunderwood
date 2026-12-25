import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain files in out/: any static host can serve them. There is no server part.
  output: "export",
  devIndicators: false,
  // The same computer by its other name: without this, `pnpm dev` leaves the page half dead at 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: { root: import.meta.dirname, rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } } },
};

export default nextConfig;
