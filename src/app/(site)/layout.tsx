import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";

import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { HeadSnippet, RawSnippet } from "@/components/system/CodeSnippet";
import { getAnnouncements, getSnippets } from "@/lib/cms";

import "../globals.css";

const geistMono = GeistMono;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://giftheritagenepal.com";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Gift Heritage Nepal — Thoughtful gifts from Bhaktapur",
    template: "%s",
  },
  description:
    "Hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel. Gift-wrapped by hand.",
  applicationName: "Gift Heritage Nepal",
  keywords: [
    "gifts Nepal",
    "handmade candles Bhaktapur",
    "soap bars",
    "aesthetic bowls",
    "premium candle jars",
    "apparel",
    "Gift Heritage Nepal",
  ],
  openGraph: {
    type: "website",
    siteName: "Gift Heritage Nepal",
    url: SITE_URL,
    title: "Gift Heritage Nepal — Thoughtful gifts from Bhaktapur",
    description:
      "Hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel. Gift-wrapped in Bhaktapur.",
    locale: "en_GB",
  },
  twitter: {
    card: "summary_large_image",
    title: "Gift Heritage Nepal — Thoughtful gifts from Bhaktapur",
    description:
      "Hand-poured candles, aesthetic bowls, premium candle jars, cold-process soaps, warm lighting and heavyweight apparel. Gift-wrapped in Bhaktapur.",
  },
  robots: { index: true, follow: true },
};

/**
 * Root layout for every storefront route. The admin has its own root layout in
 * `(payload)/layout.tsx`, so this file is free to own <html> and inject the
 * admin-managed head/body/footer code snippets at their exact positions.
 */
export default async function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [snippets, announcements] = await Promise.all([getSnippets(), getAnnouncements()]);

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
        {/* admin → Code snippets → Head: emitted between <head> and </head> */}
        <HeadSnippet html={snippets.head} />
      </head>
      <body>
        {/* admin → Code snippets → Body: first thing inside <body> */}
        <RawSnippet html={snippets.body} id="cms-body" />
        <Header
          announcements={announcements.items}
          announcementEnabled={announcements.enabled}
          announcementBehaviour={announcements.behaviour}
          announcementSpeed={announcements.speed}
        />
        <main>{children}</main>
        <Footer snippet={snippets.footer} />
      </body>
    </html>
  );
}
