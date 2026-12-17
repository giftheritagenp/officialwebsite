import type { Metadata } from "next";
import { GeistMono } from "geist/font/mono";
import "./globals.css";
import Providers from "./providers";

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
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
