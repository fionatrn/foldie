import { describe, expect, it } from "vitest";
import { stickerOn } from "./design";
import { overlap } from "./templates";
import type { Face, Vec2 } from "./net";
import { lineOf, paperParts, pipedParts, solidParts, STICKER_LINE, stickerLine, STICKERS, stretchPath } from "./stickers";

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

describe("a sticker put on a page", () => {
  const face: Face = { id: "wall", name: "Wall", points: [[0, 0], [60, 0], [60, 40], [0, 40]] };

  it("runs from edge to edge where it is drawn for that, low as a band", () => {
    for (const id of ["icing", "roof-icing", "candy-stripe"] as const) {
      const el = stickerOn(face, id);
      expect(el.w, id).toBe(60);
      expect(el.h, id).toBeLessThan(40);
    }
  });

  it("is a small square otherwise", () => {
    const el = stickerOn(face, "peppermint");
    expect(el.w).toBe(el.h);
    expect(el.w).toBeLessThan(20);
  });
});

describe("a sticker drawn to run across a page", () => {
  it("has as fine a line as a square one as wide, though it is low", () => {
    expect(lineOf({ sticker: "icing", w: 30, h: 4 })).toBe(stickerLine(30, 30));
    expect(lineOf({ sticker: "star", w: 30, h: 4 })).toBe(stickerLine(30, 4));
  });
});

describe("the stickers", () => {
  it("draw the wrapped sweet's stripes as piped lines, as on the lollipop, not as white areas", () => {
    expect(pipedParts("peppermint").length).toBeGreaterThan(0);
    expect(paperParts("peppermint")).toEqual([]);
  });

  it("include drawings for the boxes: a blossom, a sprig, a teacup, a slice of cake and cherries", () => {
    const ids = STICKERS.map((s) => s.id as string);
    for (const id of ["blossom", "sprig", "teacup", "cake", "cherries"]) expect(ids).toContain(id);
  });

  it("include botanical drawings, a leafy heart, a scalloped frame and cake layers to stretch along a wall", () => {
    const ids = STICKERS.map((s) => s.id as string);
    for (const id of ["fern", "mushroom", "clover", "berries", "leaf", "wreath", "frame", "layers"]) expect(ids).toContain(id);
  });

  it("include drawings for a gingerbread house: its man, sweets, icing, a window and a door", () => {
    const ids = STICKERS.map((s) => s.id as string);
    for (const id of ["gingerbread", "candy-cane", "peppermint", "snowflake", "icing", "roof-icing", "candy-stripe", "sweet-window", "sweet-door", "lollipop", "holly", "flourish", "curls", "heart-spray", "beads"]) expect(ids).toContain(id);
  });

  it("include drawings for a milk carton: a cow, chocolate, a bottle, a splash, a wave of milk and a barcode", () => {
    const ids = STICKERS.map((s) => s.id as string);
    for (const id of ["cow", "chocolate", "cocoa-bean", "milk-bottle", "mini-carton", "splash", "milk-drop", "milk-wave", "barcode"]) expect(ids).toContain(id);
  });

  it("draw the splash as five drops side by side, none on another, each its own size, all leaning the same way", () => {
    const drops = STICKERS.find((s) => (s.id as string) === "splash")!.paths[0].split("Z").filter(Boolean).map((d) => {
      const n = d.match(/-?\d*\.?\d+/g)!.map(Number);
      return Array.from({ length: n.length / 2 }, (_, i): Vec2 => [n[2 * i], n[2 * i + 1]]);
    });
    expect(drops).toHaveLength(5);
    // From its point to its round end: up and to the right.
    const ways = drops.map((d) => [d[6][0] - d[0][0], d[0][1] - d[6][1]]);
    const leans = ways.map(([x, y]) => (Math.atan2(x, y) * 180) / Math.PI);
    for (const l of leans) expect(l).toBeGreaterThan(15);
    expect(Math.max(...leans) - Math.min(...leans)).toBeLessThan(5);
    const longs = ways.map(([x, y]) => Math.hypot(x, y)).sort((a, b) => a - b);
    longs.slice(1).forEach((l, i) => expect(l - longs[i]).toBeGreaterThan(1));
    // Where each curve starts and ends lies on its outline.
    const outline = (d: Vec2[]) => d.filter((_, i) => i % 3 === 0).slice(0, -1);
    drops.forEach((a, i) => drops.slice(i + 1).forEach((b) => expect(overlap(outline(a), outline(b))).toBe(false)));
  });

  it("draw the milk's wave to go on from page to page: it ends as high as it begins", () => {
    const [wave] = STICKERS.find((s) => (s.id as string) === "milk-wave")!.paths;
    const n = wave.match(/-?\d*\.?\d+/g)!.map(Number);
    const top = (x: number) => Math.min(...n.filter((v, i) => i % 2 && n[i - 1] === x));
    expect(top(0)).toBeGreaterThan(0);
    expect(top(32)).toBeCloseTo(top(0), 2);
  });

  it("draw the snowflake and the icing's ornaments in lines alone, as the star or the heart are", () => {
    for (const id of ["snowflake", "flourish", "curls", "heart-spray"]) expect([...solidParts(id), ...paperParts(id)], id).toEqual([]);
  });

  it("close the lollipop's swirl: its line ends where it has been before", () => {
    const { paths, piped } = STICKERS.find((s) => s.id === "lollipop") as { paths: readonly string[]; piped: readonly number[] };
    const n = paths[piped[0]].match(/-?\d*\.?\d+/g)!.map(Number);
    const pts = Array.from({ length: n.length / 2 }, (_, i) => [n[2 * i], n[2 * i + 1]]);
    const [x, y] = pts[pts.length - 1];
    const before = pts.slice(0, -10).map((p) => Math.hypot(p[0] - x, p[1] - y));
    expect(Math.min(...before)).toBeLessThan(0.1);
  });

  it("keep the lollipop's stick behind its sweet: drawn first, from the edge down", () => {
    const { paths, solid } = STICKERS.find((s) => s.id === "lollipop") as { paths: readonly string[]; solid: readonly number[] };
    const ys = (d: string) => d.match(/-?\d*\.?\d+/g)!.map(Number).filter((_, i) => i % 2);
    const [disc, stick] = [ys(paths[solid[0]]), ys(paths[0])];
    expect(solid[0]).toBeGreaterThan(0);
    expect(Math.min(...stick)).toBeGreaterThanOrEqual(Math.max(...disc));
    // As long as three quarters of the sweet, at the least.
    expect(Math.max(...stick) - Math.min(...stick)).toBeGreaterThan((Math.max(...disc) - Math.min(...disc)) * 0.75);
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
