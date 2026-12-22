import { revalidatePath, revalidateTag } from "next/cache";

import { STOREFRONT_TAG } from "./storefront-cache";

/**
 * Storefront pages and CMS reads are cached; edits in the admin should show up
 * immediately rather than waiting for a timer. Collections and globals call
 * this from their afterChange/afterDelete hooks.
 */
export function revalidateStorefront() {
  try {
    revalidateTag(STOREFRONT_TAG, { expire: 0 });
    // Layout lives in a route group; Next requires that group for typed paths.
    revalidatePath("/(site)", "layout");
    revalidatePath("/sitemap.xml");
  } catch {
    // called outside a request (seed script, build) — nothing to revalidate
  }
}
