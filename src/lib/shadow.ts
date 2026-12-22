// The shadow a folded shape casts on the table it stands on in the editor. The table is z 0, or lower while an open bottom
// hangs down from a box; up is towards -z.

import type { Vec2, Vec3 } from "./net";

/** The part of a flat ring in space where `inside` (mm, more is further in) is not below 0. */
function cut(ring: Vec3[], inside: (p: Vec3) => number): Vec3[] {
  return ring.flatMap((p, i) => {
    const q = ring[(i + 1) % ring.length];
    const [a, b] = [inside(p), inside(q)];
    const kept = a >= 0 ? [p] : [];
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) kept.push(p.map((v, k) => v + ((q[k] - v) * a) / (a - b)) as Vec3);
    return kept;
  });
}

/** Turned round, if it has to be, to go the way that gives its area the sign of `way`. */
function wound(ring: Vec2[], way: 1 | -1): Vec2[] {
  const area = ring.reduce((s, [x, y], i) => {
    const [u, v] = ring[(i + 1) % ring.length];
    return s + x * v - u * y;
  }, 0);
  return area * way < 0 ? [...ring].reverse() : ring;
}

/** Where the table is (its z) under pages with these corners: at 0, or as low as the lowest of them hangs. */
export function tableUnder(outlines: Vec3[][]): number {
  return Math.max(0, ...outlines.flatMap((ring) => ring.map((p) => p[2])));
}

/**
 * The shadows of `pages` on the table, as rings to fill together by the nonzero rule: where they overlap they make one shadow,
 * and light comes through the holes. The table is at z `table`. The light throws them `slope` mm sideways for each mm of height. What is below the table
 * casts none, nor does what is more than `upTo` mm above it.
 */
export function shadowOnTable(pages: { outline: Vec3[]; holes: Vec3[][] }[], slope: Vec2, upTo = Infinity, table = 0): Vec2[][] {
  const height = (p: Vec3) => table - p[2];
  const thrown = (ring: Vec3[], way: 1 | -1): Vec2[][] => {
    const above = cut(ring, height);
    const kept = upTo === Infinity ? above : cut(above, (p) => upTo - height(p));
    return kept.length < 3 ? [] : [wound(kept.map((p): Vec2 => [p[0] + height(p) * slope[0], p[1] + height(p) * slope[1]]), way)];
  };
  return pages.flatMap(({ outline, holes }) => [...thrown(outline, 1), ...holes.flatMap((h) => thrown(h, -1))]);
}
