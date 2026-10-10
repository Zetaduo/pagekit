import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runStorageContract } from "@pagekitjs/persistence/testing";
import { describe, expect, it } from "vitest";
import { fileStorage } from "../lib/file-storage";

const fresh = () => path.join(mkdtempSync(path.join(tmpdir(), "pk-next-")), "pages.json");
runStorageContract("fileStorage (example-next)", () => fileStorage(fresh()));

describe("fileStorage", () => {
  it("persists across instances (server restarts)", async () => {
    const file = fresh();
    const a = fileStorage(file);
    const p = await a.create({ title: "A", slug: "a" });
    await a.publish(p.id, 1);
    expect(JSON.parse(readFileSync(file, "utf8"))).toHaveLength(1);
    const b = fileStorage(file);
    expect((await b.getBySlug("a", { published: true }))?.revision).toBe(2);
  });
});
