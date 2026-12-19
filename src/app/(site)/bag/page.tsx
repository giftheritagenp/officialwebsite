import type { Metadata } from "next";
import { BagView } from "./BagView";
import { brand } from "@/data/home";
import { pageMetadata } from "@/lib/seo-metadata";

// The bag is per-browser content: describe the page, not its private items.
export const metadata: Metadata = pageMetadata({
  seo: { noIndex: true }, path: "/bag", title: `Bag — ${brand.name}`,
  description: "The pieces in your bag. Free Kathmandu Valley delivery over Rs 5,000.",
});

export default function BagPage() {
  return <BagView />;
}
