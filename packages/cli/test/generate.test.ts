import { mkdtemp, mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { generate, ManifestError } from "../src";

async function fixture(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "pagekit-cli-"));
  for (const [rel, content] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, rel)), { recursive: true });
    await writeFile(path.join(dir, rel), content);
  }
  return dir;
}

describe("pagekit generate", () => {
  it("discovers folders with index.tsx + component.yaml/json", async () => {
    const cwd = await fixture({
      "blocks/hero/index.tsx": "export default () => null;",
      "blocks/hero/component.yaml": "label: Hero\nfields:\n  title: { type: text }\n",
      "blocks/call-to-action/index.tsx": "export default () => null;",
      "blocks/call-to-action/component.json": JSON.stringify({ name: "Cta" }),
      "blocks/code-only/index.tsx": "export default () => null;",
    });
    const r = await generate({ cwd, blocksDir: "blocks", outFile: "out/pagekit.generated.ts" });
    expect(r.map((c) => c.name)).toEqual(["Cta", "Hero"]);
    const out = await readFile(path.join(cwd, "out/pagekit.generated.ts"), "utf8");
    expect(out).toContain('import C1 from "../blocks/hero/index";');
  });

  it("fails on invalid manifests and duplicate formats", async () => {
    const cwd = await fixture({
      "blocks/a/index.tsx": "",
      "blocks/a/component.yaml": "name: lowercase\n",
      "blocks/b/index.tsx": "",
      "blocks/b/component.yaml": "",
      "blocks/b/component.json": "{}",
    });
    await expect(generate({ cwd, blocksDir: "blocks", outFile: "x.ts" })).rejects.toBeInstanceOf(ManifestError);
  });
});
