import {
  BlocksFeature,
  EXPERIMENTAL_TableFeature,
  FixedToolbarFeature,
  TextStateFeature,
  lexicalEditor,
} from "@payloadcms/richtext-lexical";

import { BLOG_CONTENT_BLOCKS } from "./blocks";
import { BlogEditorToolsFeature } from "./feature.server";

/** Shared full-featured rich-text configuration for journal and product stories. */
export function richContentEditor(placeholder: string) {
  return lexicalEditor({
    admin: { placeholder },
    features: ({ defaultFeatures }) => [
      ...defaultFeatures,
      FixedToolbarFeature(),
      EXPERIMENTAL_TableFeature(),
      BlocksFeature({ blocks: BLOG_CONTENT_BLOCKS }),
      TextStateFeature({
        state: {
          fontSize: {
            small: { label: "Small text", css: { "font-size": "0.875rem" } },
            body: { label: "Body text", css: { "font-size": "1rem" } },
            large: { label: "Large text", css: { "font-size": "1.25rem" } },
            display: { label: "Display text", css: { "font-size": "1.75rem" } },
          },
          fontWeight: {
            regular: { label: "Regular weight", css: { "font-weight": "400" } },
            medium: { label: "Medium weight", css: { "font-weight": "500" } },
            bold: { label: "Bold weight", css: { "font-weight": "700" } },
          },
          textColor: {
            ink: { label: "Ink", css: { color: "#191816" } },
            muted: { label: "Muted", css: { color: "#706c64" } },
            terracotta: { label: "Terracotta", css: { color: "#a83d1e" } },
            forest: { label: "Forest", css: { color: "#315c48" } },
            navy: { label: "Navy", css: { color: "#34445d" } },
          },
          highlight: {
            none: { label: "No highlight", css: { "background-color": "transparent" } },
            cream: { label: "Cream highlight", css: { "background-color": "#f2eadc" } },
            rose: { label: "Rose highlight", css: { "background-color": "#f7e5df" } },
            sage: { label: "Sage highlight", css: { "background-color": "#e3ebe5" } },
          },
        },
      }),
      BlogEditorToolsFeature(),
    ],
  });
}
