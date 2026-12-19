import { createServerFeature } from "@payloadcms/richtext-lexical";

export const BlogEditorToolsFeature = createServerFeature({
  feature: {
    ClientFeature: "/fields/blog-editor/feature.client#BlogEditorToolsFeatureClient",
  },
  key: "blogEditorTools",
});
