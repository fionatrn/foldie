import { describe, expect, it } from "vitest";
import { stickerOn } from "./design";
import type { Face, Vec2 } from "./net";
import { lineOf, paperParts, pipedParts, solidParts, stickerLine, STICKERS, stretchPath } from "./stickers";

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
  it("lets a large sticker's line grow with it, as wide as the strokes of a text half its size", () => {
    expect(stickerLine(60, 40)).toBeCloseTo(20 * 0.0566);
  });

  it("gets finer slowly on small ones, by the shorter side: an eighth as large, half as wide", () => {
    expect(stickerLine(20, 30)).toBeCloseTo(0.566);
    expect(stickerLine(2.5, 30)).toBeCloseTo(0.283);
  });

  it("comes in whole thousandths of a millimetre, so the server and every browser write the same width", () => {
    // Two sizes from the templates page whose widths Node and Chrome ended differently, in the 16th digit.
    for (const [side, width] of [[16.128, 0.527], [7.56, 0.409]]) expect(stickerLine(side, 40)).toBe(width);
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
  it("has the line of a square one as wide, though it is low, up to 0.7 mm", () => {
    expect(lineOf({ sticker: "icing", w: 20, h: 4 })).toBe(stickerLine(20, 20));
    expect(lineOf({ sticker: "icing", w: 90, h: 4 })).toBe(0.7);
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

  it("draw the splash as five drops fanning out from one spot, none on another: the second the biggest, then the fourth, third, first and fifth", () => {
    const drops = STICKERS.find((s) => (s.id as string) === "splash")!.paths[0].split("Z").filter(Boolean).map((d) => {
      const n = d.match(/-?\d*\.?\d+/g)!.map(Number);
      return Array.from({ length: n.length / 2 }, (_, i): Vec2 => [n[2 * i], n[2 * i + 1]]);
    });
    expect(drops).toHaveLength(5);
    // From its point to its round end.
    const ways = drops.map((d) => [d[6][0] - d[0][0], d[0][1] - d[6][1]]);
    const leans = ways.map(([x, y]) => (Math.atan2(x, y) * 180) / Math.PI);
    leans.slice(1).forEach((l, i) => expect(l - leans[i]).toBeGreaterThan(15));
    // The fan as a whole leans to the right.
    expect(leans.reduce((a, b) => a + b) / 5).toBeGreaterThan(10);
    // All but the middle one bend outwards on their way: they set off steeper than they end up.
    drops.forEach((d, i) => {
      const start = [d[1], d[11]].reduce((sum, c) => sum + Math.atan2(c[0] - d[0][0], d[0][1] - c[1]) / 2, 0) * (180 / Math.PI);
      if (i !== 2) expect((leans[i] - start) * Math.sign(leans[i]), `drop ${i + 1}`).toBeGreaterThan(8);
    });
    // Their points lie close round the spot they come from.
    const [xs, ys] = [0, 1].map((k) => drops.map((d) => d[0][k]));
    expect(Math.max(...xs) - Math.min(...xs)).toBeLessThan(8);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(8);
    const size = ways.map(([x, y]) => Math.hypot(x, y));
    expect([1, 2, 3, 4, 5].sort((a, b) => size[b - 1] - size[a - 1])).toEqual([2, 4, 3, 1, 5]);
    // Fitted to each other: between any two neighbours runs one gap, as wide all along the shorter one's side.
    const curve = (d: Vec2[], k: number, t: number): Vec2 => {
      const u = 1 - t;
      const w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      return [0, 1].map((x) => w.reduce((sum, v, i) => sum + v * d[3 * k + i][x], 0)) as Vec2;
    };
    const STEPS = Array.from({ length: 81 }, (_, i) => i / 80);
    /** A drop's left side is its first curve, its right side its last one, both told from its point to its head. */
    const sides = drops.map((d) => ({ left: STEPS.map((t) => curve(d, 0, t)), right: STEPS.map((t) => curve(d, 3, 1 - t)) }));
    sides.slice(1).forEach((b, i) => {
      const [p, q] = [sides[i].right, b.left];
      const [short, long] = size[i] < size[i + 1] ? [p, q] : [q, p];
      const gaps = short.slice(20, 76).map((a) => Math.min(...long.map((c) => Math.hypot(a[0] - c[0], a[1] - c[1]))));
      expect(Math.min(...gaps), `gap ${i + 1}`).toBeGreaterThan(1.1);
      expect(Math.max(...gaps), `gap ${i + 1}`).toBeLessThan(1.3);
    });
  });

  it("draw the lip gloss all in the ink: a tube, its crimped end above and its cap below, a gap between each", () => {
    expect(STICKERS.map((s) => s.id as string)).toContain("lip-gloss");
    const { paths } = STICKERS.find((s) => (s.id as string) === "lip-gloss")!;
    expect(paths).toHaveLength(3);
    expect(solidParts("lip-gloss")).toEqual([0, 1, 2]);
    const [crimp, tube, cap] = paths.map((d) => d.match(/-?\d*\.?\d+/g)!.map(Number).filter((_, i) => i % 2));
    expect(Math.min(...tube) - Math.max(...crimp)).toBeGreaterThan(0.3);
    expect(Math.min(...cap) - Math.max(...tube)).toBeGreaterThan(0.3);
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
