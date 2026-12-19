# Buyer CRM and consent — deployment and operations

**Not enabled by default.** Payload/SQLite owns orders, guest customer profiles,
consent, saved bags and the delivery outbox. A separate, self-hosted Twenty
workspace receives source-ID-keyed support/reporting summaries; Loops handles
only approved email. Checkout never waits for either provider. SMS is deferred.
The checked-in Compose and provider clients do **not** create an account, buy a
plan, deploy Twenty, publish Loops workflows or prove live-provider delivery.
Enable the integration only after the checks below. Transactional order emails
can also run **without Twenty or marketing**, using the separate
[order-confirmation guide](order-confirmations.md). The automatic
[Acquisition/Retention journey](customer-journey.md) is a People segment in
Twenty, independent of marketing consent and payment verification. Do not
activate a paid Loops plan without the owner's approval; check the Free-plan audience/send
limits before onboarding (at the time of implementation: 1,000 subscribed
marketing contacts and 4,000 emails in a rolling 30 days).

## One-time activation

1. **Back up before changing data.** Back up the persistent `payload.db`,
   `private/payment-proofs` and `public/media` together. Rehearse a restore on a
   separate host. Production must use persistent storage and a single shared
   SQLite file; a serverless/ephemeral deployment cannot run this worker as
   configured. Keep `PAYLOAD_SECRET` and the new `CRM_HMAC_SECRET` in encrypted
   off-site storage. The latter is needed to recognize erased-email tombstones
   and reconstruct/revoke saved-bag capabilities; do not rotate it casually.
2. On the **backed-up production SQLite** database, before starting the new
   release, run `DATABASE_URI=file:/absolute/path/payload.db npm run
   cms:crm:upgrade`. This additive upgrade preserves orders and adds customer,
   cart, outbox, Payload Jobs and keyed bookkeeping tables. It can be rerun.
   For the new customer-journey columns, it canonicalizes historical order
   emails, recalculates existing customer segments once and queues Twenty
   **Person-only** refreshes (not Loops sends). A conflicting case-insensitive
   customer identity stops the upgrade for safe review. If CRM is already
   running, pause its runner, provision the new Twenty fields, upgrade/deploy,
   then resume it so provider writes do not fail on missing fields.
   Production startup also runs it; production builds do not perform a schema
   push. Keep the existing SEO/testimonial upgrades in your release procedure
   (see [CMS deployment](cms.md)). Development's two private bookkeeping tables
   are registered with Drizzle so restarting dev cannot prompt to drop them.
3. Deploy [the separate Twenty host](../infra/twenty/README.md) with its own
   PostgreSQL/Redis/storage, private API access and HTTPS. Create a workspace,
   then use a **short-lived Data model role** `TWENTY_PROVISION_KEY`:
   `npm run crm:provision` is a no-network preview; after reviewing the live
   workspace, run `npm run crm:provision -- --apply`. Verify the unique Payload
   source IDs on People/Gift Orders and the Gift Order → Person relation in the
   workspace API/admin. Provisioning also creates the `ghnJourneySegment`
   and `ghnJourneyOrderCount` People fields for the two automatic, filterable
   [customer funnels](customer-journey.md). Existing Twenty workspaces should
   rerun the idempotent provisioner before syncing the upgraded Payload data.
   Revoke the provisioning key; supply a separate,
   least-privileged Core key as `TWENTY_API_KEY`. Do not put any key in
   `NEXT_PUBLIC_*` or a browser request. A schema mismatch stops provisioning;
   resolve it manually rather than deleting a workspace field.
4. Configure a Loops account and a verified sending domain. The
   [checked-in itemized order template](../emails/order-confirmation/index.mjml)
   and [order-confirmation activation guide](order-confirmations.md) define the
   exact fields and the 1–2 day estimated delivery window. Publish it as a
   **transactional** message with no promotions and `addToAudience:false`;
   provide its ID as `LOOPS_ORDER_RECEIPT_ID`. This acknowledges an order,
   not a verified payment or a PDF invoice.
   Marketing order events (`LOOPS_ORDER_EVENT_NAME`) and saved-bag reminders
   (`LOOPS_CART_EVENT_NAME`) are **marketing workflows**, not transactional
   email. Publish and test only the intended one-send, immediate **Event
   received** workflows; keep any campaign/list automation separate and do
   not add unconsenting buyers to an audience. Set the signed webhook endpoint
   to `https://<store-host>/api/crm/loops-webhook` in Loops Settings → Webhooks,
   save its `whsec_…` secret as `LOOPS_SIGNING_SECRET`, and subscribe to
   `contact.unsubscribed`, `contact.deleted`, `email.unsubscribed`,
   `email.hardBounced` and `email.spamReported`. Use Loops' signed test event
   and a deliberately created **test-only** contact to check a real unsubscribe
   and bounce before enabling marketing. The receiver verifies the raw body,
   timestamp and rotating signatures, deduplicates deliveries, and never grants
   consent from a subscribe event. A list-level unsubscribe is conservatively
   treated as an opt-out of all our marketing. Loops may retry non-2xx deliveries
   (up to eight attempts over about 28 hours); monitor failures in its Webhooks
   page and in the storefront logs.
