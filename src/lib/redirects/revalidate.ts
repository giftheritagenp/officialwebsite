import { revalidatePath } from "next/cache";

import { redirectRulesPath } from "./endpoint";

/** Publish redirect edits: the cached rule list is rebuilt on its next read. */
export function revalidateRedirectRules() {
  try {
    revalidatePath(redirectRulesPath());
  } catch {
    // called outside a request (seed script, CLI) — nothing to revalidate
  }
}
