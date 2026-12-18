import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import { brand } from "@/data/home";
import styles from "./layout.module.css";
import "../globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://giftheritagenepal.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${brand.name} — Coming Soon`,
  description: `A new collection is coming soon at ${brand.name}.`,
  openGraph: {
    type: "website",
    siteName: brand.name,
    images: [{ url: "/images/coming-soon/look-01.jpg", width: 280, height: 363, alt: brand.name }],
  },
  robots: { index: true, follow: true },
};

/** Standalone, chrome-free layout so the two category teasers match the image
 * reference without changing the regular storefront header and footer. */
export default function ComingSoonLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={GeistMono.variable}>
      <head>
        <link
          rel="preload"
          href="/fonts/MonaSans-wdth75.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body className={styles.body}>
        <main className={styles.main}>{children}</main>
      </body>
    </html>
  );
}
