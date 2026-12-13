import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  agentRules: false,
  experimental: {
    agentUpgrade: false
  },
  transpilePackages: ["@marketplace/shared"]
};

export default nextConfig;
