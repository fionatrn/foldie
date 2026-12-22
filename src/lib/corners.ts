// Rounded corners: a page's corner cut along a circle that touches both its edges.

import type { Vec2 } from "./net";

/** Below this (mm) a radius is no rounding at all: the corner is sharp. */
export const SHARP = 0.5;
/** Corners within this (radians) of a straight line or of folding back on themselves cannot be rounded. */
const FLAT = 1e-3;
/** Points along a quarter circle; longer curves get more. */
const QUARTER_STEPS = 12;

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const len = (v: Vec2) => Math.hypot(v[0], v[1]);
const unit = (v: Vec2): Vec2 => {
  const l = len(v) || 1;
  return [v[0] / l, v[1] / l];
};

/** Corner j of `points`: where it is, the ways along its two edges (back, on) and half its angle. */
function cornerAt(points: Vec2[], j: number) {
  const n = points.length;
  const p = points[j];
  const [back, on] = [unit(sub(points[(j - 1 + n) % n], p)), unit(sub(points[(j + 1) % n], p))];
  const cos = Math.max(-1, Math.min(1, back[0] * on[0] + back[1] * on[1]));
  return { p, back, on, half: Math.acos(cos) / 2 };
}

/**
 * Corner j cut with radius `r`: points along the circle that touches both its edges, from where it leaves the edge before
 * to where it joins the edge after, an even number of steps so its middle is one of them. Just the corner where `r` is 0.
 */
export function cornerArc(points: Vec2[], j: number, r: number): Vec2[] {
  const c = cornerAt(points, j);
  if (!r) return [c.p];
  const reach = r / Math.tan(c.half);
  const bis = unit([c.back[0] + c.on[0], c.back[1] + c.on[1]]);
  const away = r / Math.sin(c.half);
  const mid: Vec2 = [c.p[0] + bis[0] * away, c.p[1] + bis[1] * away];
  const from: Vec2 = [c.p[0] + c.back[0] * reach, c.p[1] + c.back[1] * reach];
  const to: Vec2 = [c.p[0] + c.on[0] * reach, c.p[1] + c.on[1] * reach];
  const a0 = Math.atan2(from[1] - mid[1], from[0] - mid[0]);
  let sweep = Math.atan2(to[1] - mid[1], to[0] - mid[0]) - a0;
  while (sweep > Math.PI) sweep -= 2 * Math.PI;
  while (sweep <= -Math.PI) sweep += 2 * Math.PI;
  const steps = 2 * Math.max(2, Math.ceil((Math.abs(sweep) / (Math.PI / 2)) * (QUARTER_STEPS / 2)));
  return Array.from({ length: steps + 1 }, (_, i) => {
    if (i === 0) return from;
    if (i === steps) return to;
    const a = a0 + (sweep * i) / steps;
    return [mid[0] + r * Math.cos(a), mid[1] + r * Math.sin(a)] as Vec2;
  });
}

/** Whether corner j bends enough to be rounded: not on a straight line, not folded back on itself. */
const bends = (half: number) => half > FLAT && half < Math.PI / 2 - FLAT;

/** The largest radius (mm) corner j of `points` can take: its curve then reaches the nearer corner beside it. 0 where it can't bend. */
export function fullRadius(points: Vec2[], j: number): number {
  const n = points.length;
  const c = cornerAt(points, j);
  if (!bends(c.half)) return 0;
  const near = Math.min(len(sub(points[(j - 1 + n) % n], c.p)), len(sub(points[(j + 1) % n], c.p)));
  return near * Math.tan(c.half);
}

/** `r` kept between sharp (0) and full for corner j; too small to see is sharp. */
export function clampRadius(points: Vec2[], j: number, r: number): number {
  if (!(r >= SHARP)) return 0;
  return Math.min(r, fullRadius(points, j));
}

/**
 * The radius each corner is cut with, from the radius asked: each kept to its full, and where two rounded corners share an
 * edge and their curves would pass each other on it, both made smaller alike so they meet.
 */
export function cornerRadii(points: Vec2[], radii: (number | undefined)[]): number[] {
  const n = points.length;
  const r = points.map((_, j) => clampRadius(points, j, radii[j] ?? 0));
  /** How far along each of its edges corner j's curve reaches. */
  const reach = r.map((rj, j) => (rj ? rj / Math.tan(cornerAt(points, j).half) : 0));
  const scale = r.map(() => 1);
  for (let j = 0; j < n; j++) {
    const k = (j + 1) % n;
    const both = reach[j] + reach[k];
    const edge = len(sub(points[k], points[j]));
    if (both > edge) {
      const f = edge / both;
      scale[j] = Math.min(scale[j], f);
      scale[k] = Math.min(scale[k], f);
    }
  }
  return r.map((rj, j) => rj * scale[j]);
}

/** Two points this near (mm) are one. */
const SAME = 1e-6;

/** The page's whole outline as cut, from its corners and the radius asked for each (0 or left out: sharp). */
export function roundedOutline(points: Vec2[], radii: (number | undefined)[]): Vec2[] {
  const r = cornerRadii(points, radii);
  const all = points.flatMap((_, j) => cornerArc(points, j, r[j]));
  // A full curve ends right on the corner beside it, or on the next curve's start: that point only once.
  return all.filter((p, i) => len(sub(p, all[(i + 1) % all.length])) > SAME);
}

/** The line halving corner j, pointing into the curve: the way from the corner to its circle's middle. */
function halving(points: Vec2[], j: number) {
  const c = cornerAt(points, j);
  return { ...c, bis: unit([c.back[0] + c.on[0], c.back[1] + c.on[1]]), per: 1 / Math.sin(c.half) - 1 };
}

/** The middle of corner j's curve at radius `r`, where its dot sits: on the line halving the corner. The corner itself where it can't bend. */
export function arcMiddle(points: Vec2[], j: number, r: number): Vec2 {
  const c = halving(points, j);
  if (!bends(c.half)) return c.p;
  return [c.p[0] + c.bis[0] * r * c.per, c.p[1] + c.bis[1] * r * c.per];
}

/** The radius whose curve's middle is nearest `at`: how corner j is rounded by its dot dragged there, from sharp (0) up to full. */
export function radiusToward(points: Vec2[], j: number, at: Vec2): number {
  const c = halving(points, j);
  if (!bends(c.half)) return 0;
  const d = (at[0] - c.p[0]) * c.bis[0] + (at[1] - c.p[1]) * c.bis[1];
  return Math.max(0, Math.min(fullRadius(points, j), d / c.per));
}

/** Steps from sharp to full a dragged radius settles on: 5 % each. */
const STEPS = 20;

/** Radius `r` of corner j settled on the nearest step on the way from sharp (0) to full. */
export function settledRadius(points: Vec2[], j: number, r: number): number {
  const full = fullRadius(points, j);
  return full && full * (Math.round((r / full) * STEPS) / STEPS);
}
