import { describe, expect, it } from "vitest";
import { depthOrder } from "./depthOrder";
import type { Vec2, Vec3 } from "./net";

// Looking down -z from far away: the screen is x, -y.
const eye: Vec3 = [0, 0, 100];
const toScreen = (p: Vec3): Vec2 => [p[0], -p[1]];

describe("depthOrder", () => {
  it("draws a side that is farther by its middle but in front where they overlap after the other", () => {
    // A long sheet leaning towards the eye, its far end very far; a small square close behind its near end.
    const lean: Vec3[] = [[-1, -1, 2], [1, -1, 2], [1, 1, -20], [-1, 1, -20]];
    const square: Vec3[] = [[-0.5, -1.2, -5], [0.5, -1.2, -5], [0.5, -0.8, -5], [-0.5, -0.8, -5]];
    const { pieces } = depthOrder([lean, square], eye, toScreen);
    expect(pieces.map((p) => p.side)).toEqual([1, 0]);
    expect(pieces.every((p) => p.clip === null)).toBe(true);
  });

  it("splits two sides going through each other and draws each part on the right side of the other", () => {
    const flat: Vec3[] = [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]];
    const tilted: Vec3[] = [[-0.5, -1, -1], [0.5, -1, -1], [0.5, 1, 1], [-0.5, 1, 1]];
    const { pieces, crossings } = depthOrder([flat, tilted], eye, toScreen);
    // The tilted side is cut in two along the flat one; the flat one along the tilted one.
    expect(pieces).toHaveLength(4);
    const parts = pieces.map((p, i) => ({ ...p, i, z: p.pts.reduce((s, q) => s + q[2], 0) / p.pts.length }));
    const back = parts.find((p) => p.side === 1 && p.z < 0)!;
    const front = parts.find((p) => p.side === 1 && p.z > 0)!;
    const flats = parts.filter((p) => p.side === 0);
    for (const f of flats) {
      expect(back.i).toBeLessThan(f.i);
      expect(front.i).toBeGreaterThan(f.i);
    }
    // Cut edges are not drawn; one line where they cross, drawn on top.
    expect(front.edges.filter((e) => !e)).toHaveLength(1);
    expect(crossings).toHaveLength(1);
    expect(crossings[0].layer).toBe(front.i);
    // Only the first part of a side paints all of it.
    expect(pieces.filter((p) => p.clip === null).map((p) => p.side).sort()).toEqual([0, 1]);
  });

  it("leaves sides that only meet along a fold whole", () => {
    const floor: Vec3[] = [[-1, -1, 0], [1, -1, 0], [1, 1, 0], [-1, 1, 0]];
    const wall: Vec3[] = [[-1, 1, 0], [1, 1, 0], [1, 1, 2], [-1, 1, 2]];
    const { pieces, crossings } = depthOrder([floor, wall], eye, toScreen);
    expect(pieces).toHaveLength(2);
    expect(crossings).toHaveLength(0);
  });
});
