#!/usr/bin/env node
// create-pagekit: scaffold a Vite + React app with the pagekit editor and public render.
import { cp, mkdir, readdir, readFile, rename, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const VERSION = JSON.parse(await readFile(path.join(here, "package.json"), "utf8")).version;

/** Scaffold into `dir`. Throws when `dir` exists and isn't empty. Returns the files written. */
export async function scaffold(dir, opts = {}) {
  const target = path.resolve(dir);
  const name = (opts.name ?? path.basename(target)).toLowerCase().replace(/[^a-z0-9-~._]+/g, "-");
  const exists = await stat(target).catch(() => null);
  if (exists && (await readdir(target)).length) throw new Error(`${dir} is not empty`);
  await mkdir(target, { recursive: true });
  await cp(path.join(here, "template"), target, { recursive: true });
  for (const [from, to] of [["_package.json", "package.json"], ["_gitignore", ".gitignore"]]) await rename(path.join(target, from), path.join(target, to));
  const vars = { name, pagekitVersion: opts.pagekitVersion ?? `^${VERSION}`, pm: opts.pm ?? "npm" };
  const written = [];
  const walk = async (d) => {
    for (const e of await readdir(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { await walk(p); continue; }
      const src = await readFile(p, "utf8");
      await writeFile(p, src.replace(/\{\{(\w+)\}\}/g, (m, k) => vars[k] ?? m));
      written.push(path.relative(target, p).split(path.sep).join("/"));
    }
  };
  await walk(target);
  return written.sort();
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const dir = process.argv[2];
  if (!dir || dir.startsWith("-")) {
    console.log("Usage: npm create pagekit@latest <dir>   (or: bun create pagekit <dir>)");
    process.exit(dir ? 0 : 1);
  }
  const ua = process.env.npm_config_user_agent ?? "";
  const pm = ua.startsWith("bun") ? "bun" : ua.startsWith("pnpm") ? "pnpm" : ua.startsWith("yarn") ? "yarn" : "npm";
  try {
    await scaffold(dir, { pm });
    console.log(`\n  Created ${dir}\n\n  cd ${dir}\n  ${pm} install\n  ${pm} run dev\n`);
  } catch (e) {
    console.error(`create-pagekit: ${e.message}`);
    process.exit(1);
  }
}
