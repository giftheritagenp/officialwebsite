import type { Metadata } from "next";
import { ComingSoon } from "@/components/coming-soon/ComingSoon";
import { brand } from "@/data/home";
import { pageMetadata } from "@/lib/seo-metadata";
import { JsonLd, pageGraph } from "@/lib/structured-data";

const description = `The Apparel collection is coming soon at ${brand.name}.`;
export const metadata: Metadata = pageMetadata({
  path: "/collections/apparel", title: `Apparel — Coming Soon — ${brand.name}`, description,
});

export default function ApparelComingSoonPage() {
  return (
    <>
      <JsonLd graph={pageGraph({
        path: "/collections/apparel", name: "Coming Soon",
        parents: [{ name: "Collection", path: "/collection" }],
      })} />
      <ComingSoon category="Apparel" />
    </>
  );
}
