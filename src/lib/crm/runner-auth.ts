import { timingSafeEqual } from "node:crypto";

/** The cron endpoint accepts only a server-held 32+ character bearer secret.
 * Never send this token in a query string, browser bundle or access log. */
export function validRunnerToken(header: string | null, token: string | undefined): boolean {
  if (!token || token.length < 32 || !header?.startsWith("Bearer ")) return false;
  const supplied = header.slice(7);
  if (supplied.length !== token.length || supplied.length > 512) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(token));
}
