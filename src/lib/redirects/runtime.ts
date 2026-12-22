import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

import { redirectRulesPath } from "./endpoint";
import { buildDestination, isInternalPath, ruleMatch, type RedirectRule } from "./match";

/*
 * Redirect lookups for the proxy, which runs before every page — including
 * pages served straight from the CDN — so it must never wait on the database.
 * Rules come from the cached /api/redirect-rules endpoint and are kept in
 * memory. Once loaded, a request never waits: stale rules are used while a
 * refresh happens in the background.
 */
const FRESH_MS = 10_000;
const MAX_STALE_MS = 5 * 60_000;
// Generous: only a cold or long-idle instance waits, and missing a rule is worse.
const FETCH_TIMEOUT_MS = 8_000;

let snapshot: { rules: RedirectRule[]; fetchedAt: number } | null = null;
let pending: Promise<RedirectRule[]> | null = null;

/* `next start` and `next dev` set the variable to their own plain HTTP address.
 * Behind a TLS proxy the request origin reads `https://localhost:3000`, which
 * nothing answers. It is unset on Vercel, where the request origin is right.
 * Next picks the address for its own server-action requests the same way. */
function selfUrl(request: NextRequest, path: string): URL {
  return new URL(path, process.env.__NEXT_PRIVATE_ORIGIN || request.nextUrl.origin);
}

/** Self-requests carry the visitor's cookies so protected preview
 * deployments let them through. */
function selfHeaders(request: NextRequest): Record<string, string> {
  const cookie = request.headers.get("cookie");
  return cookie ? { cookie } : {};
}

function refreshRules(request: NextRequest): Promise<RedirectRule[]> {
  pending ??= fetch(selfUrl(request, redirectRulesPath()), {
    headers: selfHeaders(request),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
    .then(async (response) => {
      if (!response.ok) throw new Error(`rules endpoint returned ${response.status}`);
      const { rules } = await response.json() as { rules: RedirectRule[] };
      snapshot = { rules, fetchedAt: Date.now() };
      return rules;
    })
    .catch((error: unknown) => {
      // Fail open to the normal route, keeping any rules already known. With
      // none known, the first request after FRESH_MS waits for a new lookup.
      console.warn("[redirects] Rule lookup unavailable:", (error as Error).message);
      snapshot = snapshot?.rules.length
        ? { rules: snapshot.rules, fetchedAt: Date.now() }
        : { rules: [], fetchedAt: Date.now() - MAX_STALE_MS + FRESH_MS };
      return snapshot.rules;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

function activeRules(request: NextRequest, event: NextFetchEvent): Promise<RedirectRule[]> | RedirectRule[] {
  const age = snapshot ? Date.now() - snapshot.fetchedAt : Infinity;
  if (!snapshot || age > MAX_STALE_MS) return refreshRules(request);
  if (age > FRESH_MS) event.waitUntil(refreshRules(request));
  return snapshot.rules;
}

function recordHit(rule: RedirectRule, request: NextRequest, event: NextFetchEvent) {
  event.waitUntil(
    fetch(selfUrl(request, `${redirectRulesPath()}/hit`), {
      method: "POST",
      headers: { ...selfHeaders(request), "content-type": "application/json" },
      body: JSON.stringify({ id: rule.id }),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
      .then((response) => {
        if (!response.ok) throw new Error(`hit endpoint returned ${response.status}`);
      })
      .catch((error: unknown) => {
        console.warn("[redirects] Could not record redirect hit:", (error as Error).message);
      }),
  );
}

/** Resolve one active rule. Lookup failures fail open to the normal route. */
export async function resolveRedirection(request: NextRequest, event: NextFetchEvent): Promise<NextResponse | null> {
  if (isInternalPath(request.nextUrl.pathname)) return null;

  for (const rule of await activeRules(request, event)) {
    if (!rule.active || !rule.source) continue;
    const match = ruleMatch(rule, request.nextUrl);
    if (!match) continue;

    if (rule.statusCode === "410" || rule.statusCode === "451") {
      recordHit(rule, request, event);
      const message = rule.statusCode === "410" ? "This content has been removed." : "This content is unavailable for legal reasons.";
      return new NextResponse(
        `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>${rule.statusCode}</title><body><main><h1>${rule.statusCode}</h1><p>${message}</p></main></body></html>`,
        { status: Number(rule.statusCode), headers: { "content-type": "text/html; charset=utf-8", "x-robots-tag": "noindex, nofollow" } },
      );
    }

    const target = buildDestination(rule, request.nextUrl, match);
    if (!target || target.href === request.nextUrl.href) continue;
    recordHit(rule, request, event);
    return NextResponse.redirect(target, Number(rule.statusCode) as 301 | 302 | 307);
  }

  return null;
}
