import { timingSafeEqual } from "node:crypto";

/** Seeding and the snippets verification writer are server-only maintenance
 * operations. An unset token must never activate a public default credential,
 * including on a newly deployed production database. */
export function validSeedToken(presented: string | null, configured: string | undefined): boolean {
  if (!configured || configured.length < 32 || !presented) return false;
  const a = Buffer.from(presented);
  const b = Buffer.from(configured);
  return a.length === b.length && timingSafeEqual(a, b);
}
