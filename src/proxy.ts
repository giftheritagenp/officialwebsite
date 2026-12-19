import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { allProducts, articles, legalPages } from "@/data/site";
import { isInternalPath, resolveRedirection } from "@/lib/redirects/runtime";

/**
 * The detail routes are partially prerendered, so an unknown slug streams the
 * not-found UI inside an already-sent 200 shell — a soft 404. The status cannot
 * be corrected from the page, but unknown detail URLs are marked noindex.
 */
const known = new Set<string>([
  ...allProducts.map((p) => `/shop/${p.slug}`),
  ...articles.map((a) => `/journal/${a.slug}`),
  ...Object.keys(legalPages).map((s) => `/legal/${s}`),
]);

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (isInternalPath(path)) return NextResponse.next();

  const redirect = await resolveRedirection(request);
  if (redirect) return redirect;

  // Reproduce Next's default trailing-slash canonicalization for requests not
  // handled by an explicit CMS rule (normalization is disabled in next.config).
  if (path !== "/" && path.endsWith("/")) {
    const canonicalUrl = new URL(request.url);
    canonicalUrl.pathname = path.replace(/\/+$/, "") || "/";
    return NextResponse.redirect(canonicalUrl, 308);
  }

  const normalizedPath = path.replace(/\/+$/, "") || "/";
  const isDetail = /^\/(shop|journal|legal)\/.+/.test(normalizedPath);

  if (isDetail && !known.has(normalizedPath)) {
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  // Redirect rules can match any public path. Runtime code skips admin, APIs,
  // Next assets and static files before touching the Payload database.
  matcher: ["/:path*"],
};
