/**
 * Spike (d, part 2): the <PageRender> import graph under the `react-server` condition.
 * Bundles a server entry with Vite (Rolldown) using RSC resolve conditions and records every module.
 */
import path from "node:path";
import { build, type Plugin } from "vite";
import { describe, expect, it } from "vitest";

async function graph(conditions: string[]): Promise<string[]> {
  const ids = new Set<string>();
  const collect: Plugin = { name: "collect", moduleParsed: (info) => void ids.add(info.id) };
  await build({
    configFile: false,
    logLevel: "silent",
    root: path.resolve(import.meta.dirname, ".."),
    resolve: { conditions, externalConditions: conditions },
    ssr: { noExternal: true, resolve: { conditions, externalConditions: conditions } },
    plugins: [collect],
    build: {
      ssr: path.resolve(import.meta.dirname, "../fixtures/rsc/entry.tsx"),
      write: false,
      rolldownOptions: { external: [/^react($|\/)/, /^react-dom($|\/)/], onwarn: () => {} },
    },
  });
  return [...ids].map((id) => id.split(path.sep).join("/"));
}

describe("RSC import graph of @pagekitjs/render", () => {
  it("resolves Puck's rsc build and never touches editor code under react-server", async () => {
    const ids = await graph(["react-server", "import", "module", "default"]);
    expect(ids.some((id) => id.includes("@puckeditor/core/dist/rsc.mjs"))).toBe(true);
    expect(ids.filter((id) => id.includes("@puckeditor/core/dist/index.mjs"))).toEqual([]);
    expect(ids.filter((id) => /packages\/editor|@pagekitjs\/editor/.test(id))).toEqual([]);
    expect(ids.filter((id) => /\.css($|\?)/.test(id))).toEqual([]);
  });

  it("control: without react-server, Puck's full client build is pulled in", async () => {
    const ids = await graph(["import", "module", "default"]);
    expect(ids.some((id) => id.includes("@puckeditor/core/dist/index.mjs"))).toBe(true);
  });
});
