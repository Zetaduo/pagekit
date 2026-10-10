// Scaffolds the create-pagekit template inside the repo (not a workspace, so no lockfile change) and checks that it
// typechecks and builds against the workspace packages (resolved through the root node_modules).
import { rm } from "node:fs/promises";
import path from "node:path";
import { $ } from "bun";
// @ts-expect-error untyped .mjs
import { scaffold } from "../../packages/create-pagekit/index.mjs";

const dir = path.join(import.meta.dirname, "../../.template-check");
await rm(dir, { recursive: true, force: true });
await scaffold(dir, { name: "template-check", pagekitVersion: "workspace:*" });
await $`bunx tsc --noEmit -p .`.cwd(dir);
await $`bunx --bun vite build --logLevel error`.cwd(dir);
await rm(dir, { recursive: true, force: true });
console.log("✓ check-template: create-pagekit template typechecks and builds");