5. Set server-only env from [`.env.example`](../.env.example). Start with
   `CRM_ENABLED=false`, `ORDER_CONFIRMATION_EMAIL_ENABLED=false`,
   `CRM_CART_RECOVERY_ENABLED=false`, and `CRM_WORKER_AUTORUN=false`.
   Set `TWENTY_URL` (HTTPS), Core key,
   `LOOPS_API_KEY`, stable random `CRM_HMAC_SECRET` (32+ characters), webhook
   secret, public HTTPS `NEXT_PUBLIC_SITE_URL`, and an **independent** random
   `CRM_RUNNER_TOKEN` (32+ characters). Start the site, run the backfill dry
   run, provision Twenty and test Loops in a nonproduction account. Only then
   enable `CRM_ENABLED=true` and start the cron runner below. Keep saved-bag
   recovery off until its workflow, consent copy and recovery URL are reviewed;
   enable `CRM_CART_RECOVERY_ENABLED=true` only with the cart event configured.
   Customers must actively tick the unchecked box **and** click Save this bag.
   A reminder is eligible only after 24 hours without interaction (and within
   72 hours of that due time), is suppressed on an order/opt-out and uses a
   14-day expiring capability in a URL fragment.

### Dedicated cron runner (Payload Jobs)

Payload schedules `dispatchCrmEvents` on queue `crm` once per minute. Scheduling
alone does not execute it. With `ORDER_CONFIRMATION_EMAIL_ENABLED=true` and
`CRM_ENABLED=false`, this same runner processes **only** transactional order
confirmations; Twenty and marketing remain off. On a **long-lived Node
storefront host**, arrange
one host cron entry per minute to call the authenticated POST endpoint through
`npm run crm:tick`, for example:

```cron
* * * * * cd /srv/officialwebsite && /usr/bin/flock -n /tmp/giftheritage-crm-tick.lock /usr/bin/npm run crm:tick >> /var/log/giftheritage-crm-tick.log 2>&1
```

Supply `CRM_RUNNER_TOKEN` and optionally `CRM_RUNNER_URL` (default:
`http://127.0.0.1:3000/api/crm/worker`) through a root-readable service env
file, not in the cron command, URL, log or Git. HTTP is allowed only for local
loopback; use HTTPS on a different host. Use **one runner** (do not also set
`CRM_WORKER_AUTORUN=true` or invoke another Payload Jobs runner). The Payload
CLI's `jobs:run` path currently fails in this app's Node/tsx loader; the cron
endpoint runs the *same Payload schedule and task inside Next* instead. A first
tick may only queue the next minute's job. Keep the host clock synchronized.
Cron should alert on non-2xx/tick errors; it returns 403 without a valid token,
409 when disabled/paused, and 503 for schedule/task failures. Never expose the
token in client code. A single run handles up to 12 outbox rows and retries
transient failures with backoff. Email-only mode requires the same runner,
`CRM_HMAC_SECRET`, valid Loops webhook key and published receipt template;
it does **not** require Twenty. If a provider is unconfigured or rejects a
request permanently, rows are **blocked**, not silently discarded.

Useful private SQLite inspection (run on a backup or read-only replica):

```sql
SELECT kind, state, error_code, count(*) AS n
FROM crm_events GROUP BY kind, state, error_code ORDER BY kind, state;
SELECT count(*) FROM crm_events WHERE state='pending' AND datetime(next_attempt_at) < datetime('now');
SELECT journey_segment, count(*) AS customers
FROM customers GROUP BY journey_segment ORDER BY journey_segment;
```

