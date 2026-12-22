import { unstable_cache } from "next/cache";

/** Tag shared by every cached CMS read; admin saves expire it (revalidate.ts). */
export const STOREFRONT_TAG = "storefront";

/**
 * Keep a CMS read in Next's data cache so pages don't query the database on
 * every request. Entries last until something is saved in the admin (or until
 * the next deployment). `read` must throw when the CMS can't be read, so that
 * a failure is never cached as empty or missing content.
 */
export function cachedRead<Args extends unknown[], Result>(
  name: string,
  read: (...args: Args) => Promise<Result>,
) {
  return unstable_cache(read, [name, process.env.VERCEL_DEPLOYMENT_ID ?? "local"], {
    tags: [STOREFRONT_TAG],
    revalidate: false,
  });
}
