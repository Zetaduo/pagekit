import "@puckeditor/core/puck.css";
import "@pagekitjs/editor/styles.css";
import "@pagekitjs/fields/styles.css";
import "@pagekitjs/blocks/styles.css";
import { PageEditor } from "@pagekitjs/editor";
import { fetchTransport } from "@pagekitjs/persistence";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { getEditorConfig } from "../server/fns";
import { editorKit } from "./kit";

/**
 * Page editor. When `PAGEKIT_SITE_URL` is set, the canvas is the Next site's preview route.
 * The iframe receives unsaved drafts over postMessage; the token is only the first paint.
 */
export function Editor({ pageId }: { pageId: string }) {
  const navigate = useNavigate();
  const [cfg, setCfg] = useState<{ token: string; siteUrl: string } | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancel = false;
    void getEditorConfig().then((next) => {
      if (!cancel) setCfg(next);
    });
    return () => {
      cancel = true;
    };
  }, []);

  const transport = useMemo(
    () => (cfg ? fetchTransport({ baseUrl: "/api/pagekit", headers: { authorization: `Bearer ${cfg.token}` } }) : null),
    [cfg],
  );

  useEffect(() => {
    if (!transport || !cfg?.siteUrl) return;
    let cancel = false;
    void transport.createPreview?.(pageId).then((grant) => {
      if (cancel || !grant) return;
      const editor = window.location.origin;
      setPreviewSrc(`${cfg.siteUrl}/preview/${grant.token}?editor=${encodeURIComponent(editor)}`);
    }).catch(() => {
      if (!cancel) setPreviewSrc(null);
    });
    return () => {
      cancel = true;
    };
  }, [transport, cfg?.siteUrl, pageId]);

  if (!transport) return <p style={{ font: "14px/1.4 sans-serif", padding: 24 }}>Loading editor…</p>;
  return (
    <div style={{ height: "100dvh" }}>
      <PageEditor
        kit={editorKit}
        transport={transport}
        pageId={pageId}
        onExit={() => void navigate({ to: "/" })}
        {...(previewSrc ? { preview: { src: previewSrc } } : {})}
      />
    </div>
  );
}
