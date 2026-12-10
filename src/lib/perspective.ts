import type { Vec3 } from "./net";

/** How far the eye sits from the shape's middle, in shape radii: far enough to look calm, near enough that far is smaller. */
export const EYE_DISTANCE = 4;

/** A 3×3 matrix, row by row: (x, y, 1) → (X, Y, W), the point being (X / W, Y / W). */
export type Mat3 = [number, number, number, number, number, number, number, number, number];

/**
 * Perspective about `pivot` (camera space: x right, y up, z towards the viewer),
 * the eye `dist` in front of it. Points as deep as the pivot keep their size;
 * nearer ones grow, farther ones shrink. Gives x, y and the scale it used.
 */
export function perspective(pivot: Vec3, dist: number) {
  const scale = (z: number) => dist / Math.max(dist * 0.05, dist - (z - pivot[2]));
  const project = (p: Vec3): Vec3 => {
    const s = scale(p[2]);
    return [pivot[0] + (p[0] - pivot[0]) * s, pivot[1] + (p[1] - pivot[1]) * s, s];
  };
  const eye: Vec3 = [pivot[0], pivot[1], pivot[2] + dist];
  /**
   * A flat surface in perspective, exactly: `plane` takes a point (x, y) on it to camera space,
   * row by row as (x, y, 1) → (X, Y, Z). Gives the map from (x, y) to the drawn x and y.
   */
  const homography = (plane: Mat3): Mat3 => {
    const [a, b, c, d, e, f, g, h, i] = plane;
    // W = dist / (dist - (Z - pivot z)) inverted, as a row; X = pivot x · W + (X − pivot x), and so for y.
    const w = [-g / dist, -h / dist, (dist + pivot[2] - i) / dist];
    return [
      pivot[0] * w[0] + a, pivot[0] * w[1] + b, pivot[0] * w[2] + c - pivot[0],
      pivot[1] * w[0] + d, pivot[1] * w[1] + e, pivot[1] * w[2] + f - pivot[1],
      w[0], w[1], w[2],
    ];
  };
  return { project, scale, eye, homography };
}
