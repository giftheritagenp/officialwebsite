"use client";

import type { CartLine } from "@/lib/cart";

const KEY = "batch.recovery.v1";
const WITHDRAW_KEY = "batch.recovery.withdraw.v1";

export function recoveryToken(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

/** When a reminder link is opened on another device, remember its capability
 * so a subsequent checkout can complete/revoke the snapshot immediately.
 * Revoke a different saved bag first rather than orphaning its reminder. */
export async function adoptRecoveryToken(token: string): Promise<boolean> {
  const old = recoveryToken();
  if (old === token) return true;
  if (old && !(await revokeRecoveryBag(false))) return false;
  try { localStorage.setItem(KEY, token); return true; }
  catch { return false; }
}

/** Explicit opt-in from checkout, not an anonymous cart tracker. */
export async function saveRecoveryBag(email: string, lines: CartLine[]): Promise<boolean> {
  const res = await fetch("/api/crm/cart", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "save", email, consent: true, items: lines.map(({ slug, size, qty }) => ({ slug, size, qty })) }),
  });
  const data: unknown = await res.json();
  if (!res.ok || !data || typeof data !== "object" || !("token" in data) || typeof data.token !== "string") return false;
  try { localStorage.setItem(KEY, data.token); }
  catch {
    // Without a browser-held capability the buyer cannot withdraw the saved
    // bag here. Revoke the server snapshot instead of silently enrolling them.
    await fetch("/api/crm/cart", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: data.token, withdraw: true }),
    }).catch(() => {});
    return false;
  }
  return true;
}

/** Do not clear the capability locally until the server has acknowledged its
 * revocation; an offline opt-out otherwise leaves a reminder scheduled. */
export async function revokeRecoveryBag(withdraw: boolean): Promise<boolean> {
  const token = recoveryToken();
  if (!token) return true;
  try {
    if (withdraw) localStorage.setItem(WITHDRAW_KEY, "true");
    const shouldWithdraw = withdraw || localStorage.getItem(WITHDRAW_KEY) === "true";
    const res = await fetch("/api/crm/cart", {
      method: "DELETE", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, withdraw: shouldWithdraw }),
    });
    if (!res.ok) return false;
    localStorage.removeItem(KEY);
    localStorage.removeItem(WITHDRAW_KEY);
    return true;
  } catch { return false; }
}

/** Once a buyer has saved a bag, keep the server copy in sync as they browse.
 * Never sends email for a fresh, unconsented/anonymous browser cart. */
export function syncRecoveryBag(lines: CartLine[]): void {
  const token = recoveryToken();
  if (!token) return;
  if (localStorage.getItem(WITHDRAW_KEY) === "true") {
    void revokeRecoveryBag(true);
    return;
  }
  if (!lines.length) {
    void revokeRecoveryBag(false);
    return;
  }
  void fetch("/api/crm/cart", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "save", token, consent: true, items: lines.map(({ slug, size, qty }) => ({ slug, size, qty })) }),
  }).catch(() => { /* best-effort; the previous snapshot remains recoverable */ });
}
