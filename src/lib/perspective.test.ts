import { describe, expect, it } from "vitest";
import { perspective, type Mat3 } from "./perspective";
import type { Vec3 } from "./net";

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

describe("homography", () => {
  it("draws every point of a slanted page where the perspective puts it", () => {
    const pivot: Vec3 = [3, -2, 5];
    const { project, homography } = perspective(pivot, 80);
    // A page tilted away from the viewer: (x, y) on it → camera space.
    const plane: Mat3 = [0.8, 0, 4, 0, 1, -6, 0.6, 0, 2];
    const H = homography(plane);
    for (const [x, y] of [[0, 0], [40, 0], [40, 30], [0, 30], [17, 9]]) {
      const p: Vec3 = [0.8 * x + 4, y - 6, 0.6 * x + 2];
      const w = H[6] * x + H[7] * y + H[8];
      const [px, py] = project(p);
      expect((H[0] * x + H[1] * y + H[2]) / w).toBeCloseTo(px);
      expect((H[3] * x + H[4] * y + H[5]) / w).toBeCloseTo(py);
    }
  });
});
