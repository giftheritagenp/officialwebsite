"use client";

import { useState } from "react";

import styles from "./CrmOverview.module.css";

type Preview = { missingOrders: number; missingCustomers: number };
type Result = { ok: boolean; message?: string; missingOrders?: number; missingCustomers?: number; added?: number };

/** These admin actions only change the local Twenty outbox. No key, email,
 * provider HTTP request, worker secret, or raw receipt touches the browser. */
export function CrmActions() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [backupConfirmed, setBackupConfirmed] = useState(false);
  const [backfillPhrase, setBackfillPhrase] = useState("");
  const [eventId, setEventId] = useState("");
  const [retryPhrase, setRetryPhrase] = useState("");
  const [providerChecked, setProviderChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(body: Record<string, unknown>): Promise<Result | null> {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/crm/admin/queue", {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json", "X-Crm-Admin-Action": "queue" },
        body: JSON.stringify(body),
      });
      const result = await response.json() as Result;
      if (!response.ok || !result.ok) setMessage(result.message || "Action was not accepted. Review the CRM runbook.");
      return result;
    } catch {
      setMessage("Could not reach the backend; no change was confirmed.");
      return null;
    } finally { setBusy(false); }
  }

  async function previewBackfill() {
    const result = await submit({ action: "preview" });
    if (result?.ok && typeof result.missingOrders === "number" && typeof result.missingCustomers === "number") {
      setPreview({ missingOrders: result.missingOrders, missingCustomers: result.missingCustomers });
      setMessage("Preview updated. No events were queued.");
    }
  }

  async function applyBackfill() {
    const result = await submit({ action: "backfill", confirm: backfillPhrase, backupConfirmed });
    if (result?.ok) {
      setPreview({ missingOrders: result.missingOrders ?? 0, missingCustomers: result.missingCustomers ?? 0 });
      setBackfillPhrase(""); setBackupConfirmed(false);
      setMessage(`${result.added ?? 0} Twenty events queued locally. No email was sent. Repeat if any remain.`);
    }
  }

  async function retryEvent() {
    const result = await submit({ action: "retry", id: Number(eventId), confirm: retryPhrase, providerChecked });
    if (result?.ok) { setRetryPhrase(""); setProviderChecked(false); setMessage(result.message ?? "Event requeued."); }
  }

  return <div className={styles.actions}>
    <div className={styles.actionBox}>
      <h3>Backfill missing Twenty events</h3>
      <p>Preview first. Apply only after a database backup and Twenty schema review. At most 100 orders and 100 customers are queued per click. No historical Loops emails or cart reminders are generated.</p>
      <button type="button" disabled={busy} className={styles.secondaryButton} onClick={() => { void previewBackfill(); }}>
        Preview missing events
      </button>
      {preview && <p className={styles.preview} role="status">
        Missing: <strong>{preview.missingOrders}</strong> order events · <strong>{preview.missingCustomers}</strong> person events.
      </p>}
      <label className={styles.checkbox}>
        <input type="checkbox" checked={backupConfirmed} onChange={(event) => setBackupConfirmed(event.target.checked)} />
        I backed up the database and reviewed the Twenty schema.
      </label>
      <label className={styles.field}>
        Type QUEUE TWENTY ONLY to apply
        <input value={backfillPhrase} onChange={(event) => setBackfillPhrase(event.target.value)} autoComplete="off" />
      </label>
      <button type="button" disabled={busy || !preview || !backupConfirmed || backfillPhrase !== "QUEUE TWENTY ONLY" || preview.missingOrders + preview.missingCustomers === 0}
        className={styles.primaryButton} onClick={() => { void applyBackfill(); }}>
        Queue Twenty events (no send)
      </button>
    </div>

    <div className={styles.actionBox}>
      <h3>Retry one blocked delivery</h3>
      <p>Fix the cause first. For any Loops event, verify sending history externally; the provider may already have accepted it. Erased and stale receipt events cannot be retried here. The dedicated worker handles any subsequent send.</p>
      <label className={styles.field}>
        Blocked event ID (from Delivery queue)
        <input value={eventId} inputMode="numeric" onChange={(event) => setEventId(event.target.value)} autoComplete="off" />
      </label>
      <label className={styles.checkbox}>
        <input type="checkbox" checked={providerChecked} onChange={(event) => setProviderChecked(event.target.checked)} />
        I fixed the error and checked provider delivery history for possible duplicates.
      </label>
      <label className={styles.field}>
        Type RETRY {eventId || "<ID>"} to confirm
        <input value={retryPhrase} onChange={(event) => setRetryPhrase(event.target.value)} autoComplete="off" />
      </label>
      <button type="button" disabled={busy || !providerChecked || !/^[1-9]\d*$/.test(eventId) || !Number.isSafeInteger(Number(eventId)) || retryPhrase !== `RETRY ${eventId}`}
        className={styles.primaryButton} onClick={() => { void retryEvent(); }}>
        Requeue this event
      </button>
    </div>
    {message && <p className={styles.feedback} role="status">{message}</p>}
  </div>;
}
