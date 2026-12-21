import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Arena serves the live preview from a per-sandbox e2b.app hostname. Allow
  // the browser's cross-origin development assets and HMR from that preview.
  allowedDevOrigins: ["*.e2b.app"],
  // Leave path normalization to proxy so CMS redirects can honor trailing-slash rules.
  skipTrailingSlashRedirect: true,
  /**
   * Every image — product photos above all — is served byte-for-byte exactly
   * as it is stored: no width renditions, no AVIF/WebP re-encode, no quality
   * reduction. `unoptimized` makes `<Image>` point straight at the original
   * file (public/ or the Vercel Blob upload), so what the editor uploaded is
   * what the browser renders, at full resolution on every device.
   */
  images: {
    unoptimized: true,
    // CMS uploads on Vercel are absolute Blob URLs; allow those origins only.
    remotePatterns: [
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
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
