import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain files in out/: any static host can serve them. There is no server part.
  output: "export",
  devIndicators: false,
  turbopack: { root: import.meta.dirname, rules: { "*.css": { loaders: ["@tailwindcss/turbopack"] } } },
};

export default nextConfig;
