/**
 * Storage options are kept separate so regression tests can exercise the same
 * values used by payload.config.ts.
 *
 * Media is public catalogue/content imagery. Direct Blob URLs avoid Vercel's
 * ephemeral local filesystem and include the record's _objectKey in the path.
 */
export const publicMediaBlobCollection = {
  disablePayloadAccessControl: true,
} as const;

/** Receipts are private: keep Payload's document lookup and static handler. */
export const privatePaymentProofBlobCollection = {
  prefix: "payment-proofs",
} as const;

type MediaReadDoc = {
  mimeType?: unknown;
  thumbnailURL?: unknown;
  url?: unknown;
};

/** Payload evaluates thumbnailURL before the collection afterRead hook. Mirror
 * the final original URL so admin previews do not fall back to a local path
 * when public media is served directly from Blob. Videos still have no thumb. */
export function syncPublicMediaThumbnail<T extends MediaReadDoc>(doc: T): T {
  if (typeof doc.mimeType === "string" && doc.mimeType.startsWith("image/")
    && typeof doc.url === "string" && doc.url) {
    doc.thumbnailURL = doc.url;
  }
  return doc;
}
