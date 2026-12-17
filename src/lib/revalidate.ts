import { revalidatePath } from "next/cache";

/**
 * Storefront pages are static; edits in the admin should show up immediately
 * rather than waiting for a timer. Collections and globals call this from
 * their afterChange/afterDelete hooks.
 */
export function revalidateStorefront() {
  try {
    revalidatePath("/", "layout");
  } catch {
    // called outside a request (seed script, build) — nothing to revalidate
  }
}
