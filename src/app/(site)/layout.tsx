import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";

import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { HeadSnippet, RawSnippet } from "@/components/system/CodeSnippet";
import { getAnnouncements, getSnippets } from "@/lib/cms";
import { SITE_URL } from "@/lib/site-url";

import "../globals.css";

const geistMono = GeistMono;

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    // Every real page provides its own title. The layout only has a neutral
    // fallback so an unknown 404 does not inherit the homepage's headline.
    default: "Gift Heritage Nepal",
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
  // Do not set a homepage URL/title/description here: nested metadata does
  // not inherit field-by-field, and 404 responses must not share as the home.
  // pageMetadata supplies complete social tags and robots on every 200 route.
  openGraph: { type: "website", siteName: "Gift Heritage Nepal", locale: "en_GB" },
  twitter: { card: "summary_large_image" },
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
        {/* Load the display face with the stylesheet so large headings do not shift. */}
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
