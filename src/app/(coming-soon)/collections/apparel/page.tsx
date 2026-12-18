import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon/ComingSoon";
import { brand } from "@/data/home";

export const metadata: Metadata = {
  title: `Apparel — Coming Soon — ${brand.name}`,
  description: `The Apparel collection is coming soon at ${brand.name}.`,
  alternates: { canonical: "/collections/apparel" },
};

export default function ApparelComingSoonPage() {
  return <ComingSoon category="Apparel" />;
}
