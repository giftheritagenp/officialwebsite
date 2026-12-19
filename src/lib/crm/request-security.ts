/** Next.js may construct Request.url with the listen interface (0.0.0.0)
 * instead of the browser-facing Host in a reverse-proxied preview/deployment.
 * Compare Origin to the actual inbound host, not request.url's bind address. */
export function matchesOrigin(request: Request, required = true): boolean {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;
  // Chromium may omit Origin for a same-origin fetch. Unlike Origin, browsers
  // cannot set Sec-Fetch-Site themselves; a cross-site form has a different
  // value and cannot send our application/json body or custom admin header.
  if (!origin) return !required || fetchSite === "same-origin";
  try {
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? new URL(request.url).host;
    const from = new URL(origin);
    return from.host === host && (from.protocol === "https:" || from.protocol === "http:");
  } catch { return false; }
}
