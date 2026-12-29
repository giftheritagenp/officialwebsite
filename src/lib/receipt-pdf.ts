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

type GlyphFont = {
  hasGlyphForCodePoint(codePoint: number): boolean;
};

type ReceiptFont = {
  pdf: PDFFont;
  glyphs: GlyphFont;
};

type ReceiptFonts = {
  regular: ReceiptFont;
  bold: ReceiptFont;
  fallback: ReceiptFont;
};

const fontBytesPromises = new Map<string, Promise<Uint8Array>>();

function fontBytes(filename: string): Promise<Uint8Array> {
  const existing = fontBytesPromises.get(filename);
  if (existing) return existing;
  const promise = readFile(path.join(process.cwd(), "public/fonts", filename)).catch((error) => {
    fontBytesPromises.delete(filename);
    throw error;
  });
  fontBytesPromises.set(filename, promise);
  return promise;
}

function supportsText(font: ReceiptFont, value: string) {
  for (const character of String(value)) {
    const codePoint = character.codePointAt(0);
    if (codePoint !== undefined && !font.glyphs.hasGlyphForCodePoint(codePoint)) return false;
  }
  return true;
}

/** Geist Mono is the receipt face; Noto is only a fallback for other scripts. */
function selectFont(fonts: ReceiptFonts, value: string, bold = false): ReceiptFont {
  const primary = bold ? fonts.bold : fonts.regular;
  if (supportsText(primary, value)) return primary;
  if (supportsText(fonts.fallback, value)) return fonts.fallback;
  return primary;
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
    private readonly fonts: ReceiptFonts,
  ) {
    this.page = this.addPage(false);
  }

  private fontFor(value: string, bold = false) {
    return selectFont(this.fonts, value, bold).pdf;
  }

  private addPage(continuation: boolean) {
    const page = this.document.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    this.page = page;
    this.y = PAGE_HEIGHT - MARGIN;
    if (continuation) {
      page.drawText("Order receipt · continued", {
        x: MARGIN, y: this.y - 10, size: 9, font: this.fontFor("Order receipt · continued"), color: MUTED,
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
      bold?: boolean;
    } = {},
  ) {
    const size = options.size ?? 10;
    const lineHeight = size * 1.4;
    const maxWidth = options.maxWidth ?? CONTENT_WIDTH - (options.indent ?? 0);
    const font = this.fontFor(value, options.bold);
    const lines = wrapText(value, font, size, maxWidth);
    for (const line of lines) {
      this.ensureSpace(lineHeight);
      this.page.drawText(line, {
        x: MARGIN + (options.indent ?? 0),
        y: this.y - size,
        size,
        font,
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
    const descriptionFont = this.fontFor(description);
    const detailFont = this.fontFor(detail);
    const amountFont = this.fontFor(amount);
    const descriptionLines = wrapText(description, descriptionFont, 10, CONTENT_WIDTH - 112);
    const height = descriptionLines.length * 14 + 15;
    this.ensureSpace(height);
    const firstBaseline = this.y - 10;

    descriptionLines.forEach((line, index) => {
      this.page.drawText(line, {
        x: MARGIN,
        y: firstBaseline - index * 14,
        size: 10,
        font: descriptionFont,
        color: INK,
      });
    });
    this.page.drawText(detail, {
      x: MARGIN,
      y: firstBaseline - descriptionLines.length * 14,
      size: 8.5,
      font: detailFont,
      color: MUTED,
    });
    this.page.drawText(amount, {
      x: PAGE_WIDTH - MARGIN - amountFont.widthOfTextAtSize(amount, 10),
      y: firstBaseline,
      size: 10,
      font: amountFont,
      color: INK,
    });
    this.y -= height;
  }

  total(label: string, value: string, strong = false) {
    const size = strong ? 12 : 10;
    const height = strong ? 25 : 18;
    const labelFont = this.fontFor(label, strong);
    const valueFont = this.fontFor(value, strong);
    this.ensureSpace(height);
    if (strong) this.rule();
    const baseline = this.y - size;
    this.page.drawText(label, { x: MARGIN, y: baseline, size, font: labelFont, color: strong ? INK : MUTED });
    this.page.drawText(value, {
      x: PAGE_WIDTH - MARGIN - valueFont.widthOfTextAtSize(value, size),
      y: baseline,
      size,
      font: valueFont,
      color: INK,
    });
    this.y -= height;
  }
}

/** Generate a PDF from the saved order snapshot, never from browser cart data. */
export async function createReceiptPdf(receipt: OrderReceipt): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const [regularBytes, boldBytes, fallbackBytes] = await Promise.all([
    fontBytes("GeistMono-Regular.ttf"),
    fontBytes("GeistMono-Bold.ttf"),
    fontBytes("NotoSansDevanagari.ttf"),
  ]);
  const regularPdf = await document.embedFont(regularBytes, { subset: true });
  const boldPdf = await document.embedFont(boldBytes, { subset: true });
  const fallbackPdf = await document.embedFont(fallbackBytes, { subset: true });
  const fonts: ReceiptFonts = {
    regular: { pdf: regularPdf, glyphs: fontkit.create(regularBytes) },
    bold: { pdf: boldPdf, glyphs: fontkit.create(boldBytes) },
    fallback: { pdf: fallbackPdf, glyphs: fontkit.create(fallbackBytes) },
  };
  document.setTitle(`Order receipt ${receipt.orderNumber}`);
  document.setAuthor(brand.name);
  document.setSubject(`Order ${receipt.orderNumber}`);
  document.setCreator(brand.name);

  const layout = new ReceiptLayout(document, fonts);
  layout.text(brand.name.toUpperCase(), { size: 10, color: RUST, after: 5, bold: true });
  layout.text("Order receipt", { size: 27, after: 5, bold: true });
  layout.text(`Order ${receipt.orderNumber}`, { size: 11, after: 2, bold: true });
  layout.text(`Order date: ${receipt.orderDate}`, { size: 10, color: MUTED, after: 12 });
  layout.rule();

  layout.text("Items", { size: 11, color: RUST, after: 8, bold: true });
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

  layout.text("Delivery details", { size: 11, color: RUST, after: 8, bold: true });
  layout.text(receipt.customerName, { size: 11, after: 3, bold: true });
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

  layout.text("Payment & delivery", { size: 11, color: RUST, after: 8, bold: true });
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
      font: fonts.regular.pdf,
      color: MUTED,
    });
  });

  return document.save();
}
