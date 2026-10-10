// Canary smoke test, run inside a FRESH consumer project (npm or Bun) that installed the packed tarballs.
// Exercises the published entry points the way a host would. Exit code != 0 on failure.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { compileManifest, createPagekit, parseManifest, PAGEKIT_SCOPE } from "@pagekitjs/core";
import { componentJsonSchema } from "@pagekitjs/core/manifest";
import { PageRender, resolvePage } from "@pagekitjs/render";
import { memoryStorage, transportFromStorage } from "@pagekitjs/persistence";
import { basicBlocks, pageRoot } from "@pagekitjs/blocks";
import { defaultFields } from "@pagekitjs/fields";
import * as editor from "@pagekitjs/editor";
import { generate } from "@pagekitjs/cli";

const require = createRequire(import.meta.url);
const cjsCore = require("@pagekitjs/core");
assert.equal(typeof cjsCore.createPagekit, "function", "CJS entry of @pagekitjs/core");
assert.equal(typeof require("@pagekitjs/persistence").memoryStorage, "function", "CJS entry of @pagekitjs/persistence");
assert.equal(PAGEKIT_SCOPE, ".pagekit__root");
assert.equal(componentJsonSchema.type, "object");
assert.equal(typeof require.resolve("@pagekitjs/core/schema/component.schema.json"), "string");
assert.equal(typeof editor.PageEditor, "function");
assert.equal(typeof generate, "function");
for (const css of ["@pagekitjs/editor/styles.css", "@pagekitjs/blocks/styles.css", "@pagekitjs/fields/styles.css"]) {
  assert.ok(require.resolve(css), `${css} resolvable`);
}

const manifest = parseManifest({ name: "Banner", fields: { title: { type: "text", default: "Hi" } } });
assert.ok(manifest.success);
const Banner = compileManifest(manifest.data, (p) => h("strong", null, p.title), {}, { fields: createPagekit().fields });
const kit = createPagekit({ presets: [defaultFields, basicBlocks], components: [Banner], root: pageRoot });

const storage = memoryStorage();
const page = await storage.create({
  title: "Home",
  slug: "home",
  data: { root: { props: {} }, content: [{ type: "Heading", props: { id: "h", text: "Canary", level: "h2" } }, { type: "Banner", props: { id: "b", title: "OK" } }] },
});
const loaded = await transportFromStorage(storage).load(page.id);
const html = renderToStaticMarkup(h(PageRender, { kit, data: await resolvePage(loaded, kit) }));
assert.match(html, /class="pagekit__root/);
assert.match(html, /Canary<\/h2>/);
assert.match(html, /<strong>OK<\/strong>/);
// Every default block renders from the published dist under plain Node/Bun (no bundler).
for (const [type, c] of Object.entries(kit.renderConfig.components)) {
  const data = { root: { props: {} }, content: [{ type, props: { ...(c.defaultProps ?? {}), id: `x-${type}` } }] };
  const out = renderToStaticMarkup(h(PageRender, { kit, data: await resolvePage(data, kit) }));
  assert.ok(out.length > 40, `${type} rendered`);
}
for (const css of ["@pagekitjs/blocks/styles.no-preflight.css", "@pagekitjs/blocks/theme.css"]) assert.ok(require.resolve(css), `${css} resolvable`);

console.log(`canary smoke OK (${process.versions.bun ? `bun ${process.versions.bun}` : `node ${process.versions.node}`})`);
