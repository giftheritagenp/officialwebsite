import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Arena serves the live preview from a per-sandbox e2b.app hostname. Allow
  // the browser's cross-origin development assets and HMR from that preview.
  allowedDevOrigins: ["*.e2b.app"],
  // Leave path normalization to proxy so CMS redirects can honor trailing-slash rules.
  skipTrailingSlashRedirect: true,
  // Keep the source bytes for CMS uploads and checked-in imagery. next/image
  // still supplies layout/lazy loading, but must not resize/re-encode files.
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withPayload(nextConfig);
