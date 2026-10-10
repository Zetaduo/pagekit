// Stub for the host app's @/features/* modules (replaced by props/slots/persistence controller later).
import type { Data } from "@puckeditor/core";
import type { ReactElement } from "react";

export interface CmsPageSettings { title: string; slug: string; [k: string]: unknown }
export function CmsPageSettingsPanel(_p: { pageId: string; initial: CmsPageSettings }): ReactElement | null { return null; }
export function CmsPageSwitcher(_p: { pageId: string; title: string; slug: string }): ReactElement | null { return null; }
export const VIEWPORTS: ReadonlyArray<{ width: number; height?: number; label: string; icon: string }> = [
  { width: 360, label: "Mobile", icon: "smartphone" },
  { width: 768, label: "Tablet", icon: "tablet" },
  { width: 1280, label: "Desktop", icon: "monitor" },
];
export type CmsSaveStatus = "idle" | "pending" | "saving" | "saved" | "error";
export function useCmsEditorChrome(): { pageId: string; title: string; slug: string; saveStatus: CmsSaveStatus; onPublish(data: Data): void } {
  return { pageId: "", title: "", slug: "", saveStatus: "idle", onPublish() {} };
}
