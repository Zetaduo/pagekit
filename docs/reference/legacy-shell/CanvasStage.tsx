"use client";

// Center column: the Puck preview inside an Astryx Card, plus the floating tool
// bar from the template (undo/redo + viewport switcher; the template's zoom
// control has no equivalent in Puck's compositional API, so viewports take its
// place).
//
// In compositional mode <Puck.Preview /> does not size itself to the selected
// viewport — the old Canvas wrapper did that. We do it here with the Card width.

import { createUsePuck } from "@puckeditor/core";
import { Card } from "@astryxdesign/core/Card";
import { Divider } from "@astryxdesign/core/Divider";
import { Icon } from "@astryxdesign/core/Icon";
import { IconButton } from "@astryxdesign/core/IconButton";
import {
  SegmentedControl,
  SegmentedControlItem,
} from "@astryxdesign/core/SegmentedControl";
import { Toolbar } from "@astryxdesign/core/Toolbar";
import {
  MonitorIcon,
  Redo2Icon,
  SmartphoneIcon,
  TabletIcon,
  Undo2Icon,
} from "lucide-react";
import { Puck } from "@puckeditor/core";

import { VIEWPORTS } from "@/features/cms/components/cms-editor-chrome";

import { ICON } from "../inspector-primitives";
import { useEffect } from "react";

const usePuck = createUsePuck();

const VIEWPORT_ICON = {
  Smartphone: SmartphoneIcon,
  Tablet: TabletIcon,
  Monitor: MonitorIcon,
} as const;

export function CanvasStage() {
  const width = usePuck((s) => s.appState.ui.viewports.current.width);

  return (
    <div className="flex h-full min-h-0 overflow-auto p-3">
      <Card
        padding={0}
        elevation="med"
        // Card turns into a scroll container when given a height; the iframe
        // scrolls itself, so clip instead (template: styles.artboardFrame).
        width={typeof width === "number" ? width : "100%"}
        height="100%"
        className="bg-none! rounded-none m-auto max-w-full overflow-clip! transition-[width] duration-200"
      >
        <div className="h-full">
          <Puck.Preview />
        </div>
      </Card>
    </div>
  );
}

export function CanvasToolbar() {
  const history = usePuck((s) => s.history);
  const width = usePuck((s) => s.appState.ui.viewports.current.width);
  const controlsVisible = usePuck((s) => s.appState.ui.viewports.controlsVisible);
  const dispatch = usePuck((s) => s.dispatch);

  useEffect(() => {
    if (!controlsVisible) return;
    dispatch({
      type: "setUi",
      ui: (ui) => ({
        viewports: {
          ...ui.viewports,
          controlsVisible: false,
        },
      }),
    });
  }, [controlsVisible, dispatch]);

  const setViewport = (value: string) => {
    const vp = VIEWPORTS.find((v) => String(v.width) === value);
    if (!vp) return;
    dispatch({
      type: "setUi",
      ui: (ui) => ({
        viewports: {
          ...ui.viewports,
          controlsVisible: false,
          current: { width: vp.width, height: vp.height || "auto" },
        },
        // viewports: {
        //   ...ui.viewports,
        //   current: { width: vp.width, height: vp.height },
        // },
      }),
    });
  };

  return (
    <Card padding={1} elevation="high" className="p-0!">
      <Toolbar
        label="Canvas tools"
        size="sm"
        className="px-2 py-0"
        startContent={
          <>
            <IconButton
              label="Undo"
              tooltip="Undo"
              variant="ghost"
              isDisabled={!history.hasPast}
              onClick={() => history.back()}
              icon={<Icon icon={Undo2Icon} size={ICON} />}
              className="rounded-[calc(var(--radius-container)-var(--spacing-1))]!"
            />
            <IconButton
              label="Redo"
              tooltip="Redo"
              variant="ghost"
              isDisabled={!history.hasFuture}
              onClick={() => history.forward()}
              icon={<Icon icon={Redo2Icon} size={ICON} />}
              className="rounded-[calc(var(--radius-container)-var(--spacing-1))]!"
            />
            {/* A vertical Divider is height:100%, which collapses in a
                centring flex row — stretch it instead (styles.toolBarRule). */}
            <Divider
              orientation="vertical"
              className="my-(--spacing-1) h-auto! self-stretch"
            />
            <SegmentedControl
              label="Viewport size"
              size="sm"
              value={String(width)}
              onChange={setViewport}
            >
              {VIEWPORTS.map((vp) => (
                <SegmentedControlItem
                  key={vp.label}
                  value={String(vp.width)}
                  label={vp.label}
                  isLabelHidden
                  icon={
                    <Icon
                      icon={
                        VIEWPORT_ICON[vp.icon as keyof typeof VIEWPORT_ICON]
                      }
                      size={ICON}
                    />
                  }
                />
              ))}
            </SegmentedControl>
          </>
        }
      />
    </Card>
  );
}
