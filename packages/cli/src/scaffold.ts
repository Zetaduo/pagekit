import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadConfig } from "./config";
import type { RunOptions } from "./generate";

const pascal = (s: string) => s.replace(/(^|[-_\s]+)(\w)/g, (_m, _s: string, c: string) => c.toUpperCase());
const kebab = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, "$1-$2").replace(/[\s_]+/g, "-").toLowerCase();

export type ManifestFormat = "yaml" | "json" | "ts";

/** `pagekit new block <name>`: folder with index.tsx + a manifest (+ nothing else). Returns created files. */
export async function newBlock(name: string, opts: RunOptions & { format?: ManifestFormat } = {}): Promise<string[]> {
  const cfg = await loadConfig(opts);
  const folder = kebab(name);
  const Name = pascal(folder);
  const dir = path.join(cfg.blocksDir, folder);
  if (existsSync(dir)) throw new Error(`pagekit: ${path.relative(cfg.cwd, dir)} already exists`);
  await mkdir(dir, { recursive: true });
  const index = path.join(dir, "index.tsx");
  // Styled with site tokens via inline styles: works whether or not the host runs Tailwind.
  await writeFile(index, `export interface ${Name}Props {\n  title: string;\n}\n\nexport default function ${Name}({ title }: ${Name}Props) {\n  return (\n    <section data-pk="${Name}" style={{ padding: "var(--pagekit-space-8) var(--pagekit-space-4)" }}>\n      <h2 style={{ margin: 0, fontFamily: "var(--pagekit-font-heading)", color: "var(--pagekit-color-fg)" }}>{title}</h2>\n    </section>\n  );\n}\n`);
  const manifest = { schemaVersion: 1, name: Name, label: Name.replace(/([a-z])([A-Z])/g, "$1 $2"), category: "other", icon: "square", fields: { title: { type: "text", label: "Title", default: Name } } };
  const format = opts.format ?? "yaml";
  let file: string;
  if (format === "json") {
    file = path.join(dir, "component.json");
    await writeFile(file, `${JSON.stringify(manifest, null, 2)}\n`);
  } else if (format === "ts") {
    file = path.join(dir, "component.ts");
    await writeFile(file, `import { defineManifest } from "@pagekitjs/core/manifest";\n\nexport default defineManifest(${JSON.stringify(manifest, null, 2)});\n`);
  } else {
    file = path.join(dir, "component.yaml");
    await writeFile(file, `# yaml-language-server: $schema=https://unpkg.com/@pagekitjs/core/schema/component.schema.json\nschemaVersion: 1\nname: ${Name}\nlabel: ${manifest.label}\ncategory: other\nicon: square\nfields:\n  title:\n    type: text\n    label: Title\n    default: ${Name}\n`);
  }
  return [index, file];
}

/** `pagekit new field <type>`: fields/<type>/index.tsx with a defineField skeleton. */
export async function newField(type: string, opts: RunOptions = {}): Promise<string[]> {
  const cfg = await loadConfig(opts);
  const t = kebab(type);
  const dir = path.join(cfg.fieldsDir, t);
  if (existsSync(dir)) throw new Error(`pagekit: ${path.relative(cfg.cwd, dir)} already exists`);
  await mkdir(dir, { recursive: true });
  const index = path.join(dir, "index.tsx");
  await writeFile(index, `"use client";\nimport { defineField } from "@pagekitjs/core";\n\nexport default defineField<string>({\n  type: "${t}",\n  defaultValue: "",\n  render: ({ name, value, onChange, readOnly }) => (\n    <input id={name} value={value ?? ""} readOnly={readOnly} onChange={(e) => onChange(e.currentTarget.value)} />\n  ),\n});\n`);
  return [index];
}
