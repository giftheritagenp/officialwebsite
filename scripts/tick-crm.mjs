#!/usr/bin/env node
/** Run once per minute from the storefront host's scheduler/cron. Do not use
 * Payload's CLI (tsx/Next loader conflict on this app); the server runs the
 * Payload Jobs scheduler and one queued `crm` task on this authenticated POST. */
const token = process.env.CRM_RUNNER_TOKEN;
const endpoint = process.env.CRM_RUNNER_URL ?? "http://127.0.0.1:3000/api/crm/worker";
if (!token || token.length < 32) throw new Error("Set a random 32+ character CRM_RUNNER_TOKEN.");
const url = new URL(endpoint);
if (url.pathname !== "/api/crm/worker" || url.search || url.hash
  || (url.protocol !== "https:" && !(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname)))) {
  throw new Error("CRM_RUNNER_URL must be an HTTPS endpoint or a local loopback HTTP endpoint at /api/crm/worker.");
}
const response = await fetch(url, {
  method: "POST", headers: { Authorization: `Bearer ${token}` },
  // A bounded batch can take several minutes if a provider times out. Use
  // flock in cron so ticks cannot stack up while a previous one is running.
  redirect: "error", cache: "no-store", signal: AbortSignal.timeout(650_000),
});
if (!response.ok) throw new Error(`CRM tick failed (HTTP ${response.status}).`);
console.log("CRM scheduled tick completed.");
