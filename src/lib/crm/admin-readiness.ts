import { hasValidLoopsSigningSecret } from "./loops-webhook";

function isHttpsEndpoint(value: string | undefined): boolean {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && Boolean(url.hostname) && !url.username && !url.password;
  } catch { return false; }
}

/** Local-only preflight for the staff admin screen. Do not fetch remote
 * providers on page load or expose any URL, key, secret, contact or token. A
 * locally complete configuration is NOT proof of a live Twenty/Loops delivery. */
export function crmReadiness(env: NodeJS.ProcessEnv) {
  const fullCrm = env.CRM_ENABLED === "true";
  const orderEmails = fullCrm || env.ORDER_CONFIRMATION_EMAIL_ENABLED === "true";
  const cartRecovery = fullCrm && env.CRM_CART_RECOVERY_ENABLED === "true";
  const blockers: string[] = [];
  if (!fullCrm) blockers.push("Full CRM sync is off (CRM_ENABLED). Twenty segments will not update remotely.");
  if (!env.PAYLOAD_SECRET || env.PAYLOAD_SECRET.length < 32
    || env.PAYLOAD_SECRET === "change-me-to-a-long-random-string"
    || env.PAYLOAD_SECRET === "gift-heritage-dev-secret-change-me") {
    blockers.push("Set a unique random PAYLOAD_SECRET (32+ characters) to secure staff sessions.");
  }
  if (env.SEED_TOKEN) blockers.push("Unset the one-time SEED_TOKEN and restart before exposing the CMS publicly.");
  if (env.TWENTY_PROVISION_KEY) blockers.push("Revoke and remove the temporary Twenty Data model provisioning key.");
  if (!isHttpsEndpoint(env.TWENTY_URL) || !env.TWENTY_API_KEY) {
    blockers.push("Twenty HTTPS endpoint and Core API key are not both configured.");
  }
  if (!env.LOOPS_API_KEY || !hasValidLoopsSigningSecret(env.LOOPS_SIGNING_SECRET)) {
    blockers.push("Loops API key and valid opt-out webhook signing secret are not both configured.");
  }
  if (!env.CRM_HMAC_SECRET || env.CRM_HMAC_SECRET.length < 32) {
    blockers.push("A stable CRM_HMAC_SECRET of at least 32 characters is needed for erasure and saved bags.");
  }
  if (!env.CRM_RUNNER_TOKEN || env.CRM_RUNNER_TOKEN.length < 32) {
    blockers.push("Set a unique CRM_RUNNER_TOKEN (at least 32 characters) for the dedicated cron.");
  }
  if (env.CRM_WORKER_AUTORUN === "true") {
    blockers.push("Disable CRM_WORKER_AUTORUN when using the dedicated cron; never run two workers.");
  }
  if (env.CRM_ERASURE_WINDOW === "true") blockers.push("The privacy-erasure window is open; dispatch is paused.");
  if (!env.LOOPS_ORDER_RECEIPT_ID) blockers.push("The published transactional order-confirmation template ID is missing.");
  if (!env.LOOPS_ORDER_EVENT_NAME) blockers.push("The opted-in order marketing workflow name is missing.");
  if (cartRecovery && !env.LOOPS_CART_EVENT_NAME) blockers.push("Saved-bag recovery is on but its Loops workflow name is missing.");
  if (cartRecovery && !isHttpsEndpoint(env.NEXT_PUBLIC_SITE_URL)) {
    blockers.push("Saved-bag recovery requires the public HTTPS storefront origin.");
  }
  return {
    fullCrm, orderEmails, cartRecovery,
    runnerPaused: env.CRM_ERASURE_WINDOW === "true",
    configComplete: blockers.length === 0,
    blockers,
  };
}
