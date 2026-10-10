"use client";

// The whole editor UI. Rendered as a child of <Puck>, which makes Puck behave
// as a context provider only (no default header / sidebars / canvas).
//
// Structure is the Astryx canvas-editor template, minus the poster-specific
// parts:
//
//   LayoutHeader ........ EditorHeader
//   start  (resizable) .. Blocks | Outline
//   content ............. CanvasStage + floating CanvasToolbar
//   end    (resizable) .. Inspector (Block fields | Page settings)
//
// The template's <Theme> wrapper is intentionally omitted: your app already
// mounts an Astryx theme, and Appearance (light/dark) is an app-level setting.

import { createUsePuck, Puck, usePuck } from "@puckeditor/core";
import { Center } from "@astryxdesign/core/Center";
import {
  Layout,
  LayoutContent,
  LayoutFooter,
  LayoutPanel,
  VStack,
} from "@astryxdesign/core/Layout";
import { ResizeHandle, useResizable } from "@astryxdesign/core/Resizable";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Section } from "@astryxdesign/core/Section";
import { useState } from "react";

import type { CmsPageSettings } from "@/features/cms/components/CmsPageSettingsPanel";

import { BlocksPanel } from "./BlocksPanel";
import { CanvasStage, CanvasToolbar } from "./CanvasStage";
import { EditorHeader, type ChromeVisibility } from "./EditorHeader";
import { InspectorPanel } from "./InspectorPanel";
import { MiniSidebar } from "./MiniSidebar";

// Folded by width, not by the View toggles: the toggles record what the user
// asked for, these record whether there is room to honour it. `!` so the media
// query wins over the display Astryx sets on the panel.
const FOLD_RAIL = "max-[839.98px]:hidden!";
const FOLD_INSPECTOR = "max-[1099.98px]:hidden!";

const usePuckStore = createUsePuck();

type LeftTab = "blocks" | "outline";

export function EditorShell({
  pageId,
  settings,
}: {
  pageId: string;
  settings: CmsPageSettings;
}) {
  const [chrome, setChrome] = useState<ChromeVisibility>({
    left: true,
    right: true,
    toolbar: true,
  });
  const [leftTab, setLeftTab] = useState<LeftTab>("blocks");



  const previewMode = usePuckStore((s) => s.appState.ui.previewMode);
  const isPreview = previewMode === "interactive";

  // Floors are where each panel stops being useful; ceilings keep either from
  // eating the canvas (values from the template).
  const rail = useResizable({ defaultSize: 240, minSize: 200, maxSize: 360 });
  const inspector = useResizable({ defaultSize: 304, minSize: 272, maxSize: 440 });

  return (
    <Section variant="section" padding={0} height="100%" data-theme="dark">
      <Layout
        height="fill"
        padding={0}
        header={<EditorHeader chrome={chrome} onChromeChange={setChrome} />}
        content={
          <LayoutContent padding={0}>
            <Layout
              height="fill"
              start={
                isPreview ? <div className="h-screen"></div> : (
                  chrome.left ? (
                    <>
                      {!isPreview && (
                        <MiniSidebar
                          tab={leftTab}
                          panelOpen={chrome.left}
                          inspectorOpen={chrome.right}
                          onTab={(tab) => {
                            // Clicking the active tab collapses the panel, like an IDE rail.
                            if (tab === leftTab && chrome.left) {
                              setChrome({ ...chrome, left: false });
                            } else {
                              setLeftTab(tab);
                              setChrome({ ...chrome, left: true });
                            }
                          }}
                          onToggleInspector={() => setChrome({ ...chrome, right: !chrome.right })}
                        />
                      )}
                      <LayoutPanel
                        resizable={rail.props}
                        hasDivider
                        padding={2}
                        label="Blocks and outline"
                        className={FOLD_RAIL}
                      >
                        <VStack gap={3}>
                          <SegmentedControl
                            label="Left panel"
                            size="sm"
                            layout="fill"
                            value={leftTab}
                            onChange={(next) =>
                              setLeftTab(next === "outline" ? "outline" : "blocks")
                            }
                          >
                            <SegmentedControlItem label="Blocks" value="blocks" />
                            <SegmentedControlItem label="Outline" value="outline" />
                          </SegmentedControl>

                          {leftTab === "blocks" ? <BlocksPanel /> : <Puck.Outline />}
                        </VStack>
                      </LayoutPanel>
                      <ResizeHandle
                        resizable={rail.props}
                        isAlwaysVisible={false}
                        pillPlacement="center"
                        label="Resize blocks panel"
                        className={FOLD_RAIL}
                      />
                    </>
                  ) : undefined)
              }
              className="relative -mb-12"
              content={
                <LayoutContent padding={0}>
                  <Section variant="muted" padding={0} height="100%">
                    <Layout
                      height="fill"
                      // Lifts the floating tool bar off the bottom edge.
                      padding={4}
                      className="relative"
                      content={
                        <LayoutContent padding={0}>
                          <CanvasStage />
                          {
                            chrome.toolbar ? (
                              <Center className="absolute top-0 left-0 right-0">
                                <CanvasToolbar />
                              </Center>
                            ) : undefined
                          }
                        </LayoutContent>
                      }
                    />
                  </Section>
                </LayoutContent>
              }
              end={
                isPreview ? undefined : (
                  chrome.right ? (
                    <>
                      <ResizeHandle
                        resizable={inspector.props}
                        isReversed
                        isAlwaysVisible={false}
                        pillPlacement="center"
                        label="Resize inspector"
                        className={FOLD_INSPECTOR}
                      />
                      <LayoutPanel
                        resizable={inspector.props}
                        hasDivider
                        padding={0}
                        label="Inspector"
                        className={FOLD_INSPECTOR}
                      >
                        <InspectorPanel pageId={pageId} settings={settings} />
                      </LayoutPanel>
                    </>
                  ) : undefined)
              }
            />
          </LayoutContent>
        }
      />
    </Section>
  );
}
