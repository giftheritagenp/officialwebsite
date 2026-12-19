import type { Block, Field } from "payload";

const spacingFields = (): Field[] => [
  {
    name: "spacingBefore",
    type: "select",
    label: "Space before",
    defaultValue: "small",
    options: [
      { label: "None", value: "none" },
      { label: "Small · 12px", value: "small" },
      { label: "Medium · 24px", value: "medium" },
      { label: "Large · 40px", value: "large" },
    ],
  },
  {
    name: "spacingAfter",
    type: "select",
    label: "Space after",
    defaultValue: "small",
    options: [
      { label: "None", value: "none" },
      { label: "Small · 12px", value: "small" },
      { label: "Medium · 24px", value: "medium" },
      { label: "Large · 40px", value: "large" },
    ],
  },
  {
    name: "innerPadding",
    type: "select",
    label: "Inner padding",
    defaultValue: "none",
    options: [
      { label: "None", value: "none" },
      { label: "Compact · 8px", value: "small" },
      { label: "Comfortable · 16px", value: "medium" },
      { label: "Spacious · 24px", value: "large" },
    ],
  },
];

const imageAlignmentField: Field = {
  name: "alignment",
  type: "select",
  defaultValue: "center",
  options: [
    { label: "Left", value: "left" },
    { label: "Center", value: "center" },
    { label: "Right", value: "right" },
  ],
};

const imageWidthField: Field = {
  name: "width",
  type: "select",
  defaultValue: "wide",
  options: [
    { label: "Narrow · 60%", value: "narrow" },
    { label: "Medium · 80%", value: "medium" },
    { label: "Wide · 92%", value: "wide" },
    { label: "Full width · 100%", value: "full" },
  ],
};

