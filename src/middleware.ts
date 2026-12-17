import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { allProducts, articles, legalPages } from "@/data/site";

/**
 * The detail routes are partially prerendered, so an unknown slug streams the
 * not-found UI inside an already-sent 200 shell — a soft 404. The status cannot
 * be corrected from the page, but it can be labelled: unknown detail URLs get
 * `X-Robots-Tag: noindex` so search engines never keep them.
 */
const known = new Set<string>([
  ...allProducts.map((p) => `/shop/${p.slug}`),
  ...articles.map((a) => `/journal/${a.slug}`),
  ...Object.keys(legalPages).map((s) => `/legal/${s}`),
]);

export function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname.replace(/\/+$/, "") || "/";
  const isDetail = /^\/(shop|journal|legal)\/.+/.test(path);

  if (isDetail && !known.has(path)) {
    const response = NextResponse.next();
    response.headers.set("X-Robots-Tag", "noindex");
    return response;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/shop/:path+", "/journal/:path+", "/legal/:path+"],
};
