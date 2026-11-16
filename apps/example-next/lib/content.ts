import "server-only";
import type { Data, PageEnvelope, Pagekit, Theme } from "@pagekitjs/core";
import { fetchPreview, fetchPublished, fetchSchema, fetchSiteTheme, type PreviewDocument } from "@pagekitjs/persistence";
import { liveEditorOrigin } from "./editor-origin";
import { nextAdapters } from "./next-adapters";
import { buildSiteKit } from "./site-kit";
import { getStorage } from "./server";

export function apiBase(): string | null {
  const value = process.env.PAGEKIT_API_URL?.replace(/\/$/, "");
  return value || null;
}

const g = globalThis as { __pkSiteKit?: Promise<Pagekit> };

/** One kit per process. A failed schema fetch is not cached, so the next request can try again. */
export function getSiteKit(): Promise<Pagekit> {
  g.__pkSiteKit ??= (async () => {
    try {
      const base = apiBase();
      const doc = base ? await fetchSchema({ baseUrl: base }) : null;
      return buildSiteKit(doc, nextAdapters);
    } catch (error) {
      g.__pkSiteKit = undefined;
      throw error;
    }
  })();
  return g.__pkSiteKit;
}

export async function loadTheme(): Promise<Theme | null> {
  const base = apiBase();
  if (base) return fetchSiteTheme({ baseUrl: base }).catch(() => null);
  const storage = await getStorage();
  return (await storage.getTheme?.())?.theme ?? null;
}

export interface LoadedPage {
  page: Data | PageEnvelope;
  theme: Theme | null;
  title: string;
  description?: string;
}

export async function loadPublished(slug: string): Promise<LoadedPage | null> {
  const base = apiBase();
  if (base) {
    const [published, theme] = await Promise.all([
      fetchPublished({ baseUrl: base, slug }),
      loadTheme(),
    ]);
    if (!published) return null;
    const description = typeof published.meta.description === "string" ? published.meta.description : undefined;
    return { page: published.data, theme, title: published.meta.title, ...(description ? { description } : {}) };
  }
  const storage = await getStorage();
  const page = await storage.getBySlug(slug, { published: true });
  if (!page?.published) return null;
  const theme = await loadTheme();
  const description = typeof page.published.meta.description === "string" ? page.published.meta.description : undefined;
  return { page, theme, title: page.published.meta.title, ...(description ? { description } : {}) };
}

/** Saved draft for a preview token. Remote API when `PAGEKIT_API_URL` is set, otherwise this app's storage. */
export async function loadPreview(token: string): Promise<PreviewDocument | null> {
  const base = apiBase();
  if (base) return fetchPreview({ baseUrl: base, token });
  const storage = await getStorage();
  const access = await storage.readPreview?.(token);
  if (!access) return null;
  const { published: _published, updatedBy: _updatedBy, ...draft } = access.page;
  return { ...draft, expiresAt: access.expiresAt };
}

export function previewEditorOrigin(query: string | undefined): string | null {
  return liveEditorOrigin(query, process.env.PAGEKIT_EDITOR_ORIGIN);
}
