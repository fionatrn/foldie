// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cssBox, cssPoint, zoomOf } from "./zoom";

/** An element the browser draws at `zoom` (0.8 on a tablet or laptop), placed on screen at `rect`. */
function drawn(zoom: number | undefined, rect = { left: 100, top: 40, width: 400, height: 200 }) {
  const el = document.createElement("div");
  if (zoom !== undefined) Object.defineProperty(el, "currentCSSZoom", { value: zoom });
  el.getBoundingClientRect = () =>
    ({ ...rect, right: rect.left + rect.width, bottom: rect.top + rect.height, x: rect.left, y: rect.top, toJSON() {} }) as DOMRect;
  return el;
}

afterEach(() => {
  document.documentElement.style.zoom = "";
});

describe("zoomOf", () => {
  it("is 1 where nothing is zoomed", () => {
    expect(zoomOf(drawn(undefined))).toBe(1);
  });

  it("is the element's own zoom where the browser tells it", () => {
    expect(zoomOf(drawn(0.8))).toBe(0.8);
  });

  it("falls back to the page's zoom where the browser cannot tell an element's own", () => {
    document.documentElement.style.zoom = "0.8";
    expect(zoomOf(drawn(undefined))).toBe(0.8);
  });
});

describe("cssPoint", () => {
  it("is the pointer's place in the element's own pixels, from its top left", () => {
    expect(cssPoint(drawn(1), { clientX: 180, clientY: 60 })).toEqual([80, 20]);
  });

  it("undoes the zoom: 80 screen pixels in are 100 of the element's", () => {
    expect(cssPoint(drawn(0.8), { clientX: 180, clientY: 60 })).toEqual([100, 25]);
  });
});

describe("cssBox", () => {
  it("is the element's box on screen in its own pixels", () => {
    expect(cssBox(drawn(0.8))).toEqual({ left: 125, top: 50, right: 625, bottom: 300, width: 500, height: 250 });
  });
});
