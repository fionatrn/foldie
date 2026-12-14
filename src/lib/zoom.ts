// On a tablet or laptop the whole page is drawn smaller (`zoom` on the root, globals.css).
// The browser reports pointers and getBoundingClientRect on screen, but an element is laid out,
// sized and moved in its own CSS pixels: these turn the one into the other.

import type { Vec2 } from "./net";

/** Screen pixels per CSS pixel of `el`: below 1 where the page is zoomed out, 1 elsewhere. */
export function zoomOf(el: Element): number {
  const own = (el as Element & { currentCSSZoom?: number }).currentCSSZoom;
  if (typeof own === "number" && own > 0) return own;
  // Browsers without currentCSSZoom: the page's zoom, the one zoom foldie sets.
  if (typeof getComputedStyle !== "function") return 1;
  const root = document.documentElement;
  const page = parseFloat(getComputedStyle(root).zoom || root.style.zoom);
  return page > 0 ? page : 1;
}

/** A pointer's place in `el`'s own CSS pixels, from its top left corner. */
export function cssPoint(el: Element, at: { clientX: number; clientY: number }): Vec2 {
  const r = el.getBoundingClientRect();
  const z = zoomOf(el);
  return [(at.clientX - r.left) / z, (at.clientY - r.top) / z];
}

/** `el`'s box on screen, in its own CSS pixels (for placing things beside it, or measuring it). */
export function cssBox(el: Element) {
  const r = el.getBoundingClientRect();
  const z = zoomOf(el);
  return { left: r.left / z, top: r.top / z, right: r.right / z, bottom: r.bottom / z, width: r.width / z, height: r.height / z };
}
