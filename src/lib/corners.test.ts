import { describe, expect, it } from "vitest";
import { arcMiddle, clampRadius, fullRadius, radiusToward, roundedOutline, settledRadius } from "./corners";
import type { Vec2 } from "./net";

/** A 50 mm square, clockwise on screen (y down), its first corner top left. */
const SQUARE: Vec2[] = [
  [0, 0],
  [50, 0],
  [50, 50],
  [0, 50],
];

const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

describe("roundedOutline", () => {
  it("keeps a page with no rounded corner as its corners", () => {
    expect(roundedOutline(SQUARE, [])).toEqual(SQUARE);
  });

  it("cuts a rounded corner along a circle that touches both its edges", () => {
    const out = roundedOutline(SQUARE, [10]);
    // The corner itself is cut off; the curve leaves the edges 10 mm from it.
    expect(out).not.toContainEqual([0, 0]);
    expect(out.some((p) => dist(p, [0, 10]) < 1e-9)).toBe(true);
    expect(out.some((p) => dist(p, [10, 0]) < 1e-9)).toBe(true);
    const curve = out.filter((p) => p[0] < 10 && p[1] < 10);
    expect(curve.length).toBeGreaterThan(3);
    for (const p of curve) expect(dist(p, [10, 10])).toBeCloseTo(10, 6);
    // The other corners stay sharp.
    expect(out).toContainEqual([50, 0]);
    expect(out).toContainEqual([50, 50]);
    expect(out).toContainEqual([0, 50]);
  });

  it("rounds a corner at most all the way, the curve then reaching the corners beside it", () => {
    expect(fullRadius(SQUARE, 0)).toBeCloseTo(50);
    const out = roundedOutline(SQUARE, [80]);
    const curve = out.filter((p) => p[0] < 50 && p[1] < 50);
    for (const p of curve) expect(dist(p, [50, 50])).toBeCloseTo(50, 6);
    expect(out.filter((p) => dist(p, [50, 0]) < 1e-9)).toHaveLength(1);
    expect(out.filter((p) => dist(p, [0, 50]) < 1e-9)).toHaveLength(1);
  });

  it("reaches only as far as the nearer corner beside it on an oblong page", () => {
    const oblong: Vec2[] = [
      [0, 0],
      [80, 0],
      [80, 30],
      [0, 30],
    ];
    expect(fullRadius(oblong, 0)).toBeCloseTo(30);
  });

  it("keeps a corner sharp under half a millimetre or below nothing", () => {
    expect(clampRadius(SQUARE, 0, 0.3)).toBe(0);
    expect(clampRadius(SQUARE, 0, -5)).toBe(0);
    expect(clampRadius(SQUARE, 0, 12)).toBe(12);
    expect(clampRadius(SQUARE, 0, 70)).toBeCloseTo(50);
  });

  it("rounds an inward corner too: three corners on an edge, the middle one full, cut a notch from one to the other", () => {
    // The top edge has corners at 20 and 40 mm, and one between them pulled 10 mm into the page.
    const notched: Vec2[] = [
      [0, 0],
      [20, 0],
      [30, 10],
      [40, 0],
      [60, 0],
      [60, 60],
      [0, 60],
    ];
    const full = fullRadius(notched, 2);
    expect(full).toBeCloseTo(Math.SQRT2 * 10);
    const out = roundedOutline(notched, [0, 0, full]);
    // The curve runs from one neighbour to the other, on a circle about a point above the edge, its deepest point 4.1 mm in.
    expect(out.filter((p) => dist(p, [20, 0]) < 1e-9)).toHaveLength(1);
    expect(out.filter((p) => dist(p, [40, 0]) < 1e-9)).toHaveLength(1);
    expect(out).not.toContainEqual([30, 10]);
    const curve = out.filter((p) => p[0] > 20 && p[0] < 40 && p[1] > 0.01);
    for (const p of curve) expect(dist(p, [30, -10])).toBeCloseTo(full, 6);
    expect(Math.max(...curve.map((p) => p[1]))).toBeCloseTo(full - 10, 1);
  });

  it("puts the radius dot on the curve's middle, and reads a dragged dot back as a radius, from sharp up to full", () => {
    // Radius 10 on the square's top left corner: the circle's middle at (10, 10), the curve's middle 10 mm from it towards the corner.
    const mid = arcMiddle(SQUARE, 0, 10);
    expect(dist(mid, [10, 10])).toBeCloseTo(10, 9);
    expect(mid[0]).toBeCloseTo(mid[1], 9);
    expect(radiusToward(SQUARE, 0, mid)).toBeCloseTo(10, 9);
    // Dragged back onto the corner or past it, the corner is sharp; far into the page, full.
    expect(radiusToward(SQUARE, 0, [0, 0])).toBe(0);
    expect(radiusToward(SQUARE, 0, [-5, -5])).toBe(0);
    expect(radiusToward(SQUARE, 0, [40, 40])).toBeCloseTo(50);
  });

  it("makes two full curves on one edge meet halfway, not pass each other", () => {
    const out = roundedOutline(SQUARE, [50, 50]);
    // The top edge is all curve: each corner takes half of it.
    for (const p of out.filter((q) => q[1] < 25 && q[0] < 25)) expect(dist(p, [25, 25])).toBeCloseTo(25, 6);
    for (const p of out.filter((q) => q[1] < 25 && q[0] > 25)) expect(dist(p, [25, 25])).toBeCloseTo(25, 6);
  });
});

describe("settledRadius", () => {
  it("settles a dragged radius on steps of 5 % of full, sharp and full among them", () => {
    expect(settledRadius(SQUARE, 0, 1)).toBe(0);
    expect(settledRadius(SQUARE, 0, 13)).toBeCloseTo(12.5);
    expect(settledRadius(SQUARE, 0, 26)).toBeCloseTo(25);
    expect(settledRadius(SQUARE, 0, 49)).toBe(fullRadius(SQUARE, 0));
  });
});
