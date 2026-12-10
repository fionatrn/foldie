import { describe, expect, it } from "vitest";
import { flattenPath } from "./flatten";
import { labelOf } from "./labels";
import { stickerOf, stretchPath } from "./stickers";

describe("flattenPath", () => {
  it("keeps straight lines as their corners", () => {
    expect(flattenPath("M 0 0 H 10 V 5 L 0 5 Z")).toEqual([{ points: [[0, 0], [10, 0], [10, 5], [0, 5]], closed: true }]);
  });

  it("lays an oval label's points on its ellipse, all the way round", () => {
    const [run] = flattenPath(labelOf("oval").path(40, 20));
    expect(run.closed).toBe(true);
    for (const [x, y] of run.points) expect((x / 20) ** 2 + (y / 10) ** 2).toBeCloseTo(1, 5);
    expect(Math.max(...run.points.map((p) => p[1]))).toBeCloseTo(10, 1);
    expect(Math.min(...run.points.map((p) => p[1]))).toBeCloseTo(-10, 1);
  });

  it("ends a curve where the path says", () => {
    const [run] = flattenPath(stretchPath(stickerOf("heart").paths[0], 32, 32));
    const [x, y] = run.points[run.points.length - 1];
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(10.6);
  });

  it("splits a path into one run per move", () => {
    expect(flattenPath("M 0 0 L 1 1 M 5 5 L 6 6")).toHaveLength(2);
  });
});
