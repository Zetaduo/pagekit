import { memoryMedia, type MediaItem } from "@pagekitjs/persistence";
import type { MediaSource } from "@pagekitjs/fields";

// Playground media library (#22): an in-memory library seeded with inline SVGs (no network in tests),
// plus a custom "Patterns" tab showing how hosts add their own sources.
const svg = (a: string, b: string, label: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="1200" height="800" fill="url(#g)"/><circle cx="880" cy="300" r="160" fill="#fff" fill-opacity=".18"/><text x="80" y="720" font-family="Inter, sans-serif" font-size="72" font-weight="600" fill="#fff">${label}</text></svg>`)}`;
const SEED: Array<[string, string, string, string]> = [
  ["Mountains", "#1e3a8a", "#38bdf8", "mountains.svg"],
  ["Sunset", "#be185d", "#f59e0b", "sunset.svg"],
  ["Forest", "#14532d", "#4ade80", "forest.svg"],
  ["Ocean", "#0c4a6e", "#22d3ee", "ocean.svg"],
  ["Desert", "#92400e", "#fde68a", "desert.svg"],
  ["Night", "#0f172a", "#6366f1", "night.svg"],
];
export const playgroundMedia = memoryMedia({
  accept: ["image/"],
  maxBytes: 5 * 1024 * 1024,
  items: SEED.map(([label, a, b, name], i): MediaItem => ({
    id: `seed-${i}`, src: svg(a, b, label), type: "image", name, alt: `${label} illustration`, width: 1200, height: 800, mime: "image/svg+xml",
    createdAt: new Date(Date.UTC(2026, 0, 1, 0, SEED.length - i)).toISOString(),
  })),
});

export const patternSource: MediaSource = {
  id: "patterns",
  label: "Patterns",
  render: ({ select }) => (
    <div className="grid grid-cols-4 gap-2 p-4" data-pk-source="patterns">
      {[["#6366f1", "#a855f7"], ["#ef4444", "#f97316"], ["#10b981", "#06b6d4"], ["#334155", "#94a3b8"]].map(([a, b], i) => (
        <button key={i} type="button" aria-label={`Pattern ${i + 1}`} className="aspect-square overflow-hidden rounded-ui-md border border-ui-divider focus-visible:ring-2 focus-visible:ring-ui-accent focus-visible:outline-none"
          onClick={() => select([{ id: `pattern-${i}`, src: svg(a!, b!, `Pattern ${i + 1}`), type: "image", name: `pattern-${i + 1}.svg`, alt: `Pattern ${i + 1}`, width: 1200, height: 800, createdAt: new Date(0).toISOString() }])}>
          <img src={svg(a!, b!, "")} alt="" className="size-full object-cover" />
        </button>
      ))}
    </div>
  ),
};
