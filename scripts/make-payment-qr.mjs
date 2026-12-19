#!/usr/bin/env node
/**
 * Rebuilds a legacy DEMO image at public/images/payment-qr.png.
 * It encodes a sample account, NOT a payment destination and is never shown
 * by checkout. For real bank transfers, staff must upload a genuine bank QR
 * and replace the demo account in Store settings → Payment.
 *
 * Usage: node scripts/make-payment-qr.mjs
 */
import fs from "node:fs/promises";

import QRCode from "qrcode";

const DETAILS = "DEMO ONLY — NOT A PAYMENT QR. DO NOT SEND MONEY. STAFF MUST UPLOAD A VERIFIED BANK QR IN STORE SETTINGS.";

await fs.mkdir("public/images", { recursive: true });
await QRCode.toFile("public/images/payment-qr.png", DETAILS, {
  errorCorrectionLevel: "M",
  margin: 1,
  width: 640,
  color: { dark: "#0e0e0e", light: "#ffffff" },
});
console.log("wrote public/images/payment-qr.png");
