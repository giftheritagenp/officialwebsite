import { withPayload } from "@payloadcms/next/withPayload";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Arena serves the live preview from a per-sandbox e2b.app hostname. Allow
  // the browser's cross-origin development assets and HMR from that preview.
  allowedDevOrigins: ["*.e2b.app"],
  // Leave path normalization to proxy so CMS redirects can honor trailing-slash rules.
  skipTrailingSlashRedirect: true,
  /**
   * Display renditions, not re-uploads. Originals in Media / Vercel Blob stay
   * byte-for-byte untouched (see `src/collections/Media.ts`), but the browser
   * must never be handed a 12-megapixel upload for a 280px card: iPhones
   * decode far less image memory than desktops and Safari starts dropping
   * frames (or images) long before a Mac would.
   *
   * The optimizer serves phone-sized, modern-format variants from a cached
   * rendition per width. `sizes` on every <Image> is what selects the width,
   * so the phone downloads ~20–60 KB instead of the 0.9 MB original.
   */
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [360, 390, 430, 640, 750, 828, 1080, 1200, 1440, 1600, 1920, 2560],
    // Kept below the smallest device size so the generated srcset has no
    // duplicate width descriptors.
    imageSizes: [64, 96, 128, 160, 192, 225, 256, 320],
    // Renditions for a given source + width never change, so cache them for a
    // week instead of re-encoding on every visit. (Short enough that replacing
    // a same-named upload cannot stay stale for long.)
    minimumCacheTTL: 604800,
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
