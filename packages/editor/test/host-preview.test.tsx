import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createPagekit, defineComponent, PREVIEW_CHANNEL, PREVIEW_PROTOCOL, type Data } from "@pagekitjs/core";
import { PageEditor } from "../src/PageEditor";

const reveal = () => document.querySelectorAll<HTMLElement>(".Puck").forEach((e) => (e.style.visibility = "visible"));

const Heading = defineComponent<{ text: string }>({
  name: "Heading",
  fields: { text: { type: "text" } },
  defaultProps: { text: "Hello" },
  render: ({ text }) => <h2>{text}</h2>,
});
const kit = createPagekit({ components: [Heading] });
const data: Data = { root: { props: {} }, content: [{ type: "Heading", props: { id: "h", text: "Hi" } }] };
const src = "https://site.example/preview?token=abc";

async function mount(preview?: { src: string; origin?: string }) {
  const utils = render(
    <div style={{ height: 800 }}>
      <PageEditor iframe={false} kit={kit} initialData={data} {...(preview ? { preview } : {})} />
    </div>,
  );
  await waitFor(() => expect(document.querySelector("#pk-tab-insert")).not.toBeNull());
  reveal();
  return utils;
}

describe("<PageEditor preview>", () => {
  it("keeps the in-editor preview when preview is omitted", async () => {
    await mount();
    expect(document.querySelector("[data-pk-host-preview]")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Preview" }));
    expect(document.querySelector("[data-pk-host-preview]")).toBeNull();
    expect(document.querySelector("[data-pk-device][data-preview]")).not.toBeNull();
  });

  it("loads the host iframe and posts the draft only to that frame's origin", async () => {
    await mount({ src });
    const frame = await waitFor(() => {
      const el = document.querySelector("[data-pk-host-preview]");
      if (!(el instanceof HTMLIFrameElement)) throw new Error("iframe missing");
      return el;
    });
    expect(frame.getAttribute("src")).toBe(src);
    expect(frame.getAttribute("referrerpolicy")).toBe("no-referrer");
    expect(frame.getAttribute("sandbox")).toContain("allow-scripts");
    expect(frame.getAttribute("sandbox")).toContain("allow-same-origin");
    const win = frame.contentWindow;
    if (!win) throw new Error("iframe has no window");
    const posted: unknown[][] = [];
    win.postMessage = ((message: unknown, target: string) => {
      posted.push([message, target]);
    }) as typeof win.postMessage;

    const ready = { channel: PREVIEW_CHANNEL, protocol: PREVIEW_PROTOCOL, type: "ready" };
    window.dispatchEvent(new MessageEvent("message", { data: ready, origin: "https://evil.example", source: win }));
    window.dispatchEvent(new MessageEvent("message", { data: ready, origin: "https://site.example", source: window }));
    expect(posted.filter((c) => (c[0] as { type?: string }).type === "update")).toHaveLength(0);

    window.dispatchEvent(new MessageEvent("message", { data: ready, origin: "https://site.example", source: win }));
    const updates = posted.filter((c) => (c[0] as { type?: string }).type === "update");
    expect(updates.length).toBeGreaterThan(0);
    expect(updates[0]?.[1]).toBe("https://site.example");
    expect(JSON.stringify(updates[0]?.[0])).toContain("Hi");
    for (const call of posted) expect(call[1]).not.toBe("*");
  });

  it("does not load an iframe when the origin does not match", async () => {
    await mount({ src, origin: "https://evil.example" });
    await waitFor(() => expect(document.querySelector("[data-pk-host-preview-error]")).not.toBeNull());
    expect(document.querySelector("[data-pk-host-preview]")).toBeNull();
  });

  it("does not load a javascript URL", async () => {
    await mount({ src: "javascript:alert(1)" });
    await waitFor(() => expect(document.querySelector("[data-pk-host-preview-error]")).not.toBeNull());
    expect(document.querySelector("iframe")).toBeNull();
  });
});
