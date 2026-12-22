import config from "@payload-config";
import { getPayload } from "payload";

import { redirectRulesToken } from "@/lib/redirects/endpoint";

/** Count a served redirect. Called by the proxy after it has responded. */
export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if ((await params).token !== redirectRulesToken()) return new Response(null, { status: 404 });

  const { id } = await request.json().catch(() => ({})) as { id?: string | number };
  if (typeof id !== "number" && typeof id !== "string") return new Response(null, { status: 400 });

  const payload = await getPayload({ config });
  // The proxy can serve a rule for a few seconds after it has been deleted.
  const rule = await payload.findByID({
    collection: "redirects", id, depth: 0, overrideAccess: true, disableErrors: true,
  });
  if (!rule) return new Response(null, { status: 204 });
  await payload.update({
    collection: "redirects",
    id,
    data: { hits: (rule.hits ?? 0) + 1, lastHitAt: new Date().toISOString() },
    overrideAccess: true,
    context: { skipRedirectCacheInvalidation: true },
  });
  return new Response(null, { status: 204 });
}
