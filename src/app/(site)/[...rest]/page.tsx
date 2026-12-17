import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { brand } from "@/data/home";

export const metadata: Metadata = {
  title: `Page not found — ${brand.name}`,
  robots: { index: false, follow: true },
};

/**
 * Every unmatched URL lands here and renders (site)/not-found.tsx with the
 * header and footer around it. Without this, unknown paths fall back to Next's
 * default 404, which has no chrome and no brand.
 */
export default function CatchAll() {
  notFound();
}
