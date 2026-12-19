"use client";

import { createClientFeature } from "@payloadcms/richtext-lexical/client";
import { BlogEditorTools } from "./BlogEditorTools";

export const BlogEditorToolsFeatureClient = createClientFeature({
  plugins: [{ Component: BlogEditorTools, position: "aboveContainer" }],
});
