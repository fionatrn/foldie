// Windows: shapes cut out of a page, so the inside shows once the net is folded.
// A window sits on one page, in the flat net's millimetres, and is cut out with the rest.

import { flattenPath } from "./flatten";
import { artFrame, bounds, type Face, type Vec2 } from "./net";

/** The shapes a window can have, in the order they are offered. */
export const WINDOW_SHAPES = ["heart", "circle", "rounded", "arch", "star"] as const;
/** Those, and the hole of a carton's handle: only there from the start, not offered. */
export type WindowShape = (typeof WINDOW_SHAPES)[number] | "grip";

/** Absolute M, L, C and Z, each shape filling the box 0–100 both ways to the edge. */
type Cmd = ["M" | "L", number, number] | ["C", number, number, number, number, number, number] | ["Z"];

const K = 27.614; // a quarter circle of radius 50 as one cubic: 50 × 0.5523
const R = 22; // the rounded square's corners
const star = (): Cmd[] => {
  const pts: Vec2[] = Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const r = i % 2 ? 0.42 : 1;
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const b = bounds(pts);
  return [...pts.map((p, i): Cmd => [i ? "L" : "M", ((p[0] - b.minX) / b.w) * 100, ((p[1] - b.minY) / b.h) * 100]), ["Z"]];
};

const SHAPES: Record<WindowShape, Cmd[]> = {
  heart: [["M", 50, 100], ["C", 16, 76, 0, 56, 0, 30], ["C", 0, 13, 13, 0, 30, 0], ["C", 41, 0, 48, 7, 50, 16], ["C", 52, 7, 59, 0, 70, 0], ["C", 87, 0, 100, 13, 100, 30], ["C", 100, 56, 84, 76, 50, 100], ["Z"]],
  circle: [["M", 50, 0], ["C", 50 + K, 0, 100, 50 - K, 100, 50], ["C", 100, 50 + K, 50 + K, 100, 50, 100], ["C", 50 - K, 100, 0, 50 + K, 0, 50], ["C", 0, 50 - K, 50 - K, 0, 50, 0], ["Z"]],
  rounded: [["M", R, 0], ["L", 100 - R, 0], ["C", 100 - R * 0.45, 0, 100, R * 0.45, 100, R], ["L", 100, 100 - R], ["C", 100, 100 - R * 0.45, 100 - R * 0.45, 100, 100 - R, 100], ["L", R, 100], ["C", R * 0.45, 100, 0, 100 - R * 0.45, 0, 100 - R], ["L", 0, R], ["C", 0, R * 0.45, R * 0.45, 0, R, 0], ["Z"]],
  arch: [["M", 0, 100], ["L", 0, 50], ["C", 0, 50 - K, 50 - K, 0, 50, 0], ["C", 50 + K, 0, 100, 50 - K, 100, 50], ["L", 100, 100], ["Z"]],
  star: star(),
  // Wider at the foot, its corners round.
  grip: [["M", 17, 0], ["L", 83, 0], ["C", 87.5, 0, 91.3, 7, 92.3, 17], ["L", 99.8, 80], ["C", 100.8, 90, 96.5, 100, 91, 100], ["L", 9, 100], ["C", 3.5, 100, -0.8, 90, 0.2, 80], ["L", 7.7, 17], ["C", 8.7, 7, 12.5, 0, 17, 0], ["Z"]],
};

/** The window's outline as an SVG path, in mm on the flat net: its shape stretched to its box, turned and put in place. */
export function windowPath(win: Window): string {
  const a = (win.rotate * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const at = (u: number, v: number) => {
    const [px, py] = [(u / 100 - 0.5) * win.w, (v / 100 - 0.5) * win.h];
    return `${(win.x + px * cos - py * sin).toFixed(3)} ${(win.y + px * sin + py * cos).toFixed(3)}`;
  };
  return SHAPES[win.shape]
    .map((c) => {
      if (c[0] === "Z") return "Z";
      const nums = c.slice(1) as number[];
      const pairs: string[] = [];
      for (let i = 0; i < nums.length; i += 2) pairs.push(at(nums[i], nums[i + 1]));
      return `${c[0]}${pairs.join(" ")}`;
    })
    .join("");
}

/** How near (mm) a window may come to its page's edges: clear of the folds and glue tabs there. */
export const WINDOW_MARGIN = 3;

const inside = ([x, y]: Vec2, poly: Vec2[]) => {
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

/** Whether the whole window lies on `face`, at least WINDOW_MARGIN from each of its edges. */
export function fitsOn(win: Window, face: Face): boolean {
  const poly = face.points;
  return windowOutline(win).every(
    (p) => inside(p, poly) && poly.every((a, i) => toSegment(p, a, poly[(i + 1) % poly.length]) >= WINDOW_MARGIN - 1e-6),
  );
}

/** As far as the window gets from `from` (where it fits) towards `to` before it would leave its page's margin. */
export function towards(from: Window, to: Window, face: Face): Window {
  const at = (t: number): Window => ({
    ...to,
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    w: from.w + (to.w - from.w) * t,
    h: from.h + (to.h - from.h) * t,
    rotate: from.rotate + (to.rotate - from.rotate) * t,
  });
  if (fitsOn(to, face)) return to;
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (fitsOn(at(mid), face)) lo = mid;
    else hi = mid;
  }
  return at(lo);
}

/** The window's outline as points close enough to draw and cut it with straight lines. */
export function windowOutline(win: Window): Vec2[] {
  return flattenPath(windowPath(win)).flatMap((r) => r.points);
}

export type Window = {
  id: string;
  /** The page it is cut out of. */
  face: string;
  shape: WindowShape;
  /** Its middle, in mm on the flat net. */
  x: number;
  y: number;
  /** Its size in mm, before it is turned. */
  w: number;
  h: number;
  /** Degrees it is turned on the flat net, as SVG's rotate. */
  rotate: number;
};

/** A heart in the middle of `face`, half as wide as the page's shorter side, upright as the page's art is. */
export function newWindow(face: Face, id: string): Window {
  const b = bounds(face.points);
  // The page's middle as its art has it: the centroid on a triangle, else the middle of its box.
  const { cx, cy } = artFrame(face);
  const win: Window = { id, face: face.id, shape: "heart", x: cx, y: cy, w: 0, h: 0, rotate: face.upright ?? 0 };
  const size = Math.min(b.w, b.h) / 2;
  // Smaller where half the page would not fit, as on a narrow triangle.
  return towards(win, { ...win, w: size, h: size }, face);
}
