import { describe, expect, it } from "vitest";
import type { Storage } from "../contracts";
import { ConflictError } from "../errors";

/** Contract suite integrators run against their own Storage (roadmap §11.5). Minimal for now. */
export function runStorageContract(name: string, factory: () => Storage | Promise<Storage>): void {
  describe(`Storage contract: ${name}`, () => {
    it("creates, reads and looks up by slug", async () => {
      const s = await factory();
      const p = await s.create({ title: "Home", slug: "home" });
      expect((await s.get(p.id))?.meta.slug).toBe("home");
      expect((await s.getBySlug("home"))?.id).toBe(p.id);
    });
    it("enforces optimistic concurrency", async () => {
      const s = await factory();
      const p = await s.create({ title: "A", slug: "a" });
      const saved = await s.saveDraft(p.id, { data: { root: { props: {} }, content: [] } }, p.revision);
      expect(saved.revision).toBe(p.revision + 1);
      await expect(s.saveDraft(p.id, { data: saved.draft }, p.revision)).rejects.toBeInstanceOf(ConflictError);
    });
    it("publishes an isolated snapshot", async () => {
      const s = await factory();
      const p = await s.create({ title: "B", slug: "b" });
      const pub = await s.publish(p.id, p.revision);
      expect(pub.published?.revision).toBe(pub.revision);
      expect((await s.getBySlug("b", { published: true }))?.id).toBe(p.id);
    });
  });
}
