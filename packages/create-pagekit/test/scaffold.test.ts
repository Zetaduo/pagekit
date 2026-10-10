import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
// @ts-expect-error untyped .mjs
import { scaffold } from "../index.mjs";

describe("create-pagekit", () => {
  it("writes the template with variables filled in", async () => {
    const dir = path.join(await mkdtemp(path.join(tmpdir(), "cpk-")), "My Site");
    const files: string[] = await scaffold(dir, { pm: "bun", pagekitVersion: "^0.1.0" });
    expect(files).toEqual([".gitignore", "README.md", "index.html", "package.json", "src/editor.tsx", "src/kit.ts", "src/view.tsx", "tsconfig.json", "view.html", "vite.config.ts"]);
    const pkg = JSON.parse(await readFile(path.join(dir, "package.json"), "utf8"));
    expect(pkg.name).toBe("my-site");
    expect(pkg.dependencies.pagekit).toBe("^0.1.0");
    expect(await readFile(path.join(dir, "README.md"), "utf8")).toContain("bun run dev");
    for (const f of files) expect(await readFile(path.join(dir, f), "utf8")).not.toMatch(/\{\{\w+\}\}/);
  });
  it("refuses a non-empty directory", async () => {
    const dir = await mkdtemp(path.join(tmpdir(), "cpk-"));
    await writeFile(path.join(dir, "x"), "");
    await expect(scaffold(dir)).rejects.toThrow("not empty");
  });
});
