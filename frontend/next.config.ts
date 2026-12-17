import type { NextConfig } from "next";

const apiOrigin = process.env.SUNPHORA_API_ORIGIN ?? "http://127.0.0.1:4000";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination: `${apiOrigin}/api/v1/:path*`,
      },
      {
        source: "/api/docs",
        destination: `${apiOrigin}/api/docs`,
      },
      {
        source: "/api/docs/:path*",
        destination: `${apiOrigin}/api/docs/:path*`,
      },
      {
        source: "/api/docs.json",
        destination: `${apiOrigin}/api/docs.json`,
      },
      {
        source: "/socket.io/:path*",
        destination: `${apiOrigin}/socket.io/:path*`,
      },
    ];
  },
};

export default nextConfig;
