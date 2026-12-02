import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["172.20.10.11", "http://172.20.10.11:3000"],
  compiler: {
    styledComponents: true,
  },
};

export default nextConfig;

