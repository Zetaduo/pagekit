import { describe, expect, it } from "vitest";
import {
  allSucceeded,
  DependencyCycleError,
  type Outcome,
  publishOrder,
  type ReleasePackage,
  runPublish,
  summaryTable,
  versionAtLeast,
  workspaceDeps,
} from "../release-plan";

const pkg = (name: string, deps: string[] = [], version = "0.2.0"): ReleasePackage => ({ name, version, deps });

// The real graph of the 0.2.0 release (dependencies + peer + optional; create-pagekit's template installs kit).
const pagekit = [
  pkg("@pagekitjs/kit", ["@pagekitjs/blocks", "@pagekitjs/core", "@pagekitjs/editor", "@pagekitjs/fields", "@pagekitjs/persistence", "@pagekitjs/render"]),
  pkg("@pagekitjs/editor", ["@pagekitjs/core", "@pagekitjs/fields", "@pagekitjs/persistence"]),
  pkg("@pagekitjs/cli", ["@pagekitjs/core", "@pagekitjs/persistence"]),
  pkg("create-pagekit", ["@pagekitjs/kit"], "0.1.1"),
  pkg("@pagekitjs/blocks", ["@pagekitjs/core"]),
  pkg("@pagekitjs/render", ["@pagekitjs/core"]),
  pkg("@pagekitjs/fields", ["@pagekitjs/core"]),
  pkg("@pagekitjs/persistence", ["@pagekitjs/core"]),
  pkg("@pagekitjs/core"),
];
const names = (list: { name: string }[]) => list.map((p) => p.name);

describe("workspaceDeps", () => {
  const ws = new Set(["@pagekitjs/core", "@pagekitjs/fields", "@pagekitjs/kit", "@pagekitjs/blocks"]);
  it("takes dependencies, peerDependencies and optionalDependencies on workspace packages, not devDependencies", () => {
    expect(
      workspaceDeps(
        "@pagekitjs/editor",
        ws,
        {
          dependencies: { "@pagekitjs/core": "workspace:^", zod: "catalog:" },
          peerDependencies: { "@pagekitjs/fields": "workspace:^", react: "^19" },
          optionalDependencies: { "@pagekitjs/kit": "workspace:^" },
          devDependencies: { "@pagekitjs/blocks": "workspace:*" },
        } as never,
      ),
    ).toEqual(["@pagekitjs/core", "@pagekitjs/fields", "@pagekitjs/kit"]);
  });
  it("merges several manifests (a scaffolder's template), dedupes, ignores self and null fields", () => {
    expect(
      workspaceDeps("@pagekitjs/kit", ws, { dependencies: { "@pagekitjs/kit": "workspace:^", "@pagekitjs/core": "1" }, peerDependencies: null }, { dependencies: { "@pagekitjs/core": "^1" } }, undefined),
    ).toEqual(["@pagekitjs/core"]);
  });
});

describe("publishOrder", () => {
  it("puts core first and kit, then create-pagekit, last", () => {
    expect(names(publishOrder(pagekit))).toEqual([
      "@pagekitjs/core",
      "@pagekitjs/blocks",
      "@pagekitjs/fields",
      "@pagekitjs/persistence",
      "@pagekitjs/cli",
      "@pagekitjs/editor",
      "@pagekitjs/render",
      "@pagekitjs/kit",
      "create-pagekit",
    ]);
  });
  it("every package comes after its dependencies, whatever the input order", () => {
    for (const input of [pagekit, [...pagekit].reverse(), [...pagekit].sort((a, b) => a.name.localeCompare(b.name))]) {
      const order = names(publishOrder(input));
      expect(order).toEqual(names(publishOrder(pagekit))); // deterministic
      for (const p of input) for (const d of p.deps) expect(order.indexOf(d)).toBeLessThan(order.indexOf(p.name));
    }
  });
  it("ignores deps that aren't released packages", () => {
    expect(names(publishOrder([pkg("b", ["a", "private-tool"]), pkg("a")]))).toEqual(["a", "b"]);
  });
  it("fails on a cycle and names it", () => {
    const run = () => publishOrder([pkg("a", ["c"]), pkg("b", ["a"]), pkg("c", ["b"]), pkg("d"), pkg("e", ["a"])]);
    expect(run).toThrow(DependencyCycleError);
    expect(run).toThrow("a -> c -> b -> a");
  });
  it("fails on a self-dependency and on duplicate names", () => {
    expect(() => publishOrder([pkg("a", ["a"])])).toThrow("a -> a");
    expect(() => publishOrder([pkg("a"), pkg("a")])).toThrow(/duplicate/);
  });
});

