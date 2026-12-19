import type { BasePayload } from "payload";

import { clearRedirectRulesCache } from "./runtime";

type SlugRedirectInput = {
  payload: BasePayload;
  previousSlug?: string | null;
  nextSlug?: string | null;
  prefix: "/shop" | "/journal";
  category: "product" | "journal";
};

/** Keep old product and journal URLs alive when their CMS slug changes. */
export async function createSlugChangeRedirect({ payload, previousSlug, nextSlug, prefix, category }: SlugRedirectInput) {
  const before = previousSlug?.trim();
  const after = nextSlug?.trim();
  if (!before || !after || before === after || before.includes("/") || after.includes("/")) return;

  const source = `${prefix}/${before}`;
  const destination = `${prefix}/${after}`;
  try {
    const existing = await payload.find({
      collection: "redirects",
      where: { source: { equals: source } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    });
    if (existing.docs.length) return;

    await payload.create({
      collection: "redirects",
      overrideAccess: true,
      data: {
        source,
        destination,
        statusCode: "301",
        active: true,
        regex: false,
        ignoreCase: false,
        ignoreQueryParams: true,
        ignoreTrailingSlash: true,
        preserveQuery: true,
        category,
        priority: 10,
        hits: 0,
        autoCreated: true,
        notes: "Automatically created because this CMS slug changed.",
      },
    });
    clearRedirectRulesCache();
  } catch (error) {
    console.warn("[redirects] Could not create automatic slug redirect:", (error as Error).message);
  }
}
