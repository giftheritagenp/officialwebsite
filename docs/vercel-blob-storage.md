# Vercel Blob media storage

CMS uploads (storefront media and bank-transfer payment receipts) are stored in
[Vercel Blob](https://vercel.com/docs/storage/vercel-blob) object storage when
the `BLOB_READ_WRITE_TOKEN` variable is present. Without it, local disk storage
remains enabled (`public/media` and `private/payment-proofs`), which keeps local
development and builds without Blob credentials working.

On Vercel the filesystem is **ephemeral and read-only at runtime** — without
object storage, admin media uploads fail with an error and any file that is
written disappears on the next deployment. This is the cause of the
"Something went wrong" error when uploading media in `/admin`, and configuring
Blob fixes it.

## One-time setup in the Vercel dashboard

These are the only steps that must be done from your side:

1. Open your project in the [Vercel dashboard](https://vercel.com/dashboard) →
   **Storage** → **Create Database** → **Blob** → name it (e.g. `media`) and
   **Connect to the project** (connect both Production and Preview).
2. Vercel adds a `BLOB_READ_WRITE_TOKEN` environment variable to the project.
   Confirm it exists under **Settings → Environment Variables** for
   **Production**, **Preview** and **Development**. If you created the Blob
   store without connecting it, copy the store's read/write token into that
   variable yourself.
3. **Redeploy** the project (deployments pick up variables at build/start time).
4. Test from `/admin`: upload an image to **Media**, open its record (the URL
   should be `https://<store-id>.public.blob.vercel-storage.com/…`), insert it
   into a product and load the storefront card from a logged-out browser. Then
   upload a large video to confirm direct-to-Blob transfers.

The token is server-side only — never give it a `NEXT_PUBLIC_` prefix and never
commit it. If the token is missing at Vercel runtime, the app fails fast with a
clear configuration error rather than silently storing uploads on the ephemeral
filesystem.

## How storage is wired

`src/payload.config.ts` registers the `@payloadcms/storage-vercel-blob`
adapter for two collections:

| Collection | Prefix | Upload path | Notes |
|---|---|---|---|
| `media` | *(none)* | direct browser → Blob (`clientUploads`) | Bypasses Vercel's 4.5 MB request-body limit, so large photos/videos upload straight from the admin to Blob. Public storefront assets. |
| `payment-proofs` | `payment-proofs/` | server-side (checkout route) | Filenames get a **random suffix** so object keys are unguessable. See the privacy note below. |

Without Blob, storefront and admin code serve local `/api/media/file/…` URLs
from the same origin. With Blob, public Media records emit direct absolute
`https://…blob.vercel-storage.com/…` URLs containing their `_objectKey`; this
avoids Vercel's ephemeral local filesystem and works for existing Blob-backed
records without re-uploading them. Payment proofs deliberately retain
Payload's access-controlled static handler rather than direct public URLs.

Local development: leave `BLOB_READ_WRITE_TOKEN` unset and uploads land in
`public/media` and `private/payment-proofs` as before (both are git-ignored).

## Privacy model for payment receipts

Vercel Blob objects are currently **public-read to anyone holding the URL** —
Blob does not yet offer private/signed objects (the adapter exposes
`access: 'public'` only). For customer bank-receipt uploads the project
therefore relies on:

- random, unguessable object keys (`payment-proofs/<name>-<random>`),
- the URL appearing only in staff-only CMS records (`payment-proofs` read
  access requires an admin session),
- never returning the URL from any public page, API or structured-data block.

This is weaker than the local-storage behaviour (files outside `public/`
served only through access-controlled routes). If your policy requires
access-controlled receipt storage, keep bank transfers disabled, or store
receipts in a private S3-compatible bucket (e.g. Cloudflare R2 with a private
bucket) and point the `payment-proofs` collection at that adapter instead.

Also note: the checkout route accepts receipt files up to 8 MB, but Vercel
serverless functions reject request bodies over ~4.5 MB — on Vercel, receipts
above that size cannot be uploaded until a direct-to-storage upload path is
added for checkout. The UI and docs cap should reflect this if it becomes an
issue (most phone screenshots are well under the limit).

## Existing uploads

Enabling the adapter affects new operations only; it does not copy existing
files into Blob. If an older deployment stored media on the local filesystem,
re-upload the needed files from `/admin` (or copy each `public/media` object to
the matching Blob pathname and verify the records' URLs resolve). Back up the
database and media before any storage migration.

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| `Failed to initialize Vercel Blob Client Upload` | The init request `/api/vercel-blob-client-upload-route?issue-client-upload=1` failed. The usual cause on an existing Neon DB is that the database schema was created before Blob was enabled, leaving `_objectkey` off `media` (and `prefix`/`_objectkey` off `payment_proofs`). Payload now runs an additive, idempotent PostgreSQL column check on every init (build and runtime) that adds missing Blob columns with `ADD COLUMN IF NOT EXISTS`; it also runs alongside the production SQLite column upgrades. Otherwise sign in again (the route returns 403 for logged-out users) or check the server logs for the route's underlying error. |
| Upload fails with the app's config error on Vercel | `BLOB_READ_WRITE_TOKEN` missing in that environment — add it and redeploy. |
| Upload works in admin but the image 404s on the storefront | The record still points at a deleted local file — re-upload and re-select the media. |
| Upload works locally without the token | Expected: local disk storage. |
| Large video uploads time out on Vercel | Confirm `clientUploads` is enabled for `media` (it is by default in this repo) so the browser uploads directly to Blob. |
