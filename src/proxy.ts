import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { isInternalPath, resolveRedirection } from "@/lib/redirects/runtime";

/** The old editorial collection landings were replaced by the live
 * Collection directory; keep their links and search results working. */
const LEGACY_COLLECTION_ROUTES: Record<string, string> = {
  "/collections/candles": "/collection?category=candles",
  "/collections/soaps": "/collection?category=soaps",
  "/collections/bowls-jars": "/collection?category=tableware",
  "/collections/lights": "/collection?category=lighting",
  "/collections/apparel": "/collection?category=apparel",
};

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
  const legacyTarget = LEGACY_COLLECTION_ROUTES[normalizedPath];
  if (legacyTarget) {
    return NextResponse.redirect(new URL(legacyTarget, request.url), 308);
  }

  return NextResponse.next();
}

export const config = {
  // Redirect rules can match any public path. Runtime code skips admin, APIs,
  // Next assets and static files before touching the Payload database.
  matcher: ["/:path*"],
};