export const BLOG_CONTENT_BLOCKS: Block[] = [
  {
    slug: "blogImage",
    labels: { singular: "Image", plural: "Images" },
    fields: [
      { name: "image", type: "upload", relationTo: "media", required: true, label: "Choose or upload an image" },
      { name: "alt", type: "text", required: true, label: "Alternative text" },
      { name: "caption", type: "text" },
      imageAlignmentField,
      imageWidthField,
      {
        name: "aspectRatio",
        type: "select",
        defaultValue: "auto",
        label: "Crop / aspect ratio",
        options: [
          { label: "Original proportions", value: "auto" },
          { label: "Landscape · 16:9", value: "landscape" },
          { label: "Square · 1:1", value: "square" },
          { label: "Portrait · 4:5", value: "portrait" },
        ],
      },
      {
        name: "cropPosition",
        type: "select",
        defaultValue: "center",
        label: "Crop focus",
        options: [
          { label: "Center", value: "center" },
          { label: "Top", value: "top" },
          { label: "Bottom", value: "bottom" },
          { label: "Left", value: "left" },
          { label: "Right", value: "right" },
        ],
      },
      ...spacingFields(),
    ],
  },
  {
    slug: "blogGallery",
    labels: { singular: "Gallery", plural: "Galleries" },
    fields: [
      {
        name: "images",
        type: "array",
        minRows: 2,
        labels: { singular: "Gallery image", plural: "Gallery images" },
        fields: [
          { name: "image", type: "upload", relationTo: "media", required: true },
          { name: "alt", type: "text", required: true },
          { name: "caption", type: "text" },
        ],
      },
      {
        name: "desktopColumns",
        type: "select",
        defaultValue: "3",
        label: "Desktop columns",
        options: [
          { label: "2 columns", value: "2" },
          { label: "3 columns", value: "3" },
          { label: "4 columns", value: "4" },
        ],
      },
      {
        name: "mobileColumns",
        type: "select",
        defaultValue: "1",
        label: "Phone columns",
        options: [
          { label: "1 column", value: "1" },
          { label: "2 columns", value: "2" },
        ],
      },
      {
        name: "imageFit",
        type: "select",
        defaultValue: "cover",
        label: "Image crop",
        options: [
          { label: "Cover / crop", value: "cover" },
          { label: "Contain / no crop", value: "contain" },
        ],
      },
      ...spacingFields(),
    ],
  },
  {
    slug: "blogButton",
    labels: { singular: "Button", plural: "Buttons" },
    fields: [
      { name: "label", type: "text", required: true, defaultValue: "Read more" },
      {
        name: "url",
        type: "text",
        required: true,
        label: "Link URL",
        admin: { description: "Use a site path such as /shop or a full https:// link." },
        validate: (value: unknown) => {
          if (typeof value !== "string") return "Enter a valid link.";
          if (value.startsWith("/") && !value.startsWith("//")) return true;
          try {
            return new URL(value).protocol === "https:" || "Use a site path or a secure https:// URL.";
          } catch {
            return "Use a site path or a secure https:// URL.";
          }
        },
      },
      {
        name: "style",
        type: "select",
        defaultValue: "solid",
        options: [
          { label: "Solid", value: "solid" },
          { label: "Outline", value: "outline" },
          { label: "Text link", value: "text" },
        ],
      },
      { ...imageAlignmentField, name: "alignment", label: "Button alignment" },
      { name: "openInNewTab", type: "checkbox", defaultValue: false },
      ...spacingFields(),
    ],
  },
  {
    slug: "blogColumns",
    labels: { singular: "Columns", plural: "Column layouts" },
    fields: [
      {
        name: "layout",
        type: "select",
        defaultValue: "equal",
        label: "Column proportions",
        options: [
          { label: "Equal · 50 / 50", value: "equal" },
          { label: "Wide left · 60 / 40", value: "wideLeft" },
          { label: "Wide right · 40 / 60", value: "wideRight" },
        ],
      },
      {
        name: "phoneLayout",
        type: "select",
        defaultValue: "stack",
        label: "Phone layout",
        options: [
          { label: "Stack vertically", value: "stack" },
          { label: "Keep two columns", value: "columns" },
        ],
      },
      { name: "gap", type: "select", defaultValue: "medium", options: ["small", "medium", "large"] },
      {
        name: "leftColumn",
        type: "group",
        label: "Left column",
        fields: [
          { name: "heading", type: "text" },
          { name: "content", type: "textarea", label: "Text" },
        ],
      },
      {
        name: "rightColumn",
        type: "group",
        label: "Right column",
        fields: [
          { name: "heading", type: "text" },
          { name: "content", type: "textarea", label: "Text" },
        ],
      },
      ...spacingFields(),
    ],
  },
  {
    slug: "blogMediaText",
    labels: { singular: "Media & text", plural: "Media & text" },
    fields: [
      { name: "image", type: "upload", relationTo: "media", required: true },
      { name: "alt", type: "text", required: true },
      { name: "heading", type: "text" },
      { name: "content", type: "textarea", required: true, label: "Text" },
      {
        name: "mediaSide",
        type: "select",
        defaultValue: "left",
        options: [
          { label: "Media left", value: "left" },
          { label: "Media right", value: "right" },
        ],
      },
      {
        name: "phoneLayout",
        type: "select",
        defaultValue: "stack",
        label: "Phone layout",
        options: [
          { label: "Stack vertically", value: "stack" },
          { label: "Media first", value: "mediaFirst" },
          { label: "Text first", value: "textFirst" },
        ],
      },
      ...spacingFields(),
    ],
  },
  {
    slug: "blogSpacer",
    labels: { singular: "Spacer", plural: "Spacers" },
    fields: [
      {
        name: "height",
        type: "select",
        defaultValue: "medium",
        options: [
          { label: "Small · 16px", value: "small" },
          { label: "Medium · 32px", value: "medium" },
          { label: "Large · 56px", value: "large" },
          { label: "Extra large · 88px", value: "xlarge" },
        ],
      },
      {
        name: "phoneHeight",
        type: "select",
        defaultValue: "small",
        label: "Phone spacing",
        options: [
          { label: "Small", value: "small" },
          { label: "Medium", value: "medium" },
          { label: "Large", value: "large" },
        ],
      },
    ],
  },
  {
    slug: "blogSeparator",
    labels: { singular: "Separator", plural: "Separators" },
    fields: [
      {
        name: "style",
        type: "select",
        defaultValue: "solid",
        options: [
          { label: "Solid line", value: "solid" },
          { label: "Dotted line", value: "dotted" },
          { label: "Short accent", value: "accent" },
        ],
      },
      ...spacingFields(),
    ],
  },
  {
    slug: "blogEmbed",
    labels: { singular: "Embed", plural: "Embeds" },
    fields: [
      {
        name: "url",
        type: "text",
        required: true,
        label: "YouTube or Vimeo URL",
        admin: { description: "Only YouTube and Vimeo links are supported; scripts and arbitrary embed code are never executed." },
        validate: (value: unknown) => {
          if (typeof value !== "string") return "Enter a YouTube or Vimeo URL.";
          try {
            const url = new URL(value);
            return ["youtube.com", "www.youtube.com", "youtu.be", "www.youtube-nocookie.com", "vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(url.hostname)
              || "Use a YouTube or Vimeo URL.";
          } catch {
            return "Use a full YouTube or Vimeo URL.";
          }
        },
      },
      { name: "caption", type: "text" },
      {
        name: "aspectRatio",
        type: "select",
        defaultValue: "16:9",
        options: [
          { label: "Widescreen · 16:9", value: "16:9" },
          { label: "Classic · 4:3", value: "4:3" },
          { label: "Vertical · 9:16", value: "9:16" },
        ],
      },
      ...spacingFields(),
    ],
  },
];
