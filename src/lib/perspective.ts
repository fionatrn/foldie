import type { Vec2, Vec3 } from "./net";

/** How far the eye sits from the shape's middle, in shape radii: far enough to look calm, near enough that far is smaller. */
export const EYE_DISTANCE = 4;

/** An SVG matrix(a b c d e f): x' = a·x + c·y + e, y' = b·x + d·y + f. */
export type Affine = [number, number, number, number, number, number];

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
  return { project, scale, eye };
}

/** The affine map that takes triangle `from` onto triangle `to`. */
export function affineFrom(from: [Vec2, Vec2, Vec2], to: [Vec2, Vec2, Vec2]): Affine {
  const [a, b, c] = from;
  const [A, B, C] = to;
  const u: Vec2 = [b[0] - a[0], b[1] - a[1]];
  const v: Vec2 = [c[0] - a[0], c[1] - a[1]];
  const det = u[0] * v[1] - u[1] * v[0];
  if (Math.abs(det) < 1e-12) return [1, 0, 0, 1, A[0] - a[0], A[1] - a[1]];
  const U: Vec2 = [B[0] - A[0], B[1] - A[1]];
  const V: Vec2 = [C[0] - A[0], C[1] - A[1]];
  // [U V] · inverse([u v])
  const i00 = v[1] / det;
  const i01 = -v[0] / det;
  const i10 = -u[1] / det;
  const i11 = u[0] / det;
  const m00 = U[0] * i00 + V[0] * i10;
  const m01 = U[0] * i01 + V[0] * i11;
  const m10 = U[1] * i00 + V[1] * i10;
  const m11 = U[1] * i01 + V[1] * i11;
  return [m00, m10, m01, m11, A[0] - m00 * a[0] - m01 * a[1], A[1] - m10 * a[0] - m11 * a[1]];
}

/** A convex polygon cut into triangles, each split again into n² smaller ones. */
export function triangles(points: Vec2[], n: number): [Vec2, Vec2, Vec2][] {
  const out: [Vec2, Vec2, Vec2][] = [];
  for (let k = 1; k + 1 < points.length; k++) {
    const [a, b, c] = [points[0], points[k], points[k + 1]];
    const at = (i: number, j: number): Vec2 => [
      a[0] + ((b[0] - a[0]) * i + (c[0] - a[0]) * j) / n,
      a[1] + ((b[1] - a[1]) * i + (c[1] - a[1]) * j) / n,
    ];
    for (let j = 0; j < n; j++)
      for (let i = 0; i + j < n; i++) {
        out.push([at(i, j), at(i + 1, j), at(i, j + 1)]);
        if (i + j < n - 1) out.push([at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]);
      }
  }
  return out;
}

/** A triangle grown outwards by about `by` on every side, so neighbours overlap instead of leaving hairline seams. */
export function grow([a, b, c]: [Vec2, Vec2, Vec2], by: number): [Vec2, Vec2, Vec2] {
  const m: Vec2 = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
  const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2;
  const perimeter = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(a[0] - c[0], a[1] - c[1]);
  const inradius = perimeter > 0 ? (2 * area) / perimeter : 0;
  if (inradius <= 0) return [a, b, c];
  const k = 1 + by / inradius;
  const out = (p: Vec2): Vec2 => [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k];
  return [out(a), out(b), out(c)];
}
