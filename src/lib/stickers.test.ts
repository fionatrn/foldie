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
