// Lines drawn inside a page: slits, perforations and half cuts.
// Each is a straight line on one page, in the flat net's millimetres, and is printed in a style of its own.

import { artFrame, type Face, type Vec2 } from "./net";

/** The kinds of line a page can carry, in the order they are offered. */
export const LINE_KINDS = ["slit", "perforation", "half-cut"] as const;
export type LineKind = (typeof LINE_KINDS)[number];

export type InnerLine = {
  id: string;
  /** The page it is on. */
  face: string;
  a: Vec2;
  b: Vec2;
  kind: LineKind;
};

/** How near (mm) a line may come to its page's edges. */
export const LINE_MARGIN = 2;

/** Whether a point lies inside a polygon. */
export const inside = ([x, y]: Vec2, poly: Vec2[]) => {
  let into = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [poly[i], poly[j]];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) into = !into;
  }
  return into;
};

const toSegment = ([x, y]: Vec2, [ax, ay]: Vec2, [bx, by]: Vec2) => {
  const [dx, dy] = [bx - ax, by - ay];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};

/** Whether `p` lies on `face`, at least LINE_MARGIN from each of its edges. */
export function onPage(p: Vec2, face: Face): boolean {
  const poly = face.points;
  return inside(p, poly) && poly.every((a, i) => toSegment(p, a, poly[(i + 1) % poly.length]) >= LINE_MARGIN - 1e-6);
}

/** As far as a point gets from `from` (on the page) towards `to` before it would leave the page's margin. */
function towards(from: Vec2, to: Vec2, face: Face): Vec2 {
  if (onPage(to, face)) return to;
  const at = (t: number): Vec2 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (onPage(at(mid), face)) lo = mid;
    else hi = mid;
  }
  return at(lo);
}

/** The line with both ends kept on its page: an end off it is brought back along the line, else towards the page's middle. */
export function keepOn(line: InnerLine, face: Face): InnerLine {
  const { cx, cy } = artFrame(face);
  const middle: Vec2 = [cx, cy];
  const a = onPage(line.a, face) ? line.a : towards(onPage(line.b, face) ? line.b : middle, line.a, face);
  const b = onPage(line.b, face) ? line.b : towards(a, line.b, face);
  return { ...line, a, b };
}

/** A slit across the middle of `face`, level with its art, half as long as the page is wide. */
export function newLine(face: Face, id: string): InnerLine {
  const { cx, cy, rot, w } = artFrame(face);
  const r = (rot * Math.PI) / 180;
  const [dx, dy] = [(Math.cos(r) * w) / 4, (Math.sin(r) * w) / 4];
  const middle: Vec2 = [cx, cy];
  return {
    id,
    face: face.id,
    kind: "slit",
    a: towards(middle, [cx - dx, cy - dy], face),
    b: towards(middle, [cx + dx, cy + dy], face),
  };
}

/**
 * How a kind of line is drawn, each in the cut's ink: `dash` is in mm on the print sheet, `screen` on screen; null is a solid line.
 * A fold inside a page is drawn as an edge between two pages instead.
 */
export const LINE_STYLE: Record<LineKind, { dash: number[] | null; screen: string | null }> = {
  slit: { dash: null, screen: null },
  perforation: { dash: [0.8, 0.8], screen: "1.5 3.5" },
  "half-cut": { dash: [4, 1, 0.6, 1], screen: "9 3 2 3" },
};

/** Whether `kind` is a kind of line a page can carry: lines of kinds no longer offered (creases) are left out when read. */
export const isLineKind = (kind: unknown): kind is LineKind => (LINE_KINDS as readonly unknown[]).includes(kind);

/** The line moved by (dx, dy) as a whole, as far as it gets before an end would leave its page's margin. */
export function moveOn(line: InnerLine, dx: number, dy: number, face: Face): InnerLine {
  const at = (t: number): InnerLine => ({ ...line, a: [line.a[0] + dx * t, line.a[1] + dy * t], b: [line.b[0] + dx * t, line.b[1] + dy * t] });
  const fits = (l: InnerLine) => onPage(l.a, face) && onPage(l.b, face);
  if (fits(at(1))) return at(1);
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (fits(at(mid))) lo = mid;
    else hi = mid;
  }
  return at(lo);
}
