import type { CollectionConfig } from "payload";

import { richContentEditor } from "@/fields/blog-editor/editor";
import { seoFields } from "@/fields/seo";
import { createSlugChangeRedirect } from "@/lib/redirects/slug-change";
import { revalidateStorefront } from "@/lib/revalidate";

/**
 * The product record the admin works in, split into the seven sections the
 * brief asks for plus the bestseller flag that drives the homepage grid.
 */
export const Products: CollectionConfig = {
  slug: "products",
  admin: {
    useAsTitle: "title",
    group: "Catalogue",
    defaultColumns: ["title", "sku", "featuredBestSeller", "updatedAt"],
    description: "Everything sold in the storefront, with pricing, stock and gifting metadata.",
  },
  access: { read: () => true },
  fields: [
    // ---------- 1. meta ----------
    {
      type: "tabs",
      tabs: [
        {
          label: "Overview",
          fields: [
            {
              type: "row",
              fields: [
                { name: "title", type: "text", required: true, label: "Product name" },
                { name: "sku", type: "text", required: true, unique: true, index: true, label: "SKU" },
              ],
            },
            {
              name: "meta",
              type: "group",
              label: "1 · Meta, slug & on-page SEO",
              fields: [
                { name: "slug", type: "text", required: true, unique: true, index: true },
                ...seoFields("Short on-page summary; used as the meta-description fallback. Product cards keep their existing compact design."),
              ],
            },
            {
              name: "story",
              type: "group",
              label: "2 · Story & media",
              fields: [
                {
                  name: "description",
                  type: "richText",
                  label: "Product story",
                  admin: {
                    description: "Build the product description with headings, lists, quotes, images, galleries, tables, buttons, columns, media/text, embeds and spacing controls.",
                  },
                  editor: richContentEditor("Write the product story, or type / to insert a content block…"),
                },
                {
                  name: "gallery",
                  type: "array",
                  label: "Photos & video",
                  fields: [
                    {
                      name: "image", type: "upload", relationTo: "media", label: "Uploaded photo or video",
                      admin: { description: "Choose an original file from Media. Uploaded videos play directly on the product page without transcoding." },
                    },
                    {
                      name: "videoUrl", type: "text", label: "External video URL (optional)",
                      admin: { description: "External hosts may compress videos. Upload to Media and select it above for original-file playback on this site." },
                    },
                  ],
                },
              ],
            },
            {
              name: "pricing",
              type: "group",
              label: "3 · Pricing & stock",
              fields: [
                {
                  name: "price", type: "number", required: true, min: 0, label: "Base price (Rs)",
                  admin: {
                    description:
                      "The price for one-size products, and for any variant whose own price is left empty.",
                  },
                },
                { name: "compareAtPrice", type: "number", min: 0, label: "Compare-at price" },
                { name: "stock", type: "number", defaultValue: 0, min: 0 },
                { name: "lowStockThreshold", type: "number", defaultValue: 5, min: 0 },
              ],
            },
            {
              name: "variants",
              type: "array",
              label: "4 · Variants & per-size prices",
              labels: { singular: "Variant", plural: "Variants" },
              admin: {
                description:
                  "Each row is one size or option shown on the product page. Put a price in a row to sell that size at its own price — leave it empty to use the base price above. The product page then reads “From …” and the bag, order and receipt use the size's price.",
                initCollapsed: false,
              },
              fields: [
                {
                  name: "name", type: "text", required: true, label: "Size / variant name",
                  admin: { description: "The label customers pick, e.g. Small, Medium, Large, 250 g." },
                },
                { name: "sku", type: "text", label: "Variant SKU" },
                {
                  name: "price", type: "number", min: 0, label: "Price for this variant (Rs)",
                  admin: {
                    description:
                      "Charged instead of the base price for this size. Leave empty to inherit the base price.",
                  },
                },
                {
                  name: "stock", type: "number", defaultValue: 0, min: 0, label: "Stock (reference)",
                  admin: {
                    description:
                      "Recorded per size for your own tracking. Checkout still sells against the product's stock field.",
                  },
                },
              ],
            },
            {
              name: "dimensions",
              type: "group",
              label: "5 · Size & weight",
              fields: [
                { name: "length", type: "number" },
                { name: "width", type: "number" },
                { name: "height", type: "number" },
                { name: "weight", type: "number" },
                {
                  name: "unit",
                  type: "select",
                  defaultValue: "cm",
                  options: [
                    { label: "Centimetres", value: "cm" },
                    { label: "Inches", value: "in" },
                  ],
                },
              ],
            },
            {
              name: "manufacturer",
              type: "group",
              label: "6 · Manufacturer",
              fields: [
                { name: "name", type: "text" },
                { name: "country", type: "text" },
                { name: "contact", type: "text" },
                { name: "address", type: "textarea" },
              ],
            },
          ],
        },
        {
          label: "Gifting",
          fields: [
            // ---------- 7. occasion & collection ----------
            {
              name: "occasion",
              type: "relationship",
              relationTo: "occasions",
              label: "7 · Occasion",
              admin: { description: "This product appears under the selected occasion on the public Occasions page." },
            },
            {
              name: "collections",
              type: "relationship",
              relationTo: "product-collections",
              hasMany: true,
              label: "7 · Collections",
              admin: { description: "Choose every collection section where this product should appear on the public Collection page." },
            },
            // ---------- 8. bestseller flag ----------
            {
              name: "featuredBestSeller",
              type: "checkbox",
              label: "8 · Show in “Bestsellers”",
              defaultValue: false,
              admin: {
                description:
                  "The homepage shows up to eight products with this checked (newest first).",
              },
            },
          ],
        },
      ],
    },
  ],
  hooks: {
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        await createSlugChangeRedirect({
          payload: req.payload,
          previousSlug: previousDoc?.meta?.slug,
          nextSlug: doc.meta?.slug,
          prefix: "/shop",
          category: "product",
        });
        return doc;
      },
      () => revalidateStorefront(),
    ],
    afterDelete: [() => revalidateStorefront()],
  },
};
