import { describe, expect, it } from "vitest";
import { faceOutline } from "./edges";
import type { Face, Vec2 } from "./net";

/** A 50 mm square page from (100, 100); edge 0 is its top, running left to right. */
const page: Face = { id: "p", name: "P", points: [[100, 100], [150, 100], [150, 150], [100, 150]] };
const allCut = new Set([0, 1, 2, 3]);

const inside = ([x, y]: Vec2) => x >= 100 - 1e-9 && x <= 150 + 1e-9 && y >= 100 - 1e-9 && y <= 150 + 1e-9;

describe("faceOutline", () => {
  it("is the page's own corners where no edge is shaped", () => {
    expect(faceOutline(page, [], allCut)).toEqual(page.points);
  });

  it("cuts a thumb notch, a half circle, into the middle of the edge", () => {
    const out = faceOutline(page, [{ face: "p", edge: 0, profile: "thumb" }], allCut);
    expect(out.every(inside)).toBe(true);
    // Deepest at the middle of the top edge: its radius in from the edge.
    const deepest = out.filter((p) => Math.abs(p[0] - 125) < 1e-6).map((p) => p[1]);
    expect(Math.max(...deepest)).toBeCloseTo(107.5);
    // The other three edges stay straight: their corners are still there.
    expect(out).toContainEqual([150, 150]);
    expect(out).toContainEqual([100, 150]);
  });

  it("rounds both corners of the edge where the edges beside it are cut too", () => {
    const out = faceOutline(page, [{ face: "p", edge: 0, profile: "rounded" }], allCut);
    expect(out.every(inside)).toBe(true);
    expect(out).not.toContainEqual([100, 100]);
    expect(out).not.toContainEqual([150, 100]);
    expect(out).toContainEqual([150, 150]);
  });

  it("leaves a corner sharp where the edge beside it is a fold", () => {
    const out = faceOutline(page, [{ face: "p", edge: 0, profile: "rounded" }], new Set([0, 1]));
    expect(out).toContainEqual([100, 100]);
    expect(out).not.toContainEqual([150, 100]);
  });

  it("cuts a shallow notch into the middle of the edge, to lift a lid by", () => {
    const out = faceOutline(page, [{ face: "p", edge: 0, profile: "notch" }], allCut);
    expect(out.every(inside)).toBe(true);
    const depth = Math.max(...out.filter((p) => p[1] < 125).map((p) => p[1])) - 100;
    expect(depth).toBeGreaterThan(1);
    expect(depth).toBeLessThan(5);
  });

  it("scallops the edge in waves along its length", () => {
    const out = faceOutline(page, [{ face: "p", edge: 0, profile: "wave" }], allCut);
    expect(out.every(inside)).toBe(true);
    // Back on the edge between waves: more than at its two ends.
    const onEdge = out.filter((p) => Math.abs(p[1] - 100) < 1e-6);
    expect(onEdge.length).toBeGreaterThan(3);
  });

  it("leaves a fold edge straight, whatever is asked", () => {
    const out = faceOutline(page, [{ face: "p", edge: 0, profile: "thumb" }], new Set([1, 2, 3]));
    expect(out).toEqual(page.points);
  });
});
