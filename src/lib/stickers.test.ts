import { describe, expect, it } from "vitest";
import { STICKERS, stretchPath } from "./stickers";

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

describe("the stickers", () => {
  it("include drawings for the boxes: a blossom, a sprig, a teacup, a slice of cake and cherries", () => {
    const ids = STICKERS.map((s) => s.id as string);
    for (const id of ["blossom", "sprig", "teacup", "cake", "cherries"]) expect(ids).toContain(id);
  });

  it("include botanical drawings, a leafy heart, a scalloped frame and cake layers to stretch along a wall", () => {
    const ids = STICKERS.map((s) => s.id as string);
    for (const id of ["fern", "mushroom", "clover", "berries", "leaf", "wreath", "frame", "layers"]) expect(ids).toContain(id);
  });

  it("are each drawn within the 32 grid, a little in from its edge so the line is not cut off", () => {
    for (const s of STICKERS)
      for (const d of s.paths) for (const n of d.match(/-?\d*\.?\d+/g)!.map(Number)) {
        expect(n, s.id).toBeGreaterThanOrEqual(1);
        expect(n, s.id).toBeLessThanOrEqual(31);
      }
  });
});