describe("runPublish", () => {
  const publisher = (fail: string[], exists: string[] = []) => {
    const calls: string[] = [];
    const publish = async (p: ReleasePackage): Promise<Outcome> => {
      calls.push(p.name);
      if (exists.includes(p.name)) return { status: "exists" };
      if (fail.includes(p.name)) return { status: "failed", detail: "npm publish failed (E404)" };
      return { status: "published" };
    };
    return { calls, publish };
  };

  it("publishes everything in order when nothing fails", async () => {
    const { calls, publish } = publisher([]);
    const results = await runPublish(pagekit, publish);
    expect(calls).toEqual(names(publishOrder(pagekit)));
    expect(results.every((r) => r.status === "published")).toBe(true);
    expect(allSucceeded(results)).toBe(true);
  });

  it("the 0.2.0 incident: create-pagekit failing no longer stops the others", async () => {
    const { calls, publish } = publisher(["create-pagekit"]);
    const results = await runPublish(pagekit, publish);
    expect(calls).toHaveLength(9);
    expect(results.at(-1)).toMatchObject({ name: "create-pagekit", status: "failed" });
    expect(results.filter((r) => r.status === "published")).toHaveLength(8);
    expect(allSucceeded(results)).toBe(false);
  });

  it("skips the transitive dependents of a failed package and keeps publishing the rest", async () => {
    const { calls, publish } = publisher(["@pagekitjs/fields"]);
    const results = await runPublish(pagekit, publish);
    const status = Object.fromEntries(results.map((r) => [r.name, r.status]));
    expect(status).toEqual({
      "@pagekitjs/core": "published",
      "@pagekitjs/blocks": "published",
      "@pagekitjs/fields": "failed",
      "@pagekitjs/persistence": "published",
      "@pagekitjs/render": "published",
      "@pagekitjs/cli": "published",
      "@pagekitjs/editor": "skipped",
      "@pagekitjs/kit": "skipped",
      "create-pagekit": "skipped",
    });
    // Skipped packages never reach npm.
    expect(calls).not.toContain("@pagekitjs/editor");
    expect(calls).not.toContain("@pagekitjs/kit");
    expect(calls).not.toContain("create-pagekit");
    // The reason names the root failure, also through another skipped package (create-pagekit → kit → fields).
    for (const n of ["@pagekitjs/editor", "@pagekitjs/kit", "create-pagekit"])
      expect(results.find((r) => r.name === n)?.detail).toBe("skipped because @pagekitjs/fields failed");
  });

  it("names every failed dependency", async () => {
    const { publish } = publisher(["@pagekitjs/fields", "@pagekitjs/persistence"]);
    const results = await runPublish(pagekit, publish);
    expect(results.find((r) => r.name === "@pagekitjs/kit")?.detail).toBe("skipped because @pagekitjs/fields, @pagekitjs/persistence failed");
    expect(results.find((r) => r.name === "@pagekitjs/cli")?.detail).toBe("skipped because @pagekitjs/persistence failed");
  });

  it("a failing core skips everything that depends on it, and an unrelated package still publishes", async () => {
    const { calls, publish } = publisher(["@pagekitjs/core"]);
    const results = await runPublish([...pagekit, pkg("standalone")], publish);
    expect(calls).toEqual(["@pagekitjs/core", "standalone"]);
    expect(results.filter((r) => r.status === "skipped")).toHaveLength(8);
  });

  it("versions already on npm count as success for their dependents (the re-run case)", async () => {
    const already = ["@pagekitjs/core", "@pagekitjs/blocks", "@pagekitjs/editor", "@pagekitjs/cli", "@pagekitjs/kit"];
    const { publish } = publisher([], already);
    const results = await runPublish(pagekit, publish);
    expect(results.filter((r) => r.status === "exists").map((r) => r.name).sort()).toEqual([...already].sort());
    expect(results.filter((r) => r.status === "published")).toHaveLength(4);
    expect(allSucceeded(results)).toBe(true);
  });

  it("treats a throwing publisher as a failure of that package", async () => {
    const results = await runPublish([pkg("a"), pkg("b", ["a"])], async () => {
      throw new Error("boom");
    });
    expect(results).toEqual([
      { name: "a", version: "0.2.0", status: "failed", detail: "boom" },
      { name: "b", version: "0.2.0", status: "skipped", detail: "skipped because a failed" },
    ]);
  });
});

describe("summaryTable", () => {
  it("lists every package with its result and totals", async () => {
    const results = await runPublish([pkg("a"), pkg("b", ["a"]), pkg("c"), pkg("d")], async (p) =>
      p.name === "a" ? { status: "failed", detail: "npm publish failed (E404)\nmore" } : p.name === "c" ? { status: "exists" } : { status: "published", detail: "--tag latest" },
    );
    const table = summaryTable(results);
    expect(table).toContain("FAILED          npm publish failed (E404)");
    expect(table).not.toContain("more");
    expect(table).toMatch(/b\s+0\.2\.0\s+skipped\s+skipped because a failed/);
    expect(table).toMatch(/c\s+0\.2\.0\s+already on npm/);
    expect(table).toMatch(/d\s+0\.2\.0\s+published\s+--tag latest/);
    expect(table.split("\n").at(-1)).toBe("release: 1 published, 1 already on npm, 1 failed, 1 skipped");
  });
});

describe("versionAtLeast", () => {
  it.each([
    ["11.5.1", true],
    ["11.6.0", true],
    ["12.0.0", true],
    ["11.5.0", false],
    ["10.9.2", false],
    ["v11.10.0", true],
    ["11.5.1-pre.0", true],
  ])("%s >= 11.5.1 → %s", (v, ok) => expect(versionAtLeast(v, "11.5.1")).toBe(ok));
});
