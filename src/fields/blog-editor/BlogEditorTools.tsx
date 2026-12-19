"use client";

import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $isHeadingNode } from "@lexical/rich-text";
import { RichText } from "@payloadcms/richtext-lexical/react";
import {
  $getNodeByKey,
  $getRoot,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  REDO_COMMAND,
  UNDO_COMMAND,
  type EditorState,
  type SerializedEditorState,
} from "lexical";
import { useCallback, useEffect, useState } from "react";

import { blogContentConverters } from "@/components/blog/BlogContentBlocks";

import styles from "./BlogEditorTools.module.css";

type OutlineItem = { key: string; tag: string; text: string };
type Panel = "structure" | "preview" | null;

function outlineFromState(state: EditorState): OutlineItem[] {
  const blocks: OutlineItem[] = [];
  state.read(() => {
    for (const node of $getRoot().getChildren()) {
      const type = node.getType();
      const heading = $isHeadingNode(node) ? node.getTag() : null;
      const label = heading ?? ({
        paragraph: "P",
        list: "List",
        quote: "Quote",
        table: "Table",
        block: "Block",
        upload: "Image",
        horizontalrule: "Rule",
      }[type] ?? type.replace(/([a-z])([A-Z])/g, "$1 $2"));
      const content = node.getTextContent().trim().replace(/\\s+/g, " ");
      blocks.push({
        key: node.getKey(),
        tag: heading ?? label.toLowerCase(),
        text: content ? content.slice(0, 72) : label === "P" ? "Empty paragraph" : label,
      });
    }
  });
  return blocks;
}

export function BlogEditorTools() {
  const [editor] = useLexicalComposerContext();
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [outline, setOutline] = useState<OutlineItem[]>([]);
  const [preview, setPreview] = useState<SerializedEditorState>(() => editor.getEditorState().toJSON());
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const sync = () => {
      const state = editor.getEditorState();
      setOutline(outlineFromState(state));
      setPreview(state.toJSON());
    };
    sync();
    const unregisterUpdate = editor.registerUpdateListener(({ editorState }) => {
      setOutline(outlineFromState(editorState));
      setPreview(editorState.toJSON());
    });
    const unregisterUndo = editor.registerCommand(CAN_UNDO_COMMAND, (value) => {
      setCanUndo(value);
      return false;
    }, COMMAND_PRIORITY_LOW);
    const unregisterRedo = editor.registerCommand(CAN_REDO_COMMAND, (value) => {
      setCanRedo(value);
      return false;
    }, COMMAND_PRIORITY_LOW);
    return () => {
      unregisterUpdate();
      unregisterUndo();
      unregisterRedo();
    };
  }, [editor]);

  const toggleFullscreen = useCallback(() => {
    const root = editor.getRootElement();
    const field = root?.closest<HTMLElement>(".field-type") ?? root?.closest<HTMLElement>("[id^='field-']");
    if (!field) return;
    const next = !field.classList.contains(styles.fullscreenField);
    field.classList.toggle(styles.fullscreenField, next);
    document.body.classList.toggle(styles.fullscreenBody, next);
    setFullscreen(next);
  }, [editor]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") toggleFullscreen();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen, toggleFullscreen]);

  const openOutlineItem = (item: OutlineItem) => {
    editor.update(() => {
      const node = $getNodeByKey(item.key);
      if ($isHeadingNode(node)) node.selectStart();
    });
    editor.focus();
    editor.getRootElement()?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  return (
    <div className={styles.tools}>
      <div className={styles.toolbar} role="toolbar" aria-label="Blog content tools">
        <div className={styles.brand}>
          <span className={styles.brandMark} aria-hidden="true">✦</span>
          <span><strong>Content editor</strong><small>Blocks · responsive · autosaved in this form</small></span>
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.action} onClick={() => editor.dispatchCommand(UNDO_COMMAND, undefined)} disabled={!canUndo} aria-label="Undo last edit" title="Undo · Ctrl/⌘ Z">↶ <span>Undo</span></button>
          <button type="button" className={styles.action} onClick={() => editor.dispatchCommand(REDO_COMMAND, undefined)} disabled={!canRedo} aria-label="Redo last edit" title="Redo · Ctrl/⌘ Shift Z">↷ <span>Redo</span></button>
          <span className={styles.divider} aria-hidden="true" />
          <button type="button" className={`${styles.action} ${panel === "structure" ? styles.active : ""}`} onClick={() => setPanel(panel === "structure" ? null : "structure")} aria-pressed={panel === "structure"}>☷ <span>List view</span></button>
          <button type="button" className={`${styles.action} ${panel === "preview" ? styles.active : ""}`} onClick={() => setPanel(panel === "preview" ? null : "preview")} aria-pressed={panel === "preview"}>◉ <span>Live preview</span></button>
          <button type="button" className={`${styles.action} ${fullscreen ? styles.active : ""}`} onClick={toggleFullscreen} aria-pressed={fullscreen} aria-label={fullscreen ? "Exit fullscreen editing" : "Enter fullscreen editing"}>⛶ <span>{fullscreen ? "Exit fullscreen" : "Fullscreen"}</span></button>
        </div>
      </div>

      <div className={styles.hint}>
        <span><strong>Start writing</strong> or type <kbd>/</kbd> to insert an image, gallery, columns, button, embed, spacer or divider.</span>
        <span>Drag blocks to reorder · changes stay in the draft until you save.</span>
      </div>

      {panel === "structure" && (
        <section className={styles.panel} aria-label="Content structure">
          <div className={styles.panelHeading}><strong>Content structure</strong><span>{outline.length} blocks</span></div>
          {outline.length ? <ol className={styles.outline}>
            {outline.map((item, index) => <li key={item.key} data-level={item.tag}>
              <button type="button" onClick={() => openOutlineItem(item)}><span>{item.tag.toUpperCase()}</span>{item.text}<small>{index + 1}</small></button>
            </li>)}
          </ol> : <p className={styles.empty}>Add content blocks to build your article outline.</p>}
        </section>
      )}

      {panel === "preview" && (
        <section className={styles.previewPanel} aria-label="Live content preview">
          <div className={styles.panelHeading}><strong>Content preview</strong><span>Updates as you edit</span></div>
          <article className={styles.previewArticle}>
            <div className={styles.previewLabel}>GIFT HERITAGE · CONTENT PREVIEW</div>
            <RichText data={preview} converters={blogContentConverters} />
          </article>
        </section>
      )}
    </div>
  );
}
