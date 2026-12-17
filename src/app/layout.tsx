import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const geistMono = GeistMono;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://giftheritagenepal.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Gift Heritage Nepal — Handmade gifts from Kathmandu",
    template: "%s",
  },
  description:
    "Hand-poured candles, hand-thrown tableware, cold-process soaps, warm lighting and heavyweight apparel. Made in Kathmandu, gift-wrapped by hand.",
  applicationName: "Gift Heritage Nepal",
  keywords: [
    "gifts Nepal",
    "handmade candles Kathmandu",
    "soap bars",
    "tableware",
    "apparel",
    "Gift Heritage Nepal",
  ],
  openGraph: {
    type: "website",
    siteName: "Gift Heritage Nepal",
    url: SITE_URL,
    title: "Gift Heritage Nepal — Handmade gifts from Kathmandu",
    description:
      "Hand-poured candles, hand-thrown tableware, cold-process soaps, warm lighting and heavyweight apparel. Made in Kathmandu.",
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: "Gift Heritage Nepal — Handmade gifts from Kathmandu",
    description:
      "Hand-poured candles, hand-thrown tableware, cold-process soaps, warm lighting and heavyweight apparel. Made in Kathmandu.",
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
