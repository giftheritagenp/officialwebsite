import { DefaultTemplate } from "@payloadcms/next/templates";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { AdminViewServerProps } from "payload";

import { crmReadiness } from "@/lib/crm/admin-readiness";

import { CrmActions } from "./CrmActions";
import styles from "./CrmOverview.module.css";

const customerList = "/admin/collections/customers";
const acquisitionList = `${customerList}?where[journeySegment][equals]=acquisition`;
const retentionList = `${customerList}?where[journeySegment][equals]=retention`;

/** Payload custom ADMIN views may bypass RootPage's normal auth redirect.
 * Authenticate here before rendering a shell, counts or local configuration. */
export async function CrmOverview({ initPageResult }: AdminViewServerProps) {
  const { req, permissions, visibleEntities } = initPageResult;
  // Payload permits public custom views by default. Check authentication here
  // BEFORE exposing any counts, configuration or admin template navigation.
  const user = req.user;
  if (!user) redirect("/admin/login?redirect=/admin/crm");
  const role = typeof user === "object" && "role" in user ? user.role : null;
  if (role !== "admin" && role !== "staff") notFound();

  const shell = (children: React.ReactNode) => (
    <DefaultTemplate
      className="crm-overview"
      i18n={req.i18n}
      payload={req.payload}
      permissions={permissions}
      req={req}
      user={user}
      viewType="crm"
      visibleEntities={visibleEntities}
    >{children}</DefaultTemplate>
  );

  const readiness = crmReadiness(process.env);
  const payload = req.payload;
  let counts: { all: number; acquisition: number; retention: number; carts: number; pending: number; blocked: number };
  try {
    const [all, acquisition, retention, carts, pending, blocked] = await Promise.all([
      payload.count({ collection: "customers", req, overrideAccess: false }),
      payload.count({ collection: "customers", where: { journeySegment: { equals: "acquisition" } }, req, overrideAccess: false }),
      payload.count({ collection: "customers", where: { journeySegment: { equals: "retention" } }, req, overrideAccess: false }),
      payload.count({ collection: "saved-carts", where: { status: { equals: "active" } }, req, overrideAccess: false }),
      payload.count({ collection: "crm-events", where: { state: { equals: "pending" } }, req, overrideAccess: false }),
      payload.count({ collection: "crm-events", where: { state: { equals: "blocked" } }, req, overrideAccess: false }),
    ]);
    counts = { all: all.totalDocs, acquisition: acquisition.totalDocs, retention: retention.totalDocs,
      carts: carts.totalDocs, pending: pending.totalDocs, blocked: blocked.totalDocs };
  } catch {
    return shell(<main className={styles.page}>
      <h1>CRM data is unavailable</h1>
      <p>Check the Payload database and additive CRM schema upgrade before activating a worker.</p>
    </main>);
  }

  const cards = [
    { label: "Acquisition funnel", count: counts.acquisition, href: acquisitionList,
      hint: "1–2 non-cancelled placed orders" },
    { label: "Retention funnel", count: counts.retention, href: retentionList,
      hint: "3+ non-cancelled placed orders" },
    { label: "All customers", count: counts.all, href: customerList,
      hint: "Marketing consent and paid revenue stay separate" },
    { label: "Active saved bags", count: counts.carts, href: "/admin/collections/saved-carts",
      hint: "Only explicitly opted-in bags" },
    { label: "Pending deliveries", count: counts.pending, href: "/admin/collections/crm-events",
      hint: "Twenty/Loops queue (not confirmed as sent)" },
    { label: "Blocked deliveries", count: counts.blocked, href: "/admin/collections/crm-events",
      hint: "Investigate before a controlled retry" },
  ];

  return shell(
    <main className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>Admin · Customer relationships</p>
        <h1>CRM</h1>
        <p>Buyer records and funnel segments live in Payload. Twenty and Loops only receive data after a configured, scheduled server worker runs. No buyer account or marketing opt-in is created by viewing this page.</p>
      </header>

      <section className={styles.cards} aria-label="CRM records">
        {cards.map((card) => (
          <Link href={card.href} key={card.label} className={styles.card}>
            <span className={styles.cardLabel}>{card.label}</span>
            <strong className={styles.cardNumber}>{card.count}</strong>
            <span className={styles.cardHint}>{card.hint}</span>
          </Link>
        ))}
      </section>

      <section className={styles.panel} id="crm-readiness" aria-labelledby="readiness-heading">
        <div className={styles.panelHead}>
          <div>
            <p className={styles.eyebrow}>Server-only activation</p>
            <h2 id="readiness-heading">Readiness & delivery</h2>
          </div>
          <span className={`${styles.state} ${readiness.configComplete ? styles.needsVerification : styles.notReady}`}>
            {readiness.configComplete ? "Configuration present · verify providers" : "Not ready for live CRM"}
          </span>
        </div>
        <dl className={styles.switches}>
          <div><dt>Twenty CRM sync & automatic segments</dt><dd>{readiness.fullCrm ? "Enabled in server config" : "Off"}</dd></div>
          <div><dt>Transactional order email</dt><dd>{readiness.orderEmails ? "Enabled in server config" : "Off"}</dd></div>
          <div><dt>Opt-in saved-bag recovery</dt><dd>{readiness.cartRecovery ? "Enabled in server config" : "Off"}</dd></div>
          <div><dt>Privacy erasure window</dt><dd>{readiness.runnerPaused ? "Open · worker paused" : "Closed"}</dd></div>
        </dl>
        {readiness.blockers.length > 0 && <>
          <h3 className={styles.subhead}>Configuration to address</h3>
          <ul className={styles.blockers}>{readiness.blockers.map((item) => <li key={item}>{item}</li>)}</ul>
        </>}
        <p className={styles.notice}>
          This view checks only local configuration, not provider availability, Twenty schema provisioning,
          cron liveness, Loops template/webhook delivery or billing. Complete the deployment and
          test-account smoke checks in <code>docs/crm.md</code> before claiming this is live. Never
          enter a provider key into this browser.
        </p>
      </section>

      <section className={styles.panel} id="crm-operations" aria-labelledby="operations-heading">
        <div className={styles.panelHead}>
          <div>
            <p className={styles.eyebrow}>Admin-only tools · no provider call</p>
            <h2 id="operations-heading">Queue recovery</h2>
          </div>
        </div>
        <p className={styles.copy}>
          Backfill only missing Twenty queue entries from existing orders and customers; it never
          sends historical emails. A blocked event can be requeued only after its cause is fixed.
          Loops emails require checking delivery history before any retry, because a timeout may
          already have queued a message. The scheduled server runner, not this page, delivers events.
        </p>
        {role === "admin" ? <CrmActions /> : <p className={styles.notice}>Only an admin can run queue recovery actions.</p>}
      </section>

      <section className={styles.panel} id="crm-privacy" aria-labelledby="privacy-heading">
        <div className={styles.panelHead}><div>
          <p className={styles.eyebrow}>Access & retention</p>
          <h2 id="privacy-heading">Privacy requests</h2>
        </div></div>
        <p className={styles.copy}>The existing admin-only export/erase endpoint is available to the backend. Before an erasure, independently verify the requester, review legal retention and backups, and pause/drain the runner. Provider deletion requires configured keys. The admin cannot override those safety gates or consent suppressions.</p>
        <p className={styles.notice}>Use the guarded <code>POST /api/crm/admin/privacy</code> procedure in <code>docs/crm.md</code>. Do not include customer email addresses in URLs or logs.</p>
      </section>
    </main>
  );
}
