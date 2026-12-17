import type { Metadata } from "next";
import { BagView } from "./BagView";
import { brand } from "@/data/home";

export const metadata: Metadata = {
  title: `Bag — ${brand.name}`,
  description: "The pieces in your bag. Free Kathmandu Valley delivery over Rs 5,000.",
  robots: { index: false, follow: true },
};

export default function BagPage() {
  return <BagView />;
}
