import type { GlobalConfig } from "payload";

import { seoFields } from "@/fields/seo";
import { revalidateStorefront } from "@/lib/revalidate";

/** These are the parent /collection and /occasions *pages*, not the records
 * that define the category sections inside those pages. */
function directoryPage(slug: string, label: string, route: string): GlobalConfig {
  return {
    slug,
    label,
    admin: {
      group: "Storefront",
      description: `Search and social settings for ${route} only. Edit its individual sections under Catalogue instead.`,
    },
    access: { read: () => true },
    fields: [
      { name: "meta", type: "group", label: "On-page SEO", fields: seoFields("Visible introduction above the sections; used as the meta-description fallback.") },
    ],
    hooks: { afterChange: [() => revalidateStorefront()] },
  };
}

export const CollectionPage = directoryPage("collection-page", "Collection page", "/collection");
export const OccasionsPage = directoryPage("occasions-page", "Occasions page", "/occasions");
