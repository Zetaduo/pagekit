"use client";
import { createPreviewBridge, type PreviewFramePage } from "@pagekitjs/core";
import { createUsePuck } from "@puckeditor/core";
import { useEffect, useRef } from "react";
import { useEditor } from "../context";
import { useControllerState } from "../persistence/hooks";

const usePuck = createUsePuck();

/**
 * Canvas that is the host's own page. The editor posts the live draft only after that frame says `ready`,
 * and only to `origin`. `sandbox` keeps scripts and the real origin (postMessage needs both).
 */
export function HostPreview({ src, origin }: { src: string; origin: string }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const data = usePuck((s) => s.appState.data);
  const { controller } = useEditor();
  const state = useControllerState(controller);
  const pageRef = useRef<PreviewFramePage>({ data });
  pageRef.current = {
    data,
    ...(state.page?.id ? { id: state.page.id } : {}),
    ...(state.meta ? { meta: state.meta } : {}),
  };
  const bridgeRef = useRef<ReturnType<typeof createPreviewBridge> | null>(null);

  useEffect(() => {
    const bridge = createPreviewBridge({
      origin,
      frame: () => frameRef.current?.contentWindow ?? null,
      getPage: () => pageRef.current,
    });
    bridgeRef.current = bridge;
    const onMessage = (event: MessageEvent) => bridge.onMessage(event);
    window.addEventListener("message", onMessage);
    bridge.hello();
    return () => {
      window.removeEventListener("message", onMessage);
      bridge.dispose();
      bridgeRef.current = null;
    };
  }, [origin]);

  useEffect(() => {
    bridgeRef.current?.push();
  }, [data, state.meta, state.page?.id]);

  // A new src, or a click inside the frame, loads another document. Drop the handshake immediately
  // so push() cannot reach the previous page, then ask the new one to announce itself.
  useEffect(() => {
    bridgeRef.current?.reset();
  }, [src]);

  return (
    <iframe
      ref={frameRef}
      title="Page preview"
      src={src}
      data-pk-host-preview=""
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-same-origin allow-forms"
      onLoad={() => {
        bridgeRef.current?.reset();
        bridgeRef.current?.hello();
      }}
      className="h-full min-h-0 w-full flex-1 border-0 bg-ui-panel"
    />
  );
}