`error_code` contains redacted codes only. Inspect the `crm-events` admin
collection for IDs; do not paste buyer data, provider bodies or secrets into
logs. Successful Payload jobs can be auto-deleted from `payload_jobs`; the
outbox row is the durable delivery history. Delivery is at least once:
Twenty upserts by unique Payload source ID; Loops event/receipt calls send
stable idempotency keys (provider protection is limited to 24 hours). After an
uncertain email result outside that window, **check Loops' sending history**
before manually retrying to avoid a duplicate email.

## Backend CRM sidebar and recovery

In the authenticated Payload admin, **CRM** is a disclosure in the left sidebar
under Home. It is not part of the storefront. It links to the automatic
Acquisition/Retention customer filters, all customers, consented saved bags,
the delivery outbox, a local-config readiness overview and the recovery/privacy
procedures. The three CRM collections are hidden from Payload's default sidebar
via `admin.group: false`; their staff-only admin routes remain available.
Staff can view records and status. Admins can run **Preview missing Twenty
events**, confirm a backup, and queue at most 100 missing orders plus 100
missing people per click via `/api/crm/admin/queue`. This writes only local
idempotent Twenty outbox rows, never sends any provider request or historic
email. Admins can requeue one blocked event at a time after checking the
provider's delivery history; privacy-erased and stale receipt events cannot
be replayed. The same-origin action needs an authenticated admin cookie and
explicit confirmation. The worker remains the only sender; a queued item is
**not** proof of delivery. Do not use these recovery controls during an open
privacy-erasure window. Export/erase remains a separately guarded admin API,
not an automatic browser button; see the procedure below.

