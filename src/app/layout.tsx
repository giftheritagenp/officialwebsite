import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const geistMono = GeistMono;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://batch.example";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "BATCH® — Garment-dyed streetwear",
    template: "%s",
  },
  description:
    "Heavyweight tees and longsleeves, garment-dyed in small batches. Built to wear.",
  applicationName: "BATCH®",
  keywords: ["streetwear", "heavyweight tee", "garment-dyed", "London", "BATCH"],
  openGraph: {
    type: "website",
    siteName: "BATCH®",
    url: SITE_URL,
    title: "BATCH® — Garment-dyed streetwear",
    description:
      "Heavyweight tees and longsleeves, garment-dyed in small batches. Built to wear.",
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: "BATCH® — Garment-dyed streetwear",
    description:
      "Heavyweight tees and longsleeves, garment-dyed in small batches. Built to wear.",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${geistMono.variable} antialiased`}>
      <head>
        {/* the display face is the largest paint on every route: fetch it in
            parallel with the CSS instead of after it */}
        <link
          rel="preload"
          href="/fonts/MonaSans-wdth75.woff2"
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
