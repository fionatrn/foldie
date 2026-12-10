import { describe, expect, it } from "vitest";
import { affineFrom, grow, perspective, triangles } from "./perspective";
import type { Vec2 } from "./net";

describe("perspective", () => {
  const { project } = perspective([0, 0, 0], 100);

  it("draws the near end bigger than the far end", () => {
    const near = project([10, 10, 20]);
    const far = project([10, 10, -20]);
    expect(near[0]).toBeGreaterThan(10);
    expect(far[0]).toBeLessThan(10);
    expect(near[0]).toBeGreaterThan(far[0]);
  });

  it("leaves points as deep as the middle as they are", () => {
    expect(project([7, -3, 0])).toEqual([7, -3, 1]);
  });
});

describe("affineFrom", () => {
  it("takes each corner of one triangle onto the other", () => {
    const from: [Vec2, Vec2, Vec2] = [[0, 0], [10, 0], [0, 5]];
    const to: [Vec2, Vec2, Vec2] = [[3, 4], [15, 6], [1, 12]];
    const [a, b, c, d, e, f] = affineFrom(from, to);
    from.forEach(([x, y], i) => {
      expect(a * x + c * y + e).toBeCloseTo(to[i][0]);
      expect(b * x + d * y + f).toBeCloseTo(to[i][1]);
    });
  });
});

describe("triangles", () => {
  const area = ([a, b, c]: [Vec2, Vec2, Vec2]) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;

  it("covers the whole polygon with n² pieces per triangle", () => {
    const rect: Vec2[] = [[0, 0], [96, 0], [96, 42], [0, 42]];
    const pieces = triangles(rect, 3);
    expect(pieces).toHaveLength(2 * 9);
    expect(pieces.reduce((s, t) => s + area(t), 0)).toBeCloseTo(96 * 42);
  });
});

describe("grow", () => {
  it("makes a triangle a little bigger around its middle", () => {
    const t: [Vec2, Vec2, Vec2] = [[0, 0], [10, 0], [0, 10]];
    const g = grow(t, 0.5);
    expect(g[1][0]).toBeGreaterThan(10);
    expect(g[0][0]).toBeLessThan(0);
  });
});
