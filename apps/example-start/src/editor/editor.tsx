import "@puckeditor/core/puck.css";
import "@pagekitjs/editor/styles.css";
import "@pagekitjs/fields/styles.css";
import "@pagekitjs/blocks/styles.css";
import { PageEditor } from "@pagekitjs/editor";
import { fetchTransport } from "@pagekitjs/persistence";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { getSiteUrl } from "../server/fns";
import { editorKit } from "./kit";
import { readEditorToken } from "./session";

/**
 * Page editor. When `PAGEKIT_SITE_URL` is set, the canvas is the Next site's preview route.
 * The iframe receives unsaved drafts over postMessage; the token is only the first paint.
 * The bearer comes from sessionStorage (typed on the page list), not from the server.
 */
export function Editor({ pageId }: { pageId: string }) {
  const navigate = useNavigate();
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [siteUrl, setSiteUrl] = useState("");
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);

  useEffect(() => {
    setToken(readEditorToken());
    let cancel = false;
    void getSiteUrl().then((cfg) => {
      if (!cancel) setSiteUrl(cfg.siteUrl);
    });
    return () => {
      cancel = true;
    };
  }, []);

  const transport = useMemo(
    () => (token ? fetchTransport({ baseUrl: "/api/pagekit", headers: { authorization: `Bearer ${token}` } }) : null),
    [token],
  );

  useEffect(() => {
    if (!transport || !siteUrl) return;
    let cancel = false;
    void transport.createPreview?.(pageId).then((grant) => {
      if (cancel || !grant) return;
      const editor = window.location.origin;
      setPreviewSrc(`${siteUrl}/preview/${grant.token}?editor=${encodeURIComponent(editor)}`);
    }).catch(() => {
      if (!cancel) setPreviewSrc(null);
    });
    return () => {
      cancel = true;
    };
  }, [transport, siteUrl, pageId]);

  if (token === undefined) return <p style={{ font: "14px/1.4 sans-serif", padding: 24 }}>Loading editor…</p>;
  if (!token) {
    return (
      <p style={{ font: "14px/1.4 sans-serif", padding: 24 }}>
        <Link to="/">Enter the editor token</Link> before opening a page.
      </p>
    );
  }
  if (!transport) return null;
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
