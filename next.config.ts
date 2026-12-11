import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.TLU_LAB_DOCKER_BUILD === "1" ? "standalone" : undefined,
};

export default nextConfig;
