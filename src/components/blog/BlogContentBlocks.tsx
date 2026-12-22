import Image from "next/image";
import Link from "next/link";
import type { JSXConvertersFunction } from "@payloadcms/richtext-lexical/react";
import type { CSSProperties } from "react";

import styles from "./BlogContentBlocks.module.css";

type Fields = Record<string, unknown>;
type Media = { alt?: string; height?: number; url?: string; width?: number };

type BlockNode = { fields?: Fields };

const stringValue = (value: unknown, fallback = "") => typeof value === "string" ? value : fallback;
const record = (value: unknown): Fields => value && typeof value === "object" ? value as Fields : {};
const mediaValue = (value: unknown): Media | null => {
  const media = record(value);
  return typeof media.url === "string" ? media as Media : null;
};
const spacing = (fields: Fields) => {
  const value = (key: "spacingBefore" | "spacingAfter") => ({
    none: "0", small: "0.75rem", medium: "1.5rem", large: "2.5rem",
  }[stringValue(fields[key], "small")] ?? "0.75rem");
  const padding = { none: "0", small: "0.5rem", medium: "1rem", large: "1.5rem" }[stringValue(fields.innerPadding, "none")] ?? "0";
  return { marginTop: value("spacingBefore"), marginBottom: value("spacingAfter"), padding, boxSizing: "border-box" as const };
};
const imageAlignment = (fields: Fields) => {
  const width = { narrow: "60%", medium: "80%", wide: "92%", full: "100%" }[stringValue(fields.width, "wide")] ?? "92%";
  const alignment = stringValue(fields.alignment, "center");
  return {
    width,
    marginInline: alignment === "left" ? "0 auto" : alignment === "right" ? "auto 0" : "auto",
  };
};
const paragraphs = (value: unknown) => stringValue(value).split(/\n+/).filter(Boolean);

function BlogImageBlock({ node }: { node: BlockNode }) {
  const fields = node.fields ?? {};
  const image = mediaValue(fields.image);
  if (!image) return null;
  const ratio = { landscape: "16 / 9", square: "1 / 1", portrait: "4 / 5" }[stringValue(fields.aspectRatio)] ?? "auto";
  const crop = stringValue(fields.cropPosition, "center");
  return (
    <figure className={styles.imageBlock} style={{ ...spacing(fields), ...imageAlignment(fields) }}>
      <div className={styles.imageFrame} style={{ aspectRatio: ratio }}>
        <Image
          src={image.url!}
          alt={stringValue(fields.alt, image.alt ?? "")}
          width={image.width || 1200}
          height={image.height || 800}
          sizes="(max-width: 760px) 100vw, 80vw"
          unoptimized
          style={{ objectFit: ratio === "auto" ? "contain" : "cover", objectPosition: crop }}
        />
      </div>
      {stringValue(fields.caption) && <figcaption>{stringValue(fields.caption)}</figcaption>}
    </figure>
  );
}

function BlogGalleryBlock({ node }: { node: BlockNode }) {
  const fields = node.fields ?? {};
  const images = Array.isArray(fields.images) ? fields.images.map(record) : [];
  return (
    <div className={styles.gallery} style={{
      ...spacing(fields),
      "--gallery-columns": stringValue(fields.desktopColumns, "3"),
      "--gallery-phone-columns": stringValue(fields.mobileColumns, "1"),
    } as CSSProperties}>
      {images.map((item, index) => {
        const image = mediaValue(item.image);
        if (!image) return null;
        return (
          <figure key={`${image.url}-${index}`}>
            <div className={styles.galleryImage}>
              <Image src={image.url!} alt={stringValue(item.alt, image.alt ?? "")} width={image.width || 900} height={image.height || 900}
                sizes="(max-width: 760px) 50vw, 33vw" unoptimized style={{ objectFit: stringValue(fields.imageFit, "cover") as "cover" | "contain" }} />
            </div>
            {stringValue(item.caption) && <figcaption>{stringValue(item.caption)}</figcaption>}
          </figure>
        );
      })}
    </div>
  );
}

function BlogButtonBlock({ node }: { node: BlockNode }) {
  const fields = node.fields ?? {};
  const url = stringValue(fields.url);
  if (!url.startsWith("/") && !url.startsWith("https://")) return null;
  const external = url.startsWith("https://");
  const variant = stringValue(fields.style, "solid");
  const newTab = fields.openInNewTab || external;
  // Internal pages navigate client-side; API files and other sites load normally.
  const Anchor = !newTab && url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/api/") ? Link : "a";
  return (
    <div className={`${styles.buttonWrap} ${styles[`align-${stringValue(fields.alignment, "center")}`]}`} style={spacing(fields)}>
      <Anchor className={`${styles.button} ${styles[`button-${variant}`]}`} href={url}
        target={newTab ? "_blank" : undefined}
        rel={newTab ? "noopener noreferrer" : undefined}>
        {stringValue(fields.label, "Read more")} <span aria-hidden="true">↗</span>
      </Anchor>
    </div>
  );
}

