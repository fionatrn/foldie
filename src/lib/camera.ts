// The view onto the flat net on the design page: where it looks, how close,
// and how far it is turned so a zoomed-in page reads upright.

import { artFrame, netBounds, type Face, type NetTemplate, type Vec2 } from "./net";

/** Looks at net point (x, y) in mm, `s` screen pixels per mm, turned `r` degrees. */
export type Camera = { x: number; y: number; s: number; r: number };

/** An SVG matrix(a b c d e f). */
export type Matrix = [number, number, number, number, number, number];

/** How much room is left around a page zoomed to fit, as a share of its longer side. */
export const PAGE_ROOM = 1.6;
const NET_MARGIN = 6;

export function multiply([a1, b1, c1, d1, e1, f1]: Matrix, [a2, b2, c2, d2, e2, f2]: Matrix): Matrix {
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * e2 + c1 * f2 + e1,
    b1 * e2 + d1 * f2 + f1,
  ];
}

export function apply([a, b, c, d, e, f]: Matrix, [x, y]: Vec2): Vec2 {
  return [a * x + c * y + e, b * x + d * y + f];
}

export function invert([a, b, c, d, e, f]: Matrix): Matrix {
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

const rotation = (deg: number): Matrix => {
  const t = (deg * Math.PI) / 180;
  return [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0];
};

/** Net (mm) to screen (px, from the view's top left) for a view `w` × `h` px. */
export function viewMatrix(cam: Camera, w: number, h: number): Matrix {
  const scale: Matrix = [cam.s, 0, 0, cam.s, w / 2, h / 2];
  return multiply(multiply(scale, rotation(cam.r)), [1, 0, 0, 1, -cam.x, -cam.y]);
}

/** A page's upright frame (mm from its middle, as elements are stored) to net mm. */
export function frameMatrix(face: Face): Matrix {
  const { cx, cy, rot } = artFrame(face);
  return multiply([1, 0, 0, 1, cx, cy], rotation(rot));
}

/** The whole net, upright, filling the view. */
export function fitNet(net: NetTemplate, w: number, h: number): Camera {
  const b = netBounds(net);
  const s = Math.min(w / (b.w + NET_MARGIN * 2), h / (b.h + NET_MARGIN * 2));
  return { x: b.minX + b.w / 2, y: b.minY + b.h / 2, s, r: 0 };
}

/** One page in the middle, turned the way it reads once folded, as big as the view lets it be, its neighbours around it; `turn` degrees clockwise from there. */
export function fitPage(face: Face, w: number, h: number, turn = 0): Camera {
  const { cx, cy, rot, w: fw, h: fh } = artFrame(face);
  const t = (turn * Math.PI) / 180;
  const [c, s] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))];
  return { x: cx, y: cy, s: Math.min(w / (fw * c + fh * s), h / (fw * s + fh * c)) / PAGE_ROOM, r: turn - rot };
}

/** Turn in (-180, 180]. */
export const wrap = (deg: number) => {
  const d = (((deg % 360) + 540) % 360) - 180;
  return d === -180 ? 180 : d;
};

/** How close (degrees) a turn must come to a straight one (0, 90, 180, 270) to settle on it. */
export const SNAP = 8;

/** A turn, settled on the nearest straight one when it comes within SNAP of it; `free` leaves it where it is. */
export function snapTurn(deg: number, free = false) {
  const straight = Math.round(deg / 90) * 90;
  return wrap(!free && Math.abs(deg - straight) <= SNAP ? straight : deg);
}

/** The next straight turn clockwise from `deg`: a quarter on from a straight turn, or the nearest ahead from a crooked one. */
export function nextQuarter(deg: number) {
  return wrap((Math.floor(deg / 90 + 1e-6) + 1) * 90);
}

/**
 * Zoom to `s` (turned `r`) keeping the net point under screen point `at` where it is.
 */
export function zoomAbout(cam: Camera, s: number, r: number, at: Vec2, w: number, h: number): Camera {
  const p = apply(invert(viewMatrix(cam, w, h)), at);
  const back = rotation(-r);
  const [dx, dy] = apply(back, [(at[0] - w / 2) / s, (at[1] - h / 2) / s]);
  return { x: p[0] - dx, y: p[1] - dy, s, r };
}

/** Slide the view by a screen distance. */
export function panBy(cam: Camera, [dx, dy]: Vec2): Camera {
  const [nx, ny] = apply(rotation(-cam.r), [dx / cam.s, dy / cam.s]);
  return { ...cam, x: cam.x - nx, y: cam.y - ny };
}

/** Linear blend from `a` to `b` at t in [0, 1], turning the short way round. */
export function blend(a: Camera, b: Camera, t: number): Camera {
  // Zoom feels even when blended on a log scale.
  const s = Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * t);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s, r: a.r + wrap(b.r - a.r) * t };
}
