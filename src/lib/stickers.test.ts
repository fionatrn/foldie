import { describe, expect, it } from "vitest";
import { paperParts, solidParts, STICKER_LINE, STICKERS, stickerLine, stretchPath } from "./stickers";

describe("stretchPath", () => {
  it("moves the points to fill w × h about the middle, leaving the commands as they are", () => {
    expect(stretchPath("M0 0L32 16C16 32 32 32 16 16Z", 64, 32)).toBe("M-32 -16L32 0C0 16 32 16 0 0Z");
  });

  it("can read every drawing: only M, L, C and Z, with numbers in pairs", () => {
    for (const s of STICKERS)
      for (const d of s.paths) {
        expect(d).toMatch(/^[MLCZ\d.\s-]+$/);
        expect(d.match(/-?\d*\.?\d+/g)!.length % 2).toBe(0);
      }
  });
});

describe("stickerLine", () => {
  it("draws a small sticker's line in proportion to it, as fine as the app's icons", () => {
    expect(stickerLine(8, 10)).toBeCloseTo(8 * STICKER_LINE, 6);
  });

  it("keeps a big sticker's line fine: it never grows past 0.7 mm", () => {
    expect(stickerLine(60, 40)).toBe(0.7);
    expect(stickerLine(200, 200)).toBe(0.7);
  });
});

describe("the stickers", () => {
  it("include drawings for the boxes: a blossom, a sprig, a teacup, a slice of cake and cherries", () => {
    const ids = STICKERS.map((s) => s.id as string);
    for (const id of ["blossom", "sprig", "teacup", "cake", "cherries"]) expect(ids).toContain(id);
  });

  it("include botanical drawings, a leafy heart, a scalloped frame and cake layers to stretch along a wall", () => {
    const ids = STICKERS.map((s) => s.id as string);
    for (const id of ["fern", "mushroom", "clover", "berries", "leaf", "wreath", "frame", "layers"]) expect(ids).toContain(id);
  });

  it("are each drawn within the 32 grid, their lines a little in from its edge so they are not cut off", () => {
    for (const s of STICKERS)
      for (const [i, d] of s.paths.entries()) {
        // A filled part has no line to cut off: it may reach the edge.
        const filled = solidParts(s.id).includes(i) || paperParts(s.id).includes(i);
        for (const n of d.match(/-?\d*\.?\d+/g)!.map(Number)) {
          if (filled) {
            expect(n, s.id).toBeGreaterThanOrEqual(0);
            expect(n, s.id).toBeLessThanOrEqual(32);
            continue;
          }
          expect(n, s.id).toBeGreaterThanOrEqual(1);
          expect(n, s.id).toBeLessThanOrEqual(31);
        }
      }
  });
});
