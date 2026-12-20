import assert from "node:assert/strict";
import test from "node:test";

import { vercelBlobStorage } from "@payloadcms/storage-vercel-blob";

import { bankPaymentInfo } from "../../src/lib/checkout/bank-payment.ts";
import {
  privatePaymentProofBlobCollection,
  publicMediaBlobCollection,
  syncPublicMediaThumbnail,
} from "../../src/lib/media-storage.ts";

const TOKEN = "vercel_blob_rw_teststore_secret";

function configureCollection(slug, options) {
  const result = vercelBlobStorage({
    token: TOKEN,
    clientUploads: slug === "media",
    collections: { [slug]: options },
  })({
    collections: [{
      slug,
      fields: [{ name: "alt", type: "text" }],
      upload: { staticDir: "public/media" },
    }],
  });
  return result.collections[0];
}

async function readUrl(collection, data, value) {
  const urlField = collection.fields.find((field) => field.name === "url");
  assert.ok(urlField?.hooks?.afterRead?.[0], "storage URL afterRead hook must be installed");
  return urlField.hooks.afterRead[0]({ data, value });
}

test("public media uses its existing Blob object key in a direct URL accepted for bank QR", async () => {
  assert.equal(publicMediaBlobCollection.disablePayloadAccessControl, true);
  const media = configureCollection("media", publicMediaBlobCollection);
  const url = await readUrl(media, {
    _objectKey: "f0efd87c-ee9b-41f6-bf40-285c72bd376b",
    filename: "Payment QR.jpeg",
  }, "/api/media/file/Payment%20QR.jpeg");

  assert.equal(url,
    "https://teststore.public.blob.vercel-storage.com/f0efd87c-ee9b-41f6-bf40-285c72bd376b/Payment%20QR.jpeg");
  assert.equal(media.upload.disableLocalStorage, true);
  const image = syncPublicMediaThumbnail({
    mimeType: "image/jpeg", url, thumbnailURL: "/api/media/file/Payment%20QR.jpeg",
  });
  assert.equal(image.thumbnailURL, url);
  const video = syncPublicMediaThumbnail({ mimeType: "video/mp4", url, thumbnailURL: null });
  assert.equal(video.thumbnailURL, null);

  const payment = bankPaymentInfo({
    paymentQr: { url, mimeType: "image/jpeg" },
    bankName: "QA Test Bank",
    accountName: "QA account",
    accountNumber: "QA-LOCAL-NOT-REAL-5678",
  });
  assert.equal(payment.available, true);
});

test("payment receipts keep Payload's access-controlled handler and never emit public Blob URLs", async () => {
  assert.equal("disablePayloadAccessControl" in privatePaymentProofBlobCollection, false);
  const proofs = configureCollection("payment-proofs", privatePaymentProofBlobCollection);
  const url = await readUrl(proofs, {
    _objectKey: "private-object-key",
    prefix: "payment-proofs",
    filename: "receipt.png",
  }, "/api/payment-proofs/file/receipt.png");

  assert.equal(url, "/api/payment-proofs/file/receipt.png?prefix=payment-proofs");
  assert.ok(!url.includes("private-object-key"));
  assert.ok(!url.includes("blob.vercel-storage.com"));
  assert.equal(proofs.upload.handlers.length, 1);
});
