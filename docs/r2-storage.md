# Cloudflare R2 media storage

Payload's S3 storage adapter is enabled for the `media` collection when all five `R2_*` variables are present. Without them, local storage remains enabled, which keeps local development and builds without R2 credentials usable. A partial R2 configuration fails fast instead of silently storing production uploads locally.

## Configure Cloudflare

1. Create an R2 bucket dedicated to media.
2. Create an R2 token with Object Read & Write permissions scoped to that bucket. Copy its access key ID and secret once; do not commit them.
3. Connect a public custom domain to the bucket for storefront delivery (for example, `media.example.com`). Set the bucket's public access/domain configuration as required by Cloudflare. The public domain must serve `/<object-key>` paths.
4. Configure bucket CORS to allow the website origins where administrators upload files. Since this project uses direct browser-to-R2 uploads to avoid Vercel's 4.5 MB request-body limit, permit `PUT`, `GET`, and `HEAD` from the exact production and required preview origins, and allow the headers used by signed uploads (at minimum `content-type`; include any headers requested by the browser's preflight). Do not use wildcard origins for a production bucket unless you have explicitly accepted that exposure.
5. Add these server-side environment variables in Vercel:

   - `R2_ACCOUNT_ID` — Cloudflare account ID.
   - `R2_ACCESS_KEY_ID` — bucket-scoped R2 access key ID.
   - `R2_SECRET_ACCESS_KEY` — corresponding secret access key.
   - `R2_BUCKET` — exact bucket name.
   - `R2_PUBLIC_URL` — public custom media domain, e.g. `https://media.example.com`, without a trailing slash.

   Keep all five private; none should have a `NEXT_PUBLIC_` prefix. Set them in each Vercel environment where CMS media uploads should be enabled.
6. Redeploy and test creating, viewing, and deleting a new image and a large video from `/admin`. Test the media URL from a logged-out browser as well.

## Existing uploads and deployment

Enabling the adapter affects new operations; it does not copy existing `public/media` files into R2. Before production cutover, copy each existing file to the corresponding object key and verify that existing Payload media records resolve via the configured `R2_PUBLIC_URL`. Back up the SQLite database and media directory first. For production on Vercel, migrate from the current SQLite adapter to a persistent database separately; R2 does not make the Payload database durable.

## Local development

Leave the R2 variables unset to use the existing local `public/media` storage. To test R2 locally, set all five variables and add the local origin (usually `http://localhost:3000`) to bucket CORS. Never check `.env` or credentials into Git.
