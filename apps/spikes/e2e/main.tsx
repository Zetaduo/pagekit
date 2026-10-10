import "./host.css";
import "@puckeditor/core/puck.css";
import "@pagekit/editor/styles.css";
import "@pagekit/blocks/styles.css";
import { createPagekit, type Data } from "@pagekit/core";
import { basicBlocks, pageRoot } from "@pagekit/blocks";
import { defaultFields } from "@pagekit/fields";
import { PageEditor, PagekitPortalProvider, usePortalContainer } from "@pagekit/editor";
import * as Dialog from "@radix-ui/react-dialog";
import { createRoot } from "react-dom/client";

const kit = createPagekit({ presets: [defaultFields, basicBlocks], root: pageRoot as never });

// Classes below exist in @pagekit/editor/styles.css (they are used by the editor's own source).
const CONTENT = "flex flex-col bg-ui-canvas text-ui-text font-ui-sans";

function ScopedDialog() {
  const container = usePortalContainer();
  return (
    <Dialog.Root>
      <Dialog.Trigger id="open-scoped">Open scoped dialog</Dialog.Trigger>
      <Dialog.Portal container={container}>
        <Dialog.Content id="scoped-dialog" className={CONTENT} aria-describedby={undefined}>
          <Dialog.Title>Scoped</Dialog.Title>
          <Dialog.Close id="scoped-close" className="bg-ui-canvas">Close</Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// Anti-pattern control: portalled to document.body, escapes .pagekit__root.
function BodyDialog() {
  return (
    <Dialog.Root>
      <Dialog.Trigger id="open-body">Open body dialog</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content id="body-dialog" className={CONTENT} aria-describedby={undefined}>
          <Dialog.Title>Unscoped</Dialog.Title>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

createRoot(document.getElementById("app")!).render(
  <>
    <PagekitPortalProvider theme="dark">
      <ScopedDialog />
      <BodyDialog />
    </PagekitPortalProvider>
    <PageEditor
      kit={kit}
      initialData={{
        root: { props: { theme: "light" } },
        content: [{ type: "Heading", props: { id: "h-1", text: "Hello from pagekit", level: "h2" } }],
      } as unknown as Data}
    />
  </>,
);