The readiness overview inspects local switches and required environment only:
it cannot confirm a live Twenty instance, Loops webhook or email, cron health,
provider billing, backups, or a successful migration. A passing code test or
present credential is **not** a go-live sign-off. Rotate the seeded admin
passwords, set a strong `PAYLOAD_SECRET`, disable the one-time `SEED_TOKEN`
after onboarding, and run provider-side smoke checks before enabling CRM.
A brand-new production SQLite file does not bootstrap itself: initialize the
Payload schema and first Admin **privately** before starting the production
server (see [CMS first run](cms.md#first-run)); never expose the first-user
registration route on a public empty install. The browser smoke test
`npm run qa:navigation -- http://127.0.0.1:<port>` needs disposable
`QA_ADMIN_EMAIL` and `QA_ADMIN_PASSWORD`; it exercises the CRM sidebar,
mobile/tablet storefront nav and noindex metadata without sending messages.

## Backfill and recovery

Backfill repairs missed *Twenty* outbox inserts; the default never queues
historical marketing, receipts or cart reminders. The optional contact-only
sync can still activate a Loops **contact-added** workflow if you configured
one: review that account first. Dry-run, then opt in explicitly on a backed-up
DB (and only after provisioning and confirming `CRM_HMAC_SECRET`):

```bash
DATABASE_URI=file:/absolute/path/payload.db npm run crm:backfill
DATABASE_URI=file:/absolute/path/payload.db npm run crm:backfill -- --apply
# Optional only after verifying no unintended 'contact added' marketing workflow in Loops:
# sync known existing opt-out/opt-in contact states; no historical send-event calls:
DATABASE_URI=file:/absolute/path/payload.db npm run crm:backfill -- --apply --loops-contacts
```

The worker rechecks erased-email tombstones and current consent on delivery;
it will not rebuild an erased profile from old orders. For a single **blocked**
entry after correcting a key/schema issue, inspect the upstream state, then:

```bash
DATABASE_URI=file:/absolute/path/payload.db npm run crm:retry -- --id=123
DATABASE_URI=file:/absolute/path/payload.db npm run crm:retry -- --id=123 --apply
```

The retry command refuses `ERASED` and non-blocked events. Never replay a
marketing/receipt send based only on a timeout; the provider may have queued
it. Fix missing templates or malformed schemas before retrying. For a stale
confirmation (`RECEIPT_TOO_LATE`), contact the buyer manually with an updated
estimate instead of replaying the expired 1–2 day window.

## Retention, access and erasure

Only opted-in saved-bag snapshots (email + items; no prices/address/payment)
are stored server-side. Restore refuses them after 14 days; an active worker
then purges them (and successful webhook delivery IDs after 30 days). If the
runner is stopped beyond the retention window, resume cleanup or arrange an
administrator's manual data review before claiming the stored rows are gone.
Orders, customer profiles, consent evidence, outbox history, private payment
proofs and backups are **not** automatically erased on a timer: set and
document a legally appropriate
retention schedule with the business, accounting and legal teams. Do not
promise a fixed order-retention period without that decision. Apply least
privilege to staff, Twenty and Loops; exported records and backups are personal
data. Keep FormSubmit enquiries/courier records in a separate manual review.

`POST /api/crm/admin/privacy` supports `{"action":"export","email":"…"}` and
`{"action":"erase","email":"…","mode":"delete"|"anonymize",
"localOnly":false,"confirm":"erase:<normalized-email>:<mode>"}`. It needs an
authenticated **admin** (Payload cookie or JWT), `X-Crm-Admin-Action: privacy`,
and same-origin browser requests. Use an HTTPS admin connection and a private
script; do not put buyer email in a URL or token in shell history. Anonymization
keeps financial totals/order lines but clears contact/address, consent and
receipt links. Deletion removes the order and its private receipt when it is
not referenced by another order. Both modes remove saved bags/customer
profiles, block pending events, and first write a **keyed email tombstone** to
suppress backfills/retries. It also attempts source-ID-specific deletion in
Twenty and email deletion in Loops. External/manual records and retained
backups still require human review.

**Administrator procedure (identity and legal decision are never automated):**

1. Verify the requester and scope through an independent trusted channel.
   Review order/accounting retention and legal holds. Export the Payload record
   and inspect private proof bytes, Twenty manual notes/attachments, Loops
   sending history, couriers, contact-form provider, and other manual records.
2. Stop cron and any other CRM runner/autorun process; wait for active
   `crm_events.state='processing'` and `payload_jobs.processing=1` to finish.
   On the storefront, set `CRM_ERASURE_WINDOW=true`, keep
   `CRM_WORKER_AUTORUN=false`, restart, and verify ticks return 409. The pause
   prevents new delivery; an already in-flight provider call must finish before
   erasure. Checkout remains available. Set a backup checkpoint and audit the
   change with a secure internal case ID (not in logs).
3. Choose `delete` if legally permissible or `anonymize` to preserve required
   financial records. For a full CRM installation, keep **both** provider
   credentials set. A Loops-only transactional installation can omit Twenty
   credentials only if CRM sync is disabled and no Twenty outbox event for the
   affected customer/orders was ever attempted (even a timeout could have
   written to Twenty); the response reports `twentySkipped:true`. Review
   manually created Twenty records as well. `localOnly:true` is an **exception**
   only when Twenty and Loops were never used for that
   address; it requires the suffix `:local-only` in the confirm string and is
   refused while either provider key is configured. It never removes external
   records. Confirm the exact normalized email and chosen mode, then submit
   the admin request. A failure can leave a tombstone with some data still
   present: **do not clear it**; inspect the providers, fix the issue, and
   repeat the same action. Repeats are safe for already-processed records.
4. Verify local profile/cart/order/proof removal, Twenty source records and
   Loops contact. Investigate any shared proofs flagged in the response, manual
   notes/exports, old messages, and replicas/backups subject to the approved
   retention schedule. Backups restored later must preserve/reapply tombstones
   before any CRM worker is restarted. Record the result privately, disable
   the erasure window, restart, then resume exactly one cron runner.

An order placed later with the same email may still be necessary for fulfillment
but does **not** automatically override the tombstone or the provider opt-out.
A separately verified re-consent/retention decision needs an explicit staff
process; a checkout checkbox or admin dropdown cannot silently undo a bounce,
spam report or unsubscribe. Do not remove tombstones just to make a backfill
succeed. If the HMAC key is lost, those hashes cannot be matched to emails;
restore the key from secure backup before restarting any sync.

## Local validation (never against production)

`npm run qa:crm` exercises schema upgrades, automatic first/second/third-order
journeys and cancellation demotion, consent, Nepal-time receipt dates,
itemized Loops variables, tokens, provider stubs, signatures and worker claims. In a disposable local database, verify save →
restore → COD checkout → no reminder; test a signed Loops unsubscribe and
replay; run `crm:tick` against a deliberately due Payload job; and exercise
admin export/erase only after quiescing the local runner. For full storefront
commerce regression, seed a disposable local server then run `BASE_URL=... npm
run qa:commerce`. This repository's tests do **not** activate Loops, provision
a live Twenty instance or prove provider-side email delivery. Complete those
checks with test accounts and a Docker-capable host before enabling production.
