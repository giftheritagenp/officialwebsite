import React from "react";

/**
 * Renders an admin-supplied HTML fragment.
 *
 * `display: contents` means the wrapper is not a box: the injected markup lays
 * out exactly as if it had been written into the parent element by hand.
 */
export function RawSnippet({ html, id }: { html: string; id: string }) {
  if (!html.trim()) return null;
  return (
    <div
      id={id}
      data-cms-snippet={id}
      style={{ display: "contents" }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/* -------------------------------------------------------------------------
 * Head snippets are parsed into real elements rather than dumped inside a
 * wrapper, because a <div> in <head> would force the browser to close the head
 * early. Only tags that are legal in <head> are rendered there.
 * ---------------------------------------------------------------------- */

type ParsedTag = {
  tag: string;
  attributes: Record<string, string>;
  inner: string;
};

const VOID_TAGS = new Set(["meta", "link", "base"]);
const RAW_TAGS = new Set(["script", "style"]);
const WRAPPED_TAGS = new Set(["noscript", "title"]);

function parseAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const pattern = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(source))) {
    const [, name, doubleQuoted, singleQuoted, bare] = match;
    const value = doubleQuoted ?? singleQuoted ?? bare ?? "";
    if (name === "key" || name === "ref" || name === "dangerouslySetInnerHTML") continue;
    attributes[name] = value;
  }
  return attributes;
}

export function parseHeadSnippet(html: string): ParsedTag[] {
  const tags: ParsedTag[] = [];
  const pattern =
    /<(script|style|noscript|title)(\s[^>]*)?>([\s\S]*?)<\/\1>|<(meta|link|base)(\s[^>]*?)\/?>/gi;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html))) {
    if (match[1]) {
      const tag = match[1].toLowerCase();
      tags.push({ tag, attributes: parseAttributes(match[2] ?? ""), inner: match[3] ?? "" });
    } else if (match[4]) {
      tags.push({ tag: match[4].toLowerCase(), attributes: parseAttributes(match[5] ?? ""), inner: "" });
    }
  }
  return tags;
}

/** Emits the admin's head block between <head> and </head>. */
export function HeadSnippet({ html }: { html: string }) {
  if (!html.trim()) return null;
  const tags = parseHeadSnippet(html);
  return (
    <>
      {tags.map((tag, index) => {
        const key = `snippet-${index}`;
        if (VOID_TAGS.has(tag.tag)) {
          return React.createElement(tag.tag, { key, ...tag.attributes });
        }
        if (RAW_TAGS.has(tag.tag)) {
          return React.createElement(tag.tag, {
            key,
            ...tag.attributes,
            dangerouslySetInnerHTML: { __html: tag.inner },
          });
        }
        if (WRAPPED_TAGS.has(tag.tag)) {
          return React.createElement(
            tag.tag,
            { key, ...tag.attributes },
            tag.tag === "noscript"
              ? React.createElement("span", {
                  style: { display: "contents" },
                  dangerouslySetInnerHTML: { __html: tag.inner },
                })
              : tag.inner,
          );
        }
        return null;
      })}
    </>
  );
}
