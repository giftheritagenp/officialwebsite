/** Pure redirect-rule matching, shared by the proxy and the CMS side. Keep
 * this free of Payload imports: the proxy bundle is loaded before every page. */

export type StatusCode = "301" | "302" | "307" | "410" | "451";

export type RedirectRule = {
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
};

type RequestUrl = { pathname: string; search: string; searchParams: URLSearchParams; origin: string; href: string };

const INTERNAL_PREFIXES = ["/admin", "/api", "/_next", "/_vercel"];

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

export function ruleMatch(rule: RedirectRule, url: RequestUrl): RegExpExecArray | boolean {
  let candidate = rule.ignoreQueryParams === false ? `${url.pathname}${url.search}` : url.pathname;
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

export function buildDestination(rule: RedirectRule, url: RequestUrl, match: RegExpExecArray | boolean): URL | null {
  if (!rule.destination) return null;
  const captures = Array.isArray(match) ? match : [];
  const interpolated = rule.destination.replace(/\$(\d+)/g, (_, index: string) => captures[Number(index)] ?? `$${index}`);
  if (interpolated.startsWith("//")) return null;

  let target: URL;
  try {
    target = new URL(interpolated, url.origin);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(target.protocol)) return null;

  if (rule.preserveQuery !== false) {
    for (const [key, value] of url.searchParams) {
      if (!target.searchParams.has(key)) target.searchParams.append(key, value);
    }
  }
  return target;
}
