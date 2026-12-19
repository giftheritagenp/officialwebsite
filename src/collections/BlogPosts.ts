import type { CollectionConfig } from "payload";

import { richContentEditor } from "@/fields/blog-editor/editor";
import { seoFields } from "@/fields/seo";
import { createSlugChangeRedirect } from "@/lib/redirects/slug-change";
import { revalidateStorefront } from "@/lib/revalidate";

/** Each journal article has its own editable content and SEO, including the
 * three existing articles (imported once by /api/seed without overwriting edits). */
export const BlogPosts: CollectionConfig = {
  slug: "blog-posts",
  labels: { singular: "Blog post", plural: "Blog posts" },
  admin: {
    useAsTitle: "title",
    group: "Storefront",
    defaultColumns: ["title", "slug", "status", "publishedAt", "updatedAt"],
    description: "Edit journal articles and the search/social metadata for each /journal/... page.",
  },
  access: {
    read: ({ req }) => Boolean(req.user) || { status: { equals: "published" } },
  },
  fields: [
    { name: "title", type: "text", label: "Post title", required: true },
    {
      name: "slug", type: "text", label: "URL slug", required: true, unique: true, index: true,
      validate: (value: unknown) => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
        || "Use lowercase letters, numbers and hyphens (no spaces or slashes).",
    },
    {
      type: "row", fields: [
        { name: "status", type: "select", required: true, defaultValue: "draft", options: ["draft", "published"] },
        { name: "publishedAt", type: "date", label: "Publication date", admin: { date: { pickerAppearance: "dayOnly" } } },
      ],
    },
    {
      type: "row", fields: [
        { name: "category", type: "text", defaultValue: "Journal" },
        { name: "readTime", type: "text", label: "Reading time", admin: { placeholder: "5 min" } },
      ],
    },
    {
      name: "body",
      type: "richText",
      label: "Article body",
      admin: {
        description: "Build a responsive article from paragraphs, H1–H6 headings, lists, quotes, images, galleries, tables, buttons, columns, media/text, embeds, spacers and separators. Type / to insert a block.",
      },
      editor: richContentEditor("Start with a paragraph, or type / to add a content block…"),
    },
    {
      name: "conceptImage", type: "checkbox", label: "Featured image is an illustrative concept", defaultValue: false,
      admin: { description: "Display the illustrative-concept badge until a real photo replaces it." },
    },
    { name: "meta", type: "group", label: "On-page SEO", fields: seoFields("Visible lead and journal-card summary; used as the meta-description fallback.") },
  ],
  hooks: {
    afterChange: [
      async ({ doc, previousDoc, req }) => {
        if (previousDoc?.status === "published" && doc.status === "published") {
          await createSlugChangeRedirect({
            payload: req.payload,
            previousSlug: previousDoc.slug,
            nextSlug: doc.slug,
            prefix: "/journal",
            category: "journal",
          });
        }
        return doc;
      },
      () => revalidateStorefront(),
    ],
    afterDelete: [() => revalidateStorefront()],
  },
};
