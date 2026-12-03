import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Turbopack is used for dev; production builds use Webpack by default
  // No experimental config needed for Node 20 compatibility
};

export default nextConfig;