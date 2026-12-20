import { getPayload } from "payload";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

type StatusCode = "301" | "302" | "307" | "410" | "451";
type RedirectRule = {
  id: string | number;
  source: string;
  destination?: string | null;
  statusCode: StatusCode;
  active: boolean;
  regex?: boolean | null;
  ignoreCase?: boolean | null;
  ignoreQueryParams?: boolean | null;
  ignoreTrailingSlash?: boolean | null;
  preserveQuery?: boolean | null;
  priority?: number | null;
  hits?: number | null;
};
type RedirectCache = { expiresAt: number; rules: RedirectRule[]; pending?: Promise<RedirectRule[]> };
type RedirectGlobal = typeof globalThis & { __giftHeritageRedirectCache?: RedirectCache };

const cacheRoot = globalThis as RedirectGlobal;
const CACHE_TTL_MS = 10_000;

// Resolve the Payload config lazily: Redirects hooks import this module while
// the config itself is still being evaluated. A top-level config import creates
// a cycle that breaks Payload CLI commands such as migrate:create.
async function getConfiguredPayload() {
  const { default: config } = await import("@payload-config");
  return getPayload({ config });
}
const INTERNAL_PREFIXES = ["/admin", "/api", "/_next", "/_vercel"];

export function clearRedirectRulesCache() {
  delete cacheRoot.__giftHeritageRedirectCache;
}

async function activeRules(): Promise<RedirectRule[]> {
  const existing = cacheRoot.__giftHeritageRedirectCache;
  if (existing && existing.expiresAt > Date.now()) {
    if (existing.pending) return existing.pending;
    return existing.rules;
  }

  const cache: RedirectCache = { expiresAt: Date.now() + CACHE_TTL_MS, rules: [] };
  cacheRoot.__giftHeritageRedirectCache = cache;
  cache.pending = (async () => {
    const payload = await getConfiguredPayload();
    const docs: RedirectRule[] = [];
    for (let page = 1; ; page += 1) {
      const result = await payload.find({
        collection: "redirects",
        depth: 0,
        limit: 1000,
        page,
        sort: "priority",
        where: { active: { equals: true } },
        overrideAccess: true,
      });
      docs.push(...result.docs as unknown as RedirectRule[]);
      if (!result.hasNextPage) break;
    }
    cache.rules = docs;
    cache.pending = undefined;
    cache.expiresAt = Date.now() + CACHE_TTL_MS;
    return cache.rules;
  })().catch((error: unknown) => {
    if (cacheRoot.__giftHeritageRedirectCache === cache) delete cacheRoot.__giftHeritageRedirectCache;
    throw error;
  });
  return cache.pending;
}

export function isInternalPath(pathname: string): boolean {
  return INTERNAL_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) ||
    ["/favicon.ico", "/robots.txt", "/sitemap.xml", "/llms.txt"].includes(pathname) ||
    /\.(?:css|js|mjs|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf|mp4|webm)$/i.test(pathname);
}

function trimTrailingSlash(value: string): string {
  const queryIndex = value.indexOf("?");
  const path = queryIndex < 0 ? value : value.slice(0, queryIndex);
  const query = queryIndex < 0 ? "" : value.slice(queryIndex);
  return (path.replace(/\/+$/, "") || "/") + query;
}

function ruleMatch(rule: RedirectRule, request: NextRequest): RegExpExecArray | boolean {
    let candidate = rule.ignoreQueryParams === false
    ? `${request.nextUrl.pathname}${request.nextUrl.search}`
    : request.nextUrl.pathname;
  let source = rule.source;
  if (rule.ignoreTrailingSlash !== false) {
    candidate = trimTrailingSlash(candidate);
    if (!rule.regex) source = trimTrailingSlash(source);
  }

  if (rule.regex) {
    try {
      return new RegExp(source, rule.ignoreCase ? "i" : "").exec(candidate) ?? false;
    } catch {
      return false;
    }
  }
  return rule.ignoreCase ? candidate.toLowerCase() === source.toLowerCase() : candidate === source;
}

function buildDestination(rule: RedirectRule, request: NextRequest, match: RegExpExecArray | boolean): URL | null {
  if (!rule.destination) return null;
  const captures = Array.isArray(match) ? match : [];
  const interpolated = rule.destination.replace(/\$(\d+)/g, (_, index: string) => captures[Number(index)] ?? `$${index}`);
  if (interpolated.startsWith("//")) return null;

  let target: URL;
  try {
    target = new URL(interpolated, request.nextUrl.origin);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(target.protocol)) return null;

  if (rule.preserveQuery !== false) {
    for (const [key, value] of request.nextUrl.searchParams) {
      if (!target.searchParams.has(key)) target.searchParams.append(key, value);
    }
  }
  return target;
}

async function incrementHit(rule: RedirectRule) {
  try {
    const payload = await getConfiguredPayload();
    rule.hits = (rule.hits ?? 0) + 1;
    await payload.update({
      collection: "redirects",
      id: rule.id,
      data: { hits: rule.hits, lastHitAt: new Date().toISOString() },
      overrideAccess: true,
      context: { skipRedirectCacheInvalidation: true },
    });
  } catch (error) {
    console.warn("[redirects] Could not record redirect hit:", (error as Error).message);
  }
}

/** Resolve one active rule. Database failures fail open to the normal route. */
export async function resolveRedirection(request: NextRequest): Promise<NextResponse | null> {
  const pathname = request.nextUrl.pathname;
  if (isInternalPath(pathname)) return null;

  let rules: RedirectRule[];
  try {
    rules = await activeRules();
  } catch (error) {
    console.warn("[redirects] Rule lookup unavailable:", (error as Error).message);
    return null;
  }

  for (const rule of rules) {
    if (!rule.active || !rule.source) continue;
    const match = ruleMatch(rule, request);
    if (!match) continue;

    if (rule.statusCode === "410" || rule.statusCode === "451") {
      await incrementHit(rule);
      const message = rule.statusCode === "410" ? "This content has been removed." : "This content is unavailable for legal reasons.";
      return new NextResponse(
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>${rule.statusCode}</title><body><main><h1>${rule.statusCode}</h1><p>${message}</p></main></body></html>`,
        { status: Number(rule.statusCode), headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, nofollow" } },
      );
    }

    const target = buildDestination(rule, request, match);
    if (!target || target.href === request.nextUrl.href) continue;
    await incrementHit(rule);
    return NextResponse.redirect(target, Number(rule.statusCode) as 301 | 302 | 307);
  }

  return null;
}
