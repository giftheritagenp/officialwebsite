import config from "@payload-config";
import { getPayload } from "payload";

import { validRunnerToken } from "@/lib/crm/runner-auth";
import { orderConfirmationEnabled } from "@/lib/crm/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** A deployment cron calls this once per minute with a server-only bearer.
 * Using the already-running Next process avoids the Payload CLI/tsx loader
 * incompatibility while still executing the configured Payload Jobs task. */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  if (!validRunnerToken(request.headers.get("authorization"), process.env.CRM_RUNNER_TOKEN)) {
    return Response.json({ ok: false }, { status: 403, headers });
  }
  if (process.env.CRM_ERASURE_WINDOW === "true" || process.env.CRM_WORKER_AUTORUN === "true") {
    return Response.json({ ok: false, message: "CRM runner paused or already automatic." }, { status: 409, headers });
  }
  if (!orderConfirmationEnabled()) {
    return Response.json({ ok: false, disabled: true }, { status: 409, headers });
  }
  try {
    const payload = await getPayload({ config });
    // A schedule is not an executor; both calls are required. The scheduler
    // de-duplicates ticks and the outbox atomically claims each due event.
    const scheduled = await payload.jobs.handleSchedules({ queue: "crm" });
    if (scheduled.errored.length) throw new Error("CRM schedule could not be queued.");
    const result = await payload.jobs.run({ queue: "crm", limit: 1, sequential: true });
    // Payload records task exceptions as a job status instead of throwing;
    // propagate them as a non-2xx so cron monitoring notices a broken runner.
    if (result.jobStatus && Object.values(result.jobStatus).some((job) => job.status !== "success")) {
      throw new Error("CRM job failed.");
    }
    return Response.json({ ok: true, ran: result.jobStatus ? Object.keys(result.jobStatus).length : 0 }, { headers });
  } catch {
    console.error("[crm] Scheduled dispatch failed; retry on next cron tick.");
    return Response.json({ ok: false }, { status: 503, headers });
  }
}
