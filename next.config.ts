import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        pathname: "/**",
      },
      {
        // Cloudflare R2 public bucket URLs  (*.r2.dev)
        protocol: "https",
        hostname: "**.r2.dev",
        pathname: "/**",
      },
      {
        // Production API / media domain
        protocol: "https",
        hostname: "api.probae.in",
        pathname: "/**",
      },
    ],
  },
  async rewrites() {
    const targetOrigin = process.env.INTERNAL_API_ORIGIN || "http://127.0.0.1:8000";
    return [
      {
        source: "/api/v1/:path*",
        destination: `${targetOrigin}/api/v1/:path*`,
      },
    ];
  },
};

export default nextConfig;
