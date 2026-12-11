import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  basePath: "/next",
  allowedDevOrigins: ["aban.zarfolio.ir", "127.0.0.1", "localhost"],
  async rewrites() {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";
    return [
      {
        source: "/api/:path*",
        destination: `${apiBase}/api/:path*`,
        basePath: false,
      },
    ];
  },
};

export default nextConfig;
