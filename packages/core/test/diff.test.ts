import { describe, expect, it } from "vitest";
import { diffPages } from "../src";

const n = (type: string, id: string, props: Record<string, unknown> = {}) => ({ type, props: { id, ...props } });
describe("diffPages", () => {
  const before = { root: { props: { title: "A" } }, content: [n("Heading", "h", { text: "Hi" }), n("Text", "t", { text: "x" }), n("Section", "s", { items: [n("Button", "b", { label: "Go" })] })] };
  it("reports added, removed, changed (by prop) and root changes; slot children don't mark the parent", () => {
    const after = { root: { props: { title: "B" } }, content: [n("Heading", "h", { text: "Hello" }), n("Section", "s", { items: [n("Button", "b", { label: "Go!" }), n("Image", "i")] })] };
    const d = diffPages(before, after, { before: { slug: "a" }, after: { slug: "a" } });
    expect(d.added.map((x) => x.id)).toEqual(["i"]);
    expect(d.removed.map((x) => x.id)).toEqual(["t"]);
    expect(d.changed.map((x) => [x.id, x.props])).toEqual([["h", ["text"]], ["b", ["label"]]]);
    expect(d.moved).toEqual([]); // Section shifted only because Text was removed
    expect(d.root).toEqual(["title"]);
    expect(d.meta).toEqual([]);
    expect(d.same).toBe(false);
  });
  it("detects real reorders and identical pages", () => {
    const swapped = { ...before, content: [before.content[1], before.content[0], before.content[2]] };
    expect(diffPages(before, swapped).moved.map((x) => x.id).sort()).toEqual(["h", "t"]);
    expect(diffPages(before, structuredClone(before)).same).toBe(true);
  });
});
