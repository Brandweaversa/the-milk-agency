import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // This app is fully dynamic (auth + live DB reads on every page),
  // so the new partial caching model is disabled on purpose.
  cacheComponents: false,
  // Preview gateway forwards requests with a different Host header.
  allowedDevOrigins: ["*.space-z.ai", "127.0.0.1", "localhost"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  serverExternalPackages: ["@prisma/client"],
};

export default nextConfig;
