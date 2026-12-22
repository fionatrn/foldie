import { describe, expect, it } from "vitest";
import { flapPolygon } from "./flaps";
import type { Face, Tab, Vec2 } from "./net";

/** A wall `len` mm wide above y 0, its bottom edge (edge 2) running right to left along y 0: a flap there hangs down. */
const wall = (len: number): Face => ({ id: "w", name: "W", points: [[0, -60], [len, -60], [len, 0], [0, 0]] });
const flap = (len: number, tab: Partial<Tab>) => flapPolygon(wall(len), { face: "w", edge: 2, kind: "snap", ...tab }, [len, 0], [0, 0]);
/** Where a line across the flap `d` mm down from its fold meets its outline, from left to right. */
const across = (pts: Vec2[], d: number) => {
  const xs: number[] = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    if (p[1] > d !== q[1] > d) xs.push(p[0] + ((q[0] - p[0]) * (d - p[1])) / (q[1] - p[1]));
  });
  return xs.sort((x, y) => x - y);
};
const depth = (pts: Vec2[]) => Math.max(...pts.map((p) => p[1]));
const close = (got: number[], want: number[]) => {
  expect(got).toHaveLength(want.length);
  // As near as the real dieline could be measured.
  got.forEach((v, i) => expect(Math.abs(v - want[i]), `${got} against ${want}`).toBeLessThan(0.8));
};

/**
 * Measured on a real snap-lock dieline (the reference for issue 137), its opening scaled to 80 × 50 mm.
 */
describe("the four flaps of a snap-lock bottom, for an opening of 80 × 50 mm", () => {
  it("cuts a square recess, 30 mm wide and down to the middle of the opening, in one long flap", () => {
    const notch = flap(80, { part: "notch", across: 50 });
    expect(depth(notch)).toBeCloseTo(45, 0);
    close(across(notch, 20), [3, 77]);
    close(across(notch, 35), [3, 25, 55, 77]);
  });

  it("makes the other a tongue: slanted sides down to the middle of the opening, then straight, as wide as the recess", () => {
    const tongue = flap(80, { part: "tongue", across: 50 });
    expect(depth(tongue)).toBeCloseTo(45, 0);
    close(across(tongue, 12.5), [12.5, 67.5]);
    close(across(tongue, 24.9), [25, 55]);
    close(across(tongue, 35), [25, 55]);
  });

  it("slants the short flaps on the recess's side, a hook at their tip, the two not reaching each other", () => {
    const side = flap(50, { part: "side", across: 80 });
    expect(depth(side)).toBeCloseTo(39.5, 0);
    close(across(side, 12.5), [12.5, 47]);
    close(across(side, 24.9), [25, 47]);
    // The hook reaches back out under the slant.
    expect(across(side, 33)[0]).toBeLessThan(19);
    const other = flap(50, { part: "side", across: 80, mirror: true });
    close(across(other, 12.5), [3, 37.5]);
    expect(across(other, 33).at(-1)).toBeGreaterThan(31);
  });
});

describe("a snap-lock bottom's flaps for other openings", () => {
  for (const [long, short] of [[50, 50], [100, 60], [200, 40], [60, 20]])
    it(`fit together at ${long} × ${short} mm: the tongue through the recess, the hooks round it`, () => {
      const [notch, tongue, side] = [flap(long, { part: "notch", across: short }), flap(long, { part: "tongue", across: short }), flap(short, { part: "side", across: long })];
      const half = short / 2;
      const [, r0, r1] = across(notch, half + 1);
      const [t0, t1] = across(tongue, half + 1);
      // The recess's floor lies along the middle, where the tongue is as narrow as the recess and goes through it.
      expect(across(notch, half - 0.5)).toHaveLength(2);
      expect(t0).toBeGreaterThan(r0);
      expect(t1).toBeLessThan(r1);
      expect(t0 - r0).toBeLessThan(1);
      // Before that it covers the flap beside the recess, so neither can drop open.
      const covers = across(tongue, half * 0.8);
      expect(covers[0]).toBeLessThan(r0 - 1);
      // Past the recess it reaches well over the other flap, short of its wall.
      expect(depth(tongue)).toBeGreaterThan(half * 1.5);
      expect(depth(tongue)).toBeLessThan(short);
      // The hook takes hold at the recess's corner: as far in, and on the middle line.
      const corner = side.reduce((best, p) => (Math.hypot(p[0] - half, p[1] - r0) < Math.hypot(best[0] - half, best[1] - r0) ? p : best));
      expect(Math.hypot(corner[0] - half, corner[1] - r0)).toBeLessThan(0.1);
      expect(depth(side)).toBeGreaterThan(r0);
      expect(depth(side) * 2).toBeLessThan(long);
    });
});
