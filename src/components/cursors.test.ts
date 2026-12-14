import { describe, expect, it } from "vitest";
import { CURSORS, cursorVariables, resizeCursor } from "./cursors";

/** The SVG drawn by a CSS cursor value `url("data:image/svg+xml,…") x y, keyword`. */
const svgOf = (value: string) => decodeURIComponent(value.match(/^url\("data:image\/svg\+xml,(.*)"\)/)![1]);

describe("foldie's own cursors", () => {
  it("shows each one 24 pixels square, like the system's own, points it at its hot spot and falls back to the system's", () => {
    expect(CURSORS.default).toMatch(/"\) 4 2, default$/);
    expect(CURSORS.pointer).toMatch(/"\) 10 2, pointer$/);
    expect(CURSORS.grab).toMatch(/"\) 12 12, grab$/);
    expect(CURSORS.grabbing).toMatch(/"\) 12 14, grabbing$/);
    expect(CURSORS.move).toMatch(/"\) 12 12, move$/);
    expect(CURSORS.text).toMatch(/"\) 12 12, text$/);
    expect(CURSORS.turn).toMatch(/"\) 12 12, alias$/);
    expect(CURSORS.notAllowed).toMatch(/"\) 12 12, not-allowed$/);
    expect(CURSORS.crosshair).toMatch(/"\) 12 12, crosshair$/);
    for (const value of Object.values(CURSORS)) expect(svgOf(value)).toMatch(/^<svg [^>]*width="24" height="24" viewBox="0 0 32 32"/);
  });

  it("draws them white with a graphite outline, the arrow heads in blush", () => {
    for (const value of Object.values(CURSORS)) {
      expect(svgOf(value)).toContain("#3A3836");
      expect(svgOf(value)).not.toContain("#000000");
    }
    expect(svgOf(CURSORS.move)).toContain("#F4B6C4");
    expect(svgOf(CURSORS.turn)).toContain("#F4B6C4");
    expect(svgOf(CURSORS.grab)).not.toContain("#F4B6C4");
  });

  it("turns the sizing arrow with the line it sizes along, ending in the nearest system arrow", () => {
    expect(resizeCursor(0)).toMatch(/"\) 12 12, ew-resize$/);
    expect(resizeCursor(45)).toMatch(/, nwse-resize$/);
    expect(resizeCursor(-90)).toMatch(/, ns-resize$/);
    expect(resizeCursor(135)).toMatch(/, nesw-resize$/);
    expect(svgOf(resizeCursor(30))).toContain('rotate(30 16 16)');
    expect(svgOf(resizeCursor(210))).toContain('rotate(30 16 16)');
    expect(svgOf(resizeCursor(0))).toContain("#F4B6C4");
  });

  it("hands every cursor to the page's styles as a CSS variable", () => {
    const css = cursorVariables();
    expect(css.startsWith(":root{")).toBe(true);
    expect(css).toContain(`--cursor-default:${CURSORS.default};`);
    expect(css).toContain(`--cursor-pointer:${CURSORS.pointer};`);
    expect(css).toContain(`--cursor-grabbing:${CURSORS.grabbing};`);
    expect(css).toContain(`--cursor-not-allowed:${CURSORS.notAllowed};`);
    expect(css).toContain(`--cursor-ew-resize:${resizeCursor(0)};`);
    expect(css).toContain(`--cursor-ns-resize:${resizeCursor(90)};`);
  });
});
