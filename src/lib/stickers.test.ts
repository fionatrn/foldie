import { describe, expect, it } from "vitest";
import { STICKER_LINE, STICKERS, stickerLine, stretchPath } from "./stickers";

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
