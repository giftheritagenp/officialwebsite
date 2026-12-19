import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon/ComingSoon";
import { brand } from "@/data/home";
import { pageMetadata } from "@/lib/seo-metadata";
import { JsonLd, pageGraph } from "@/lib/structured-data";

const description = `The Lights collection is coming soon at ${brand.name}.`;
export const metadata: Metadata = pageMetadata({
  path: "/collections/lights", title: `Lights — Coming Soon — ${brand.name}`, description,
});

export default function LightsComingSoonPage() {
  return (
    <>
      <JsonLd graph={pageGraph({
        path: "/collections/lights", name: "Coming Soon",
        parents: [{ name: "Collection", path: "/collection" }],
      })} />
      <ComingSoon category="Lights" />
    </>
  );
}
