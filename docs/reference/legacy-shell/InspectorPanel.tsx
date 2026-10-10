"use client";

// Right rail. Replaces Puck's right sidebar AND the old "Settings" plugin tab.
//
//   Block tab -> <Puck.Fields />  (fields of the selected block; root fields
//                                  when nothing is selected)
//   Page tab  -> CmsPageSettingsPanel (title, slug, layout, SEO)
//
// Selecting a block on the canvas flips to the Block tab. That is derived
// during render (not in an effect), so there is no frame where the old tab is
// painted before it switches.
//
// Both views stay MOUNTED and are toggled with `hidden`: CmsPageSettingsPanel
// seeds its local state from `initial` once; unmounting it would reset the
// form to stale props after an autosave.

import { Puck, createUsePuck } from "@puckeditor/core";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useState } from "react";

import {
  CmsPageSettingsPanel,
  type CmsPageSettings,
} from "@/features/cms/components/CmsPageSettingsPanel";

import { Panel, PanelBody, PanelHeader } from "./PanelScaffold";

const usePuck = createUsePuck();

type View = "block" | "page";

export function InspectorPanel({
  pageId,
  settings,
}: {
  pageId: string;
  settings: CmsPageSettings;
}) {
  const selected = usePuck((s) => s.selectedItem);
  const config = usePuck((s) => s.config);
  const selectedId = (selected?.props as { id?: string } | undefined)?.id;

  const [view, setView] = useState<View>("page");
  const [seenId, setSeenId] = useState(selectedId);
  if (seenId !== selectedId) {
    setSeenId(selectedId);
    setView(selectedId ? "block" : "page");
  }

  const effective: View = selected && view === "block" ? "block" : "page";

  const blockLabel = selected
    ? ((config.components as Record<string, { label?: string } | undefined>)[
        selected.type
      ]?.label ?? selected.type)
    : null;

  return (
    <Panel>
      <PanelHeader>
        <VStack gap={2}>
          <SegmentedControl
            label="Inspector"
            size="sm"
            layout="fill"
            value={effective}
            onChange={(next) => setView(next === "block" ? "block" : "page")}
          >
            <SegmentedControlItem label="Block" value="block" />
            <SegmentedControlItem label="Page" value="page" />
          </SegmentedControl>
          {effective === "block" && blockLabel ? (
            <Text type="label" weight="semibold" className="truncate">
              {blockLabel}
            </Text>
          ) : null}
        </VStack>
      </PanelHeader>

      <PanelBody className="p-2" isHidden={effective !== "block"}>
        <Puck.Fields />
      </PanelBody>

      {/* The settings panel brings its own header + scroll area, so this
          wrapper only bounds its height instead of adding a second scroller. */}
      <PanelBody scroll={false} isHidden={effective !== "page"}>
        <CmsPageSettingsPanel pageId={pageId} initial={settings} />
      </PanelBody>
    </Panel>
  );
}