import { describe, expect, it } from "vitest";
import type { Vec2, Vec3 } from "./net";
import { shadowOnTable, tableUnder } from "./shadow";

/** Twice nothing: the area a ring goes round, its sign saying which way round. */
const area = (r: Vec2[]) => r.reduce((s, [x, y], i) => s + x * r[(i + 1) % r.length][1] - r[(i + 1) % r.length][0] * y, 0) / 2;
const xs = (r: Vec2[]) => [Math.min(...r.map((p) => p[0])), Math.max(...r.map((p) => p[0]))];
/** A 10 mm square lying `up` mm over the table (up is -z). */
const lying = (up: number): Vec3[] => [[0, 0, -up], [10, 0, -up], [10, 10, -up], [0, 10, -up]];
/** A 10 mm wide wall across the light, from `from` to `to` mm over the table. */
const wall = (from: number, to: number): Vec3[] => [[0, 0, -from], [0, 10, -from], [0, 10, -to], [0, 0, -to]];

describe("shadows on the table", () => {
  it("lie right under a page on the table, and move off with its height", () => {
    expect(xs(shadowOnTable([{ outline: lying(0), holes: [] }], [0.5, 0])[0])).toEqual([0, 10]);
    expect(xs(shadowOnTable([{ outline: lying(20), holes: [] }], [0.5, 0])[0])).toEqual([10, 20]);
  });

  it("reach out from a wall as far as it is high", () => {
    expect(xs(shadowOnTable([{ outline: wall(0, 30), holes: [] }], [0.5, 0])[0])).toEqual([0, 15]);
  });

  it("fall on the table lowered under what hangs down from an open box, clear of the box", () => {
    const flap = wall(-20, 0);
    expect(tableUnder([lying(0), wall(0, 30)])).toBe(0);
    expect(tableUnder([lying(0), wall(0, 30), flap])).toBe(20);
    expect(xs(shadowOnTable([{ outline: lying(0), holes: [] }], [0.5, 0], Infinity, 20)[0])).toEqual([10, 20]);
    expect(xs(shadowOnTable([{ outline: flap, holes: [] }], [0.5, 0], Infinity, 20)[0])).toEqual([0, 10]);
  });

  it("leave out what hangs below the table", () => {
    expect(shadowOnTable([{ outline: wall(-30, -5), holes: [] }], [0.5, 0])).toEqual([]);
    expect(xs(shadowOnTable([{ outline: wall(-30, 10), holes: [] }], [0.5, 0])[0])).toEqual([0, 5]);
  });

  it("take in only what is near the table, when asked to", () => {
    expect(xs(shadowOnTable([{ outline: wall(0, 30), holes: [] }], [0.5, 0], 10)[0])).toEqual([0, 5]);
    expect(shadowOnTable([{ outline: lying(20), holes: [] }], [0.5, 0], 10)).toEqual([]);
  });

  it("all go the same way round, and holes the other, so they fill as one shadow with light through the holes", () => {
    const hole: Vec3[] = [[2, 2, -20], [4, 2, -20], [4, 4, -20], [2, 4, -20]];
    const [page, light, turned] = shadowOnTable([{ outline: lying(20), holes: [hole] }, { outline: lying(5).reverse(), holes: [] }], [0.5, 0]);
    expect(area(page)).toBeCloseTo(100);
    expect(area(light)).toBeCloseTo(-4);
    expect(area(turned)).toBeCloseTo(100);
  });
});
