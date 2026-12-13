import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => cleanup());

// jsdom has no pointer capture; the turnable previews call it on pointer down.
Element.prototype.setPointerCapture ??= () => {};
Element.prototype.releasePointerCapture ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

// jsdom has no matchMedia either; the shelf asks it on every pointer down. Reduced motion counts as on, as it did
// while matchMedia was missing, so zooms and turns land at once; every other query is off (a laptop, not a phone).
window.matchMedia ??= (query: string) =>
  ({
    matches: query.includes("prefers-reduced-motion: reduce"),
    media: query,
    addEventListener() {},
    removeEventListener() {},
  }) as unknown as MediaQueryList;
