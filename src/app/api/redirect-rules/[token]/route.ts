import config from "@payload-config";
import { getPayload } from "payload";

import { redirectRulesToken } from "@/lib/redirects/endpoint";
import type { RedirectRule } from "@/lib/redirects/match";

/* The proxy's copy of the redirect rules. Cached, and rebuilt when a rule is
 * saved in the admin (see Redirects hooks), so lookups don't touch the DB. */
export const dynamic = "force-static";
export const dynamicParams = false;
export const revalidate = 300;

export function generateStaticParams() {
  return [{ token: redirectRulesToken() }];
}

async function loadRules(): Promise<RedirectRule[]> {
  const payload = await getPayload({ config });
  const result = await payload.find({
    collection: "redirects",
    depth: 0,
    limit: 0,
    sort: "priority",
    where: { active: { equals: true } },
    overrideAccess: true,
  });
  // Only what matching needs; editorial notes and hit counts stay private.
  return result.docs.map((doc) => ({
    id: doc.id,
    source: doc.source,
    destination: doc.destination,
    statusCode: doc.statusCode,
    active: doc.active ?? false,
    regex: doc.regex,
    ignoreCase: doc.ignoreCase,
    ignoreQueryParams: doc.ignoreQueryParams,
    ignoreTrailingSlash: doc.ignoreTrailingSlash,
    preserveQuery: doc.preserveQuery,
  }));
}

export async function GET() {
  try {
    return Response.json({ rules: await loadRules() });
  } catch (error) {
    // At runtime, throwing keeps the last good list cached.
    if (process.env.NEXT_PHASE !== "phase-production-build") throw error;
    console.warn("[redirects] Rules not loaded during build:", (error as Error).message);
    return Response.json({ rules: [] });
  }
}
