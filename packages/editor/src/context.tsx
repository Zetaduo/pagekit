"use client";
import type { Transport } from "@pagekitjs/persistence";
import type { FieldTransport, Pagekit, PagekitAdapters, PlaceholderImageSetting } from "@pagekitjs/core";
import { createContext, useContext, type ReactNode } from "react";
import type { PersistenceController } from "./persistence/controller";
import type { EditorStrings } from "./strings";
import type { ContextMenuBuilder } from "./context-menu/CanvasContextMenu";

export interface EditorViewport {
  width: number | "100%";
  height?: number | "auto";
  label: string;
  /** Puck viewport icon name ("Smartphone" | "Tablet" | "Monitor") or a node. */
  icon?: "Smartphone" | "Tablet" | "Monitor" | ReactNode;
}

export interface EditorPermissions {
  publish?: boolean;
  delete?: boolean;
  drag?: boolean;
  duplicate?: boolean;
  insert?: boolean;
  edit?: boolean;
}

export interface EditorSlots {
  headerStart?: ReactNode;
  headerEnd?: ReactNode;
  /** Extra left-panel tabs (user panels). */
  leftTabs?: Array<{ id: string; label: string; icon: ReactNode; render: () => ReactNode }>;
}

export interface EditorContextValue {
  kit: Pagekit;
  controller: PersistenceController | null;
  /** The editor's Transport (optional capabilities: history, uploads…). */
  transport?: Transport | undefined;
  strings: EditorStrings;
  viewports: EditorViewport[];
  permissions: EditorPermissions;
  slots: EditorSlots;
  onExit?: (() => void) | undefined;
  theme: "light" | "dark";
  fieldUI: "pagekit" | "puck";
  /** Canvas context menu customisation; `false` turns the menu off. */
  contextMenu?: ContextMenuBuilder | false | undefined;
  /**
   * Host iframe preview. Absent when `<PageEditor preview>` is omitted (the canvas stays Puck's preview).
   * `"invalid"` when the URL or origin was rejected — the iframe is not loaded.
   */
  hostPreview?: { src: string; origin: string } | "invalid";
}

const EditorContext = createContext<EditorContextValue | null>(null);
export const EditorProvider = EditorContext.Provider;

export function useEditor(): EditorContextValue {
  const v = useContext(EditorContext);
  if (!v) throw new Error("pagekit: editor components must render inside <PageEditor>");
  return v;
}

/** Theme outside the hook's strictness: overrides rendered by Puck (action bar, labels) may mount early. */
export const useEditorTheme = (): "light" | "dark" => useContext(EditorContext)?.theme ?? "light";

/** Transport capabilities handed to field UIs (`ctx.transport`): page picker + uploads. */
const FieldTransportContext = createContext<FieldTransport | undefined>(undefined);
export const FieldTransportProvider = FieldTransportContext.Provider;
export const useFieldTransport = () => useContext(FieldTransportContext);

/** `metadata.placeholderImage` handed to field UIs (`ctx.placeholderImage`). */
const PlaceholderImageContext = createContext<PlaceholderImageSetting | undefined>(undefined);
export const PlaceholderImageProvider = PlaceholderImageContext.Provider;
export const usePlaceholderImage = () => useContext(PlaceholderImageContext);

/** Host adapters handed to field UIs (`ctx.adapters`): action lists, media, … */
const AdaptersContext = createContext<PagekitAdapters | undefined>(undefined);
export const AdaptersProvider = AdaptersContext.Provider;
export const usePagekitAdapters = () => useContext(AdaptersContext);
