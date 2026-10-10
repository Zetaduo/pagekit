"use client";
import "@puckeditor/core/puck.css";
import "@pagekit/editor/styles.css";
import "@pagekit/fields/styles.css";
import "@pagekit/blocks/styles.css";
import { basicBlocks, pageRoot } from "@pagekit/blocks";
import { createPagekit } from "@pagekit/core";
import { PageEditor } from "@pagekit/editor";
import { defaultFields } from "@pagekit/fields";
import { fetchTransport } from "@pagekit/persistence";
import { useRouter } from "next/navigation";
import { useMemo } from "react";

const kit = createPagekit({
  presets: [defaultFields, basicBlocks],
  root: pageRoot as never,
  pageMeta: { description: { type: "textarea", label: "SEO description", maxLength: 160 } },
});

export function Editor({ pageId, token, debounceMs }: { pageId: string; token: string; debounceMs: number }) {
  const router = useRouter();
  const transport = useMemo(() => fetchTransport({ baseUrl: "/api/pagekit", headers: { authorization: `Bearer ${token}` } }), [token]);
  return (
    <div style={{ height: "100dvh" }}>
      <PageEditor kit={kit} transport={transport} pageId={pageId} autosave={{ debounceMs }} onExit={() => router.push("/edit")} />
    </div>
  );
}
