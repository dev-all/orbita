import type { NextConfig } from "next";

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  experimental: {
    // A stale persisted development graph caused continuous HMR restarts.
    // Keep production build caching; rebuild the development graph on startup.
    turbopackFileSystemCacheForDev: false,
  },
  images: {
    remotePatterns: process.env.CLOUDINARY_CLOUD_NAME ? [{
      protocol: "https",
      hostname: "res.cloudinary.com",
      pathname: `/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/**`,
      search: "",
    }] : [],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
    ];
  },
};
export default config;
