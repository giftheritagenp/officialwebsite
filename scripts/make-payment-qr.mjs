#!/usr/bin/env node
/**
 * Renders the store's payment QR to public/images/payment-qr.png.
 *
 * The admin can replace it with a real bank QR in Store settings → Payment;
 * this file is what the checkout falls back to when no upload exists.
 *
 * Usage: node scripts/make-payment-qr.mjs
 */
import fs from "node:fs/promises";

import QRCode from "qrcode";

const DETAILS = [
  "Gift Heritage Nepal",
  "Bank: Nabil Bank",
  "Account name: Gift Heritage Nepal Pvt. Ltd.",
  "Account no: 0123456789012",
  "Branch: Jhamsikhel, Lalitpur",
  "Please include your order number as the reference.",
].join("\n");

await fs.mkdir("public/images", { recursive: true });
await QRCode.toFile("public/images/payment-qr.png", DETAILS, {
  errorCorrectionLevel: "M",
  margin: 1,
  width: 640,
  color: { dark: "#0e0e0e", light: "#ffffff" },
});
console.log("wrote public/images/payment-qr.png");
