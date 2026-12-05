import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Force Webpack for production builds (disable Turbopack for Node 20 compatibility)
  experimental: {
    turbo: undefined,
  },
};

export default nextConfig;