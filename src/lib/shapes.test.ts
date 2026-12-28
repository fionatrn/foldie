import { describe, expect, it } from "vitest";
import { flattenPath } from "./flatten";
import { shapeOf } from "./shapes";

describe("the heart shape", () => {
  const outline = (w: number, h: number) => flattenPath(shapeOf("heart").path(w, h))[0].points;
  /** The outline's points around the dip at the top: the one before it, the dip, the one after. */
  const dip = (w: number, h: number) => {
    const points = outline(w, h);
    const i = points.findIndex(([x, y]) => Math.abs(x) < 1e-6 && y < 0);
    return [points[i - 1], points[i], points[i + 1]];
  };

  it("dips between its two halves in an open V, not a narrow slit a line would clog", () => {
    const [before, at, after] = dip(20, 18.4);
    const turn = (p: number[]) => Math.atan2(p[0] - at[0], at[1] - p[1]);
    expect(((turn(after) - turn(before)) * 180) / Math.PI).toBeGreaterThan(45);
    expect((at[1] + 9.2) / 18.4).toBeGreaterThan(0.17);
  });

  it("fills exactly the box it is given, so hearts in saved designs keep their size and place", () => {
    for (const [w, h] of [[20, 18.4], [34, 14], [12, 24]]) {
      const [xs, ys] = [0, 1].map((k) => outline(w, h).map((p) => p[k]));
      expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([-w / 2, w / 2, -h / 2, h / 2]);
    }
  });
});
