import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@katan/engine", "@katan/bots", "@katan/avatars"],
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  async headers() {
    return [
      {
        // The 3D pieces and scenery (about 40 files): without this every visit revalidates each one before the board can draw.
        // An hour fresh, then served from cache while a new copy is fetched, so a rebuilt model still arrives on the next visit.
        source: "/models/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
