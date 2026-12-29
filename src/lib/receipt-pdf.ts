import { readFile } from "node:fs/promises";
import path from "node:path";

import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import { brand } from "@/data/home";
import { formatPrice } from "@/data/site";
import { receiptPaymentLabel, type OrderReceipt, type ReceiptItem } from "@/lib/receipts";

const PAGE_WIDTH = 595.28; // A4
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const BOTTOM = 48;

const INK = rgb(0.055, 0.055, 0.055);
const MUTED = rgb(0.36, 0.35, 0.33);
const RUST = rgb(0.784, 0.263, 0.11);
const RULE = rgb(0.78, 0.76, 0.72);

let fontBytesPromise: Promise<Uint8Array> | undefined;

function fontBytes() {
  fontBytesPromise ??= readFile(path.join(process.cwd(), "public/fonts/NotoSansDevanagari.ttf"));
  return fontBytesPromise;
}

/** Wrap by measured glyph width, including long addresses and unspaced words. */
function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const output: string[] = [];
  const paragraphs = String(text ?? "").replace(/\r/g, "").split("\n");

  for (const paragraph of paragraphs) {
    if (!paragraph) {
      output.push("");
      continue;
    }
    const words = paragraph.trim().split(/\s+/);
    let line = "";

    const pushLine = () => {
      if (line) output.push(line);
      line = "";
    };

    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
        line = candidate;
        continue;
      }
      pushLine();
      if (font.widthOfTextAtSize(word, size) <= maxWidth) {
        line = word;
        continue;
      }

      // A long URL or unspaced Nepali text still needs to remain inside the page.
      let chunk = "";
      for (const character of word) {
        if (chunk && font.widthOfTextAtSize(chunk + character, size) > maxWidth) {
          output.push(chunk);
          chunk = character;
        } else {
          chunk += character;
        }
      }
      line = chunk;
    }
    pushLine();
  }
  return output.length ? output : [""];
}

class ReceiptLayout {
  private page: PDFPage;
  private y = PAGE_HEIGHT - MARGIN;

  constructor(
    private readonly document: PDFDocument,
    private readonly font: PDFFont,
  ) {
    this.page = this.addPage(false);
  }

  private addPage(continuation: boolean) {
    const page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.page = page;
    this.y = PAGE_HEIGHT - MARGIN;
    if (continuation) {
      page.drawText("Order receipt · continued", {
        x: MARGIN, y: this.y - 10, size: 9, font: this.font, color: MUTED,
      });
      this.y -= 30;
    }
    return page;
  }

  private ensureSpace(height: number) {
    if (this.y - height < BOTTOM) this.addPage(true);
  }

  text(
    value: string,
    options: {
      size?: number;
      color?: ReturnType<typeof rgb>;
      after?: number;
      indent?: number;
      maxWidth?: number;
    } = {},
  ) {
    const size = options.size ?? 10;
    const lineHeight = size * 1.4;
    const maxWidth = options.maxWidth ?? CONTENT_WIDTH - (options.indent ?? 0);
    const lines = wrapText(value, this.font, size, maxWidth);
    for (const line of lines) {
      this.ensureSpace(lineHeight);
      this.page.drawText(line, {
        x: MARGIN + (options.indent ?? 0),
        y: this.y - size,
        size,
        font: this.font,
        color: options.color ?? INK,
      });
      this.y -= lineHeight;
    }
    this.y -= options.after ?? 0;
  }

  gap(height: number) {
    this.ensureSpace(height);
    this.y -= height;
  }

  rule() {
    this.ensureSpace(12);
    this.page.drawLine({
      start: { x: MARGIN, y: this.y - 4 },
      end: { x: PAGE_WIDTH - MARGIN, y: this.y - 4 },
      thickness: 0.7,
      color: RULE,
    });
    this.y -= 14;
  }

  item(item: ReceiptItem) {
    const amount = formatPrice(item.price * item.quantity);
    const description = `${item.title}${item.variant ? ` · ${item.variant}` : ""}`;
    const detail = `Qty ${item.quantity} × ${formatPrice(item.price)}`;
    const descriptionLines = wrapText(description, this.font, 10, CONTENT_WIDTH - 112);
    const height = descriptionLines.length * 14 + 15;
    this.ensureSpace(height);
    const firstBaseline = this.y - 10;

    descriptionLines.forEach((line, index) => {
      this.page.drawText(line, {
        x: MARGIN,
        y: firstBaseline - index * 14,
        size: 10,
        font: this.font,
        color: INK,
      });
    });
    this.page.drawText(detail, {
      x: MARGIN,
      y: firstBaseline - descriptionLines.length * 14,
      size: 8.5,
      font: this.font,
      color: MUTED,
    });
    this.page.drawText(amount, {
      x: PAGE_WIDTH - MARGIN - this.font.widthOfTextAtSize(amount, 10),
      y: firstBaseline,
      size: 10,
      font: this.font,
      color: INK,
    });
    this.y -= height;
  }

