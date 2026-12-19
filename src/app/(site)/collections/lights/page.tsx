import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon/ComingSoon";
import { brand } from "@/data/home";

export const metadata: Metadata = {
  title: `Lights — Coming Soon — ${brand.name}`,
  description: `The Lights collection is coming soon at ${brand.name}.`,
  alternates: { canonical: "/collections/lights" },
};

export default function LightsComingSoonPage() {
  return <ComingSoon category="Lights" />;
}
