// jsdom gaps Puck touches at mount time.
class RO { observe() {} unobserve() {} disconnect() {} }
const g = globalThis as Record<string, unknown>;
g.ResizeObserver ??= RO;
g.IntersectionObserver ??= class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } };
if (typeof window !== "undefined" && !window.matchMedia) {
  window.matchMedia = (q: string) =>
    ({ matches: false, media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }) as MediaQueryList;
}
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
afterEach(cleanup);
