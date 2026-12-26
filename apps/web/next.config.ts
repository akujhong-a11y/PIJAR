import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  agentRules: false,
  devIndicators: false,
  logging: { incomingRequests: { ignore: [/^\/api\/auth\//] } },
  experimental: { agentUpgrade: false },
};

export default config;
