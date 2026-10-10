"use client";

// Header from the template, repurposed:
//   template                       -> here
//   menu button (File/Edit/View…)  -> menu: back to pages + View toggles
//   document tabs                  -> back button + CmsPageSwitcher
//   "Saved · 2 min ago"            -> draft save status
//   Export dropdown                -> Preview toggle + Publish
//
// Draft autosave status and "published" are different things. The old file
// used one value for both and put it in the Publish button's label, which made
// the button read "Unpublished" and disable itself mid-edit. They are split.

import { createUsePuck, useGetPuck } from "@puckeditor/core";
import { Button } from "@astryxdesign/core/Button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuDivider,
  DropdownMenuItem,
  DropdownMenuSubMenu,
} from "@astryxdesign/core/DropdownMenu";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import { HStack, LayoutHeader } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import {
  ChevronLeftIcon,
  EyeIcon,
  EyeOffIcon,
  MenuIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PanelBottomIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";

import { CmsPageSwitcher } from "@/features/cms/components/CmsPageSwitcher";
import {
  useCmsEditorChrome,
  type CmsSaveStatus,
} from "@/features/builder/cms-editor-chrome";

import { ICON } from "../inspector-primitives";

const usePuck = createUsePuck();

export type ChromeVisibility = { left: boolean; right: boolean; toolbar: boolean };

function statusLabel(status: CmsSaveStatus): string {
  switch (status) {
    case "idle":
      return "";
    case "pending":
      return "Unsaved changes";
    case "saving":
      return "Saving…";
    case "saved":
      return "Draft saved";
    case "error":
      return "Save failed";
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

function PreviewToggle() {
  const previewMode = usePuck((s) => s.appState.ui.previewMode);
  const dispatch = usePuck((s) => s.dispatch);
  const isPreview = previewMode === "interactive";

  return (
    <IconButton
      label={isPreview ? "Back to editing" : "Preview"}
      tooltip={isPreview ? "Back to editing" : "Preview"}
      variant="ghost"
      size="sm"
      icon={<Icon icon={isPreview ? EyeOffIcon : EyeIcon} size={ICON} />}
      onClick={() =>
        dispatch({
          type: "setUi",
          ui: (ui) => ({
            ...ui,
            previewMode: isPreview ? "edit" : "interactive",
          }),
        })
      }
    />
  );
}

function PublishButton() {
  const { saveStatus, onPublish } = useCmsEditorChrome();
  // useGetPuck reads the latest state at click time, so the header doesn't
  // re-render on every keystroke the way usePuck(s => s.appState.data) would.
  const getPuck = useGetPuck();

  return (
    <Button
      label="Publish"
      variant="primary"
      size="sm"
      isDisabled={saveStatus === "saving"}
      clickAction={() => onPublish(getPuck().appState.data)}
    />
  );
}

export function EditorHeader({
  chrome,
  onChromeChange,
}: {
  chrome: ChromeVisibility;
  onChromeChange: (next: ChromeVisibility) => void;
}) {
  const { pageId, title, slug, saveStatus } = useCmsEditorChrome();
  const router = useRouter();

  return (
    <LayoutHeader hasDivider padding={1}>
      <HStack gap={0.5} vAlign="center" hAlign="between">
        <HStack gap={1} vAlign="center" className="min-w-0">
          <DropdownMenu
            button={{
              label: "Menu",
              tooltip: "Menu",
              variant: "ghost",
              size: "sm",
              isIconOnly: true,
              icon: <Icon icon={MenuIcon} size={ICON} />,
            }}
            hasChevron={false}
            menuWidth={240}
          >
            <DropdownMenuItem
              label="Back to pages"
              icon={ChevronLeftIcon}
              onClick={() => router.push("/admin-panel/cms/pages")}
            />
            <DropdownMenuDivider />
            <DropdownMenuSubMenu label="View">
              <DropdownMenuCheckboxItem
                label="Blocks panel"
                icon={PanelLeftIcon}
                value={chrome.left}
                onChange={(left) => onChromeChange({ ...chrome, left })}
              />
              <DropdownMenuCheckboxItem
                label="Inspector"
                icon={PanelRightIcon}
                value={chrome.right}
                onChange={(right) => onChromeChange({ ...chrome, right })}
              />
              <DropdownMenuCheckboxItem
                label="Canvas tools"
                icon={PanelBottomIcon}
                value={chrome.toolbar}
                onChange={(toolbar) => onChromeChange({ ...chrome, toolbar })}
              />
            </DropdownMenuSubMenu>
          </DropdownMenu>

          <CmsPageSwitcher pageId={pageId} title={title} slug={slug} />
        </HStack>

        <HStack gap={3} vAlign="center">
          <Text type="supporting" color="secondary" aria-live="polite">
            {statusLabel(saveStatus)}
          </Text>
          <PreviewToggle />
          <PublishButton />
        </HStack>
      </HStack>
    </LayoutHeader>
  );
}
