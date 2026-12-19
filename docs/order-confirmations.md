# Automatic itemized order confirmations

**Code is ready, sending is off by default.** Once enabled with a published
transactional template ID, a successfully created storefront order queues one
Loops confirmation. Checkout never waits for Loops or adds the recipient to a
marketing audience; no marketing checkbox is required.
Cash-on-delivery orders show the amount due. Unverified bank transfers say the
uploaded proof is **awaiting verification**, not that payment has cleared. This
is an itemized email summary, **not** a PDF attachment, tax invoice or proof of
payment. The 1–2 calendar day window is computed from the stored order date in
**Asia/Kathmandu**, and is explicitly an estimate: verification, holidays and
courier routes (especially outside Kathmandu Valley) may delay delivery.

## Set up Loops (no paid plan without owner approval)

1. In a Loops account with a verified sending domain, create a **Transactional**
   email, not a campaign or marketing workflow. The repo includes a ready-to-
   review [MJML template](../emails/order-confirmation/index.mjml). To import it,
   place that file at the root of a ZIP archive named `index.mjml`, upload the ZIP
   into the transactional email editor, set the subject to
   `Your Gift Heritage Nepal order {DATA_VARIABLE:orderNumber}`, preview at least
   one COD and one unverified bank-transfer example, and **publish**. The message
   must not include promotions, misleading "paid" claims or a link to private
   payment proofs. If you recreate it in Loops' visual editor, add one
   transactional **array block** named `items`, with variables `name`, `variant`,
   `quantity`, `unitPrice`, `lineTotal` inside the block. Use the scalar fields
   below outside it. Do not turn this into a marketing automation.
2. Save its published ID as server-only `LOOPS_ORDER_RECEIPT_ID` and provide
   `LOOPS_API_KEY`. Configure the signed webhook at
   `/api/crm/loops-webhook` for unsubscribes, hard bounces and spam reports,
   and save the actual `whsec_...` value as `LOOPS_SIGNING_SECRET`. The worker
   refuses to send with a missing or malformed signing secret. Supply stable
   random `CRM_HMAC_SECRET` (32+ characters) for the local erasure registry and
   an independent random `CRM_RUNNER_TOKEN` (32+ characters). **Never** put
   any of these in `NEXT_PUBLIC_*`, the browser, Git, or a query string.
3. Back up the live SQLite database, rehearse restore, and apply
   `DATABASE_URI=file:/absolute/path/payload.db npm run cms:crm:upgrade` before
   deploying this release. On a persistent, long-lived Node host enable
   `ORDER_CONFIRMATION_EMAIL_ENABLED=true`; keep `CRM_ENABLED=false` and
   `CRM_CART_RECOVERY_ENABLED=false` if Twenty and marketing are not ready.
   Set up exactly one once-per-minute `npm run crm:tick` cron with the bearer
   token as described in [the CRM runbook](crm.md#dedicated-cron-runner-payload-jobs).
   **No Twenty deployment or Twenty API key is needed in email-only mode.**
   Full CRM mode (`CRM_ENABLED=true`) keeps its existing behavior: publishing
   `LOOPS_ORDER_RECEIPT_ID` enables confirmations for new orders there too.
4. In a disposable environment, place COD and bank-transfer orders using
   test-only emails. Confirm the saved order, `loops-receipt` outbox row, Loops
   `emailId`, the rendered itemized email, payment wording, and the delivery
   window. Check bounces/suppression and delivery metrics in Loops; its API
   success means **queued**, not necessarily delivered. The first runner tick
   may only schedule a job for the next minute. Before enabling live sending,
   protect the public `/api/checkout` with reverse-proxy/WAF per-IP and
   per-recipient throttling and monitor for automated orders; the app has no
   built-in CAPTCHA or WAF. Review the template, webhook and send volume too.
   Check current Free-plan send limits; do not activate a paid plan without
   approval.

The template uses these exact case-sensitive **dataVariables**:

| Field | Meaning |
| --- | --- |
| `orderNumber`, `customerName`, `orderDate` | Saved order number, customer name and Nepal order date. |
| `deliveryFrom`, `deliveryTo` | Estimated first/second dates after that Nepal order date. |
| `items[]` → `name`, `variant`, `quantity`, `unitPrice`, `lineTotal` | Each stored product, quantity and price; prices formatted in NPR. |
| `subtotal`, `discountLabel`, `discount`, `shipping`, `total` | Persisted server-calculated totals in NPR (including `Rs 0` when no discount). |
| `paymentMethod`, `paymentStatus` | COD due at delivery, or transfer awaiting staff verification. |

No address, phone, raw payment proof, marketing consent or downloadable receipt
link is sent. Each new order uses a stable `loops:receipt:<order-id>`
idempotency key. **Do not queue historical orders** when turning this on: the
hook queues only newly placed orders. Canceled/erased orders and known hard
bounces/spam suppressions are skipped. If the runner is down for more than 24
hours, the receipt is blocked with `RECEIPT_TOO_LATE` so an outdated delivery
estimate is not mailed. Bad stored totals block with `BAD_RECEIPT_DATA`. Inspect
`crm-events` and resolve these manually; verify Loops' history before replaying
any uncertain send, since provider duplicate protection lasts only 24 hours.

Email-only admin erasure still requires a drained, paused runner and the
[privacy procedure](crm.md#retention-access-and-erasure). With a Loops key and
no Twenty setup, it will skip Twenty **only** when the durable outbox has no
attempted Twenty sync for the affected source records. If a Twenty call might
have been attempted, restore the Twenty credentials and perform the full
provider erasure. Review Loops sending history and external backups manually;
removing a Loops contact does not retract emails already sent.
