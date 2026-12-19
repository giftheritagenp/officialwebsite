# Customer journey: Acquisition and Retention

The two funnels are **customer segments on People**, not deal pipelines or
email audiences. Payload Orders remain the source of truth; a customer appears
in **exactly one** segment at a time, or neither before purchasing. Segmentation
is automated by the existing CRM outbox/runner when the full Twenty integration
is enabled. No staff member needs to move a Person between funnels.

| Current distinct, non-cancelled orders | Customer segment | Meaning |
| --- | --- | --- |
| 0 | None | A visitor or saved-bag lead has not placed an order. |
| 1–2 | Acquisition Funnel | A new/early buyer. |
| 3 or more | Retention Funnel | A repeat buyer; entry starts with the **third** order. |

**An order counts on successful checkout, even when payment is still pending.**
This includes COD and a bank transfer with unverified proof. Quantity or the
number of products in an order does not increase the count. A cancelled or
privacy-erased order is excluded, and a correction may move a buyer *back* to
Acquisition or to no segment. The CRM count is therefore called
`journeyOrderCount` (non-cancelled orders), not "paid purchases". Separately,
`eligibleOrderCount` and lifetime value only count orders in paid/packed/shipped/
delivered statuses; neither an accepted bank-transfer proof nor membership in
Retention means payment has been verified.

## Automated path

1. Guest checkout saves an Order with the buyer's normalized (trimmed,
   lowercase) email and queues a durable `twenty-order` outbox event. Staff
   order-status edits also queue an event. Checkout never waits for Twenty.
2. The existing authenticated once-per-minute CRM runner processes the event,
   reloads **all** orders for the email from Payload, and recalculates the
   count, segment, eligible revenue and lifetime value. The customer profile
   is created/updated in the staff-only **Customers** collection. Its funnel
   fields are read-only to staff and recomputed rather than incremented, so
   retries, cancellations and repeat checkouts cannot drift a counter.
3. The worker upserts the same Person by the unique Payload customer ID in
   Twenty. `ghnJourneySegment` contains `Acquisition Funnel`,
   `Retention Funnel`, or is empty; `ghnJourneyOrderCount` holds the accepted
   order count. Gift Orders remain related to that Person. A third accepted
   order changes the Person's segment automatically, typically after the next
   runner tick. API outages leave an outbox event for operational repair, not
   a manual customer-moving task.
4. Staff can save two **People** views in Twenty once: filter
   `ghnJourneySegment = Acquisition Funnel` and
   `ghnJourneySegment = Retention Funnel`, respectively. These are live filters
   on one field, not manually maintained lists or duplicate People records.
   The Customers collection also shows the calculated segment and count.

Customers are matched by the **same normalized checkout email** (this is a
guest storefront without login); sharing an email or changing to a different
email cannot safely prove that two checkouts belong to the same person. A
verified identity correction/merge, if needed, is a separate staff/privacy
procedure. Erasure tombstones block recreation of deleted CRM identities.

This segmentation **does not** grant marketing permission, move someone into
Loops, send a retention campaign, or send SMS. Loops order acknowledgements
remain a separate transactional feature; marketing remains governed by an
explicit opt-in and provider suppression.

## Activation and historical buyers

The code does **not** deploy Twenty or turn on `CRM_ENABLED`. Follow the
[CRM activation runbook](crm.md#one-time-activation) first, including a backup,
separate Twenty host, short-lived Data model provisioning key and the sole
scheduled runner. If Twenty sync is **already running**, pause and drain that
runner during the upgrade: provision the two fields first, upgrade Payload,
deploy this code, then resume. Re-run the idempotent
`npm run crm:provision -- --apply` in a backed-up Twenty workspace **before**
enabling sync: it adds the two People fields without changing existing Person
IDs. The additive `npm run cms:crm:upgrade` normalizes any historical
noncanonical order emails, calculates segments for existing customer profiles
once and queues **Twenty Person-only** refreshes; it does not send historical
Loops contacts, marketing events or receipts. Colliding legacy customer emails
stop the migration rather than silently merging identities: investigate those
privately before retrying. Run the normal `npm run crm:backfill -- --apply` as
documented for any old orders whose
Twenty outbox inserts were missed. New orders flow automatically thereafter.

In email-only mode (`CRM_ENABLED=false`,
`ORDER_CONFIRMATION_EMAIL_ENABLED=true`), Twenty events remain pending and
**no People funnel sync takes place**; enabling order email alone does not
activate CRM segmentation. When full CRM is enabled, check the private outbox
for blocked `twenty-order`/`twenty-customer` events and compare a test buyer's
first, second, third and cancelled orders in Payload and Twenty. If a sync was
blocked by missing schema/keys or an outage, fix that issue and use the
[controlled retry/backfill procedure](crm.md#backfill-and-recovery); never
manually assign a customer's segment in Twenty to mask a broken sync.
