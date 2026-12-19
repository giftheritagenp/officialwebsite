import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";

import { SITE_URL } from "@/lib/site-url";

import "../globals.css";

export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };

/** A separate root layout keeps the public tour independent of storefront
 * navigation, CMS snippets, database reads and the authenticated admin. */
export default function PreviewLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={GeistMono.variable}>
      <body><main style={{ paddingTop: 0 }}>{children}</main></body>
    </html>
  );
}