function BlogColumnsBlock({ node }: { node: BlockNode }) {
  const fields = node.fields ?? {};
  const left = record(fields.leftColumn);
  const right = record(fields.rightColumn);
  return (
    <div className={`${styles.columns} ${styles[`columns-${stringValue(fields.layout, "equal")}`]} ${styles[`phone-${stringValue(fields.phoneLayout, "stack")}`]} ${styles[`gap-${stringValue(fields.gap, "medium")}`]}`} style={spacing(fields)}>
      {[left, right].map((column, index) => (
        <div className={styles.column} key={index}>
          {stringValue(column.heading) && <h3>{stringValue(column.heading)}</h3>}
          {paragraphs(column.content).map((text, paragraphIndex) => <p key={paragraphIndex}>{text}</p>)}
        </div>
      ))}
    </div>
  );
}

function BlogMediaTextBlock({ node }: { node: BlockNode }) {
  const fields = node.fields ?? {};
  const image = mediaValue(fields.image);
  if (!image) return null;
  const media = (
    <Image src={image.url!} alt={stringValue(fields.alt, image.alt ?? "")} width={image.width || 1200} height={image.height || 900}
      sizes="(max-width: 760px) 100vw, 45vw" unoptimized />
  );
  return (
    <section className={`${styles.mediaText} ${styles[`media-${stringValue(fields.mediaSide, "left")}`]} ${styles[`media-phone-${stringValue(fields.phoneLayout, "stack")}`]}`} style={spacing(fields)}>
      <div className={styles.mediaTextImage}>{media}</div>
      <div className={styles.mediaTextCopy}>
        {stringValue(fields.heading) && <h3>{stringValue(fields.heading)}</h3>}
        {paragraphs(fields.content).map((text, index) => <p key={index}>{text}</p>)}
      </div>
    </section>
  );
}

function BlogSpacerBlock({ node }: { node: BlockNode }) {
  const fields = node.fields ?? {};
  return <div aria-hidden="true" className={`${styles.spacer} ${styles[`spacer-${stringValue(fields.height, "medium")}`]} ${styles[`spacer-phone-${stringValue(fields.phoneHeight, "small")}`]}`} />;
}

function BlogSeparatorBlock({ node }: { node: BlockNode }) {
  return <hr className={`${styles.separator} ${styles[`separator-${stringValue(node.fields?.style, "solid")}`]}`} style={spacing(node.fields ?? {})} />;
}

function embedSource(value: unknown): string | null {
  try {
    const url = new URL(stringValue(value));
    if (["youtube.com", "www.youtube.com", "www.youtube-nocookie.com"].includes(url.hostname)) {
      const id = url.searchParams.get("v") || url.pathname.split("/").filter(Boolean).at(-1);
      return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (url.hostname === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0];
      return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (["vimeo.com", "www.vimeo.com", "player.vimeo.com"].includes(url.hostname)) {
      const id = url.pathname.split("/").filter(Boolean).at(-1);
      return id && /^\d{5,15}$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch { return null; }
  return null;
}

function BlogEmbedBlock({ node }: { node: BlockNode }) {
  const fields = node.fields ?? {};
  const src = embedSource(fields.url);
  if (!src) return null;
  return (
    <figure className={styles.embed} style={{ ...spacing(fields), "--embed-ratio": stringValue(fields.aspectRatio, "16:9").replace(":", " / ") } as CSSProperties}>
      <iframe src={src} title={stringValue(fields.caption, "Embedded video")} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; web-share" />
      {stringValue(fields.caption) && <figcaption>{stringValue(fields.caption)}</figcaption>}
    </figure>
  );
}

export const blogContentConverters: JSXConvertersFunction = ({ defaultConverters }) => ({
  ...defaultConverters,
  blocks: {
    ...defaultConverters.blocks,
    blogImage: ({ node }: { node: BlockNode }) => <BlogImageBlock node={node} />,
    blogGallery: ({ node }: { node: BlockNode }) => <BlogGalleryBlock node={node} />,
    blogButton: ({ node }: { node: BlockNode }) => <BlogButtonBlock node={node} />,
    blogColumns: ({ node }: { node: BlockNode }) => <BlogColumnsBlock node={node} />,
    blogMediaText: ({ node }: { node: BlockNode }) => <BlogMediaTextBlock node={node} />,
    blogSpacer: ({ node }: { node: BlockNode }) => <BlogSpacerBlock node={node} />,
    blogSeparator: ({ node }: { node: BlockNode }) => <BlogSeparatorBlock node={node} />,
    blogEmbed: ({ node }: { node: BlockNode }) => <BlogEmbedBlock node={node} />,
  },
});
