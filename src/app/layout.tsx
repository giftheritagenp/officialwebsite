import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const geistMono = GeistMono;

export const metadata: Metadata = {
  title: "BATCH® — Garment-dyed streetwear",
  description:
    "Heavyweight tees and longsleeves, garment-dyed in small batches. Built to wear.",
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
