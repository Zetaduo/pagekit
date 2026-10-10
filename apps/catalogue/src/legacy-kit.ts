import { basicBlocks, pageRoot } from "@pagekitjs/blocks";
import { createPagekit, importLegacyPage, migratePage, type LegacyImportOptions, type PageEnvelope } from "@pagekitjs/core";
import { importer as legacyImporter } from "../../../fixtures/legacy/importer.mjs";
import marketingHome from "../../../fixtures/legacy/marketing-home.json";
import aboutBare from "../../../fixtures/legacy/about-bare.json";
import pricingPublished from "../../../fixtures/legacy/pricing-published.json";
import expectedMarketingHome from "../../../fixtures/legacy/expected/marketing-home.json";
import expectedAboutBare from "../../../fixtures/legacy/expected/about-bare.json";
import expectedPricingPublished from "../../../fixtures/legacy/expected/pricing-published.json";

/** Render kit for legacy fixtures (basicBlocks + pageRoot, field UIs not needed). */
export const legacyKit = createPagekit({ presets: [basicBlocks], root: pageRoot, unknownFieldTypes: "ignore" });
export const importer = legacyImporter as LegacyImportOptions;

export const LEGACY_FIXTURES: Record<string, { raw: Record<string, unknown>; expected: PageEnvelope }> = {
  "marketing-home": { raw: marketingHome, expected: expectedMarketingHome as unknown as PageEnvelope },
  "about-bare": { raw: aboutBare, expected: expectedAboutBare as unknown as PageEnvelope },
  "pricing-published": { raw: pricingPublished, expected: expectedPricingPublished as unknown as PageEnvelope },
};

/** Legacy payload → current envelope (importer, then migrations). */
export const importFixture = (raw: Record<string, unknown>): PageEnvelope => migratePage(importLegacyPage(raw, importer).page, legacyKit);
