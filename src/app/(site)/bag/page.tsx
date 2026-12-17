import type { Metadata } from "next";
import { BagView } from "./BagView";

export const metadata: Metadata = {
  title: "Bag — BATCH®",
  description: "The pieces in your bag. Free UK shipping over £150.",
  robots: { index: false, follow: true },
};

export default function BagPage() {
  return <BagView />;
}
