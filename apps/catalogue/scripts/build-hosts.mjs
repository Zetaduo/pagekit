// Builds the host stylesheets of the CSS host matrix (Phase 7) into public/hosts/: Tailwind v3 and v4 hosts
// (scanning hosts/fragment.html), Bootstrap 5 and a hostile plain global stylesheet.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import postcss from "postcss";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "public/hosts");
await mkdir(out, { recursive: true });
const fragment = path.join(root, "hosts/fragment.html");

const tw3 = require("tailwindcss3");
const v3 = await postcss([tw3({ content: [fragment], corePlugins: {} })]).process("@tailwind base;\n@tailwind components;\n@tailwind utilities;", { from: undefined });
await writeFile(path.join(out, "tw3.css"), v3.css);

const tw4 = (await import("@tailwindcss/postcss")).default;
const src = path.join(root, "hosts/tw4.css");
const v4 = await postcss([tw4()]).process(await readFile(src, "utf8"), { from: src });
await writeFile(path.join(out, "tw4.css"), v4.css);

await copyFile(require.resolve("bootstrap/dist/css/bootstrap.min.css"), path.join(out, "bootstrap.css"));
await copyFile(path.join(root, "hosts/global.css"), path.join(out, "global.css"));
console.log("build-hosts: tw3, tw4, bootstrap, global →", path.relative(process.cwd(), out));
