/**
 * One canonical origin for every absolute URL the site emits.
 *
 * The live storefront answers on the apex domain
 * (`https://giftheritagenepal.com`); `www.giftheritagenepal.com` is only an
 * alias that redirects to it (see `next.config.ts`). The configured origin is
 * therefore normalized here — a leading `www.`, a missing scheme or a
 * trailing slash are all removed — so canonical links, Open Graph URLs,
 * JSON-LD, sitemap.xml, robots.txt and llms.txt always name the same host for
 * existing pages and for pages added later.
 */

const FALLBACK_SITE_URL = "https://giftheritagenepal.com";

function canonicalSiteUrl(raw: string | undefined): string {
  try {
    const value = (raw ?? "").trim() || FALLBACK_SITE_URL;
    // Accept a bare host (`giftheritagenepal.com`) as well as a full origin.
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
    const url = new URL(withScheme);
    url.protocol = "https:";
    url.hostname = url.hostname.replace(/^www\./i, "");
    url.search = "";
    url.hash = "";
    return url.href.replace(/\/+$/, "");
  } catch {
    return FALLBACK_SITE_URL;
  }
}

/** Canonical public origin, always the `www`-free form. */
export const SITE_URL = canonicalSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

/** Hostname of `SITE_URL` (e.g. for the robots.txt `Host:` directive). */
export const SITE_HOST = new URL(SITE_URL).host;

/** The `www.` alias that must redirect to the canonical origin, if any. */
export const WWW_HOST = SITE_HOST.startsWith("www.") ? null : `www.${SITE_HOST}`;