  total(label: string, value: string, strong = false) {
    const size = strong ? 12 : 10;
    const height = strong ? 25 : 18;
    this.ensureSpace(height);
    if (strong) this.rule();
    const baseline = this.y - size;
    this.page.drawText(label, { x: MARGIN, y: baseline, size, font: this.font, color: strong ? INK : MUTED });
    this.page.drawText(value, {
      x: PAGE_WIDTH - MARGIN - this.font.widthOfTextAtSize(value, size),
      y: baseline,
      size,
      font: this.font,
      color: INK,
    });
    this.y -= height;
  }
}

/** Generate a PDF from the saved order snapshot, never from browser cart data. */
export async function createReceiptPdf(receipt: OrderReceipt): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const font = await document.embedFont(await fontBytes(), { subset: true });
  document.setTitle(`Order receipt ${receipt.orderNumber}`);
  document.setAuthor(brand.name);
  document.setSubject(`Order ${receipt.orderNumber}`);
  document.setCreator(brand.name);

  const layout = new ReceiptLayout(document, font);
  layout.text(brand.name.toUpperCase(), { size: 10, color: RUST, after: 5 });
  layout.text("Order receipt", { size: 27, after: 5 });
  layout.text(`Order ${receipt.orderNumber}`, { size: 11, after: 2 });
  layout.text(`Order date: ${receipt.orderDate}`, { size: 10, color: MUTED, after: 12 });
  layout.rule();

  layout.text("Items", { size: 11, color: RUST, after: 8 });
  for (const item of receipt.items) layout.item(item);
  layout.gap(8);
  layout.rule();
  layout.total("Product price", formatPrice(receipt.subtotal));
  if (receipt.discountAmount > 0) {
    layout.total(`Discount${receipt.discountCode ? ` (${receipt.discountCode})` : ""}`, `− ${formatPrice(receipt.discountAmount)}`);
  }
  layout.total("Delivery charge", receipt.shipping === 0 ? "Free" : formatPrice(receipt.shipping));
  layout.total("Total amount", formatPrice(receipt.total), true);
  layout.gap(16);

  layout.text("Delivery details", { size: 11, color: RUST, after: 8 });
  layout.text(receipt.customerName, { size: 11, after: 3 });
  layout.text(receipt.address, { size: 10, after: 3 });
  layout.text([receipt.city, receipt.preferredDeliveryLocation].filter(Boolean).join(" · "), {
    size: 10, after: 3,
  });
  if (receipt.nearbyLandmark) layout.text(`Nearby landmark: ${receipt.nearbyLandmark}`, { size: 9, after: 3 });
  if (receipt.deliveryInstructions) {
    layout.text(`Delivery instructions: ${receipt.deliveryInstructions}`, { size: 9, after: 3 });
  }
  layout.text(`Email: ${receipt.customerEmail}  ·  Phone: ${receipt.phone}`, {
    size: 9, color: MUTED, after: 16,
  });

  layout.text("Payment & delivery", { size: 11, color: RUST, after: 8 });
  layout.text(`Payment method: ${receipt.paymentMethod === "cod" ? "Cash on delivery" : "Bank transfer"}`, {
    size: 10, after: 3,
  });
  layout.text(`Payment status: ${receiptPaymentLabel(receipt)}`, { size: 10, after: 3 });
  layout.text(`Order status: ${receipt.status}`, { size: 10, after: 3 });
  layout.text(`Estimated delivery: ${receipt.estimatedDelivery.from} – ${receipt.estimatedDelivery.to} (Nepal time)`, {
    size: 10, after: 12,
  });
  layout.text(
    "This is a record of your order, not a tax invoice. Bank transfers are checked by our team before dispatch.",
    { size: 8.5, color: MUTED, after: 12 },
  );
  layout.rule();
  layout.text(`${brand.email}  ·  ${brand.address}`, { size: 9, color: MUTED });

  const pages = document.getPages();
  pages.forEach((page, index) => {
    page.drawText(`${receipt.orderNumber}  ·  ${index + 1}/${pages.length}`, {
      x: MARGIN,
      y: 24,
      size: 8,
      font,
      color: MUTED,
    });
  });

  return document.save();
}
