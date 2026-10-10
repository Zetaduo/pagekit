import { createPagekit, importLegacyPage, migratePageWithReport, validatePage } from "@pagekitjs/core";
import { basicBlocks, pageRoot } from "@pagekitjs/blocks";
import { defaultFields } from "@pagekitjs/fields";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { importer, importFixture, LEGACY_FIXTURES, legacyKit } from "../src/legacy-kit";

const html = async (page: Parameters<typeof resolvePage>[0], published = false) =>
  renderToStaticMarkup(<PageRender kit={legacyKit} data={await resolvePage(page, legacyKit, { published, onMissing: () => {} })} wrap={false} />);

describe.each(Object.entries(LEGACY_FIXTURES))("legacy fixture %s", (name, { raw, expected }) => {
  it("imports + migrates to the committed expected envelope", () => {
    expect(importFixture(raw)).toEqual(expected);
  });

  it("is idempotent (migrating the result is a no-op) and pure (input untouched)", () => {
    const before = JSON.stringify(raw);
    const once = importFixture(raw);
    const again = migratePageWithReport(once, legacyKit);
    expect(again.report.changed).toBe(false);
    expect(again.page).toBe(once);
    expect(importFixture(raw)).toEqual(once);
    expect(JSON.stringify(raw)).toBe(before);
  });

  it("renders identically to the expected envelope (SSR markup)", async () => {
    expect(await html(importFixture(raw))).toBe(await html(expected));
    if (expected.published) expect(await html(importFixture(raw), true)).toBe(await html(expected, true));
  });

  it("passes kit validation (props match the current field schemas)", async () => {
    const editorKit = createPagekit({ presets: [defaultFields, basicBlocks], root: pageRoot });
    expect(await validatePage(expected.draft, editorKit)).toEqual([]);
    if (name === "pricing-published") expect(migratePageWithReport(importLegacyPage(raw, importer).page, legacyKit).report.missing).toEqual(["LegacyCarousel"]);
  });
});
