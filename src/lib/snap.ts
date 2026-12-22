// Where a drag settles, and the keys that let it go exactly where the pointer is.

import type { Vec2 } from "./net";

/** Ctrl/⌘ or Alt held: a drag goes exactly where the pointer is, settling nowhere. */
export const freeHand = (e: { ctrlKey: boolean; metaKey: boolean; altKey: boolean }) => e.ctrlKey || e.metaKey || e.altKey;

/** Something turned or folded by hand settles on a multiple of SNAP_STEP degrees when it comes within SNAP of one. */
const SNAP_STEP = 45;
const SNAP = 4;

/** An angle in whole degrees, settled on the nearest multiple of 45° when close to one; `free` leaves it where it is. */
export function snapAngle(deg: number, free = false) {
  const near = Math.round(deg / SNAP_STEP) * SNAP_STEP;
  // + 0: never -0.
  return (!free && Math.abs(deg - near) <= SNAP ? near : Math.round(deg)) + 0;
}

/** The end `to` of a line from `from`: moved onto the nearest step of 45° when the line runs close to one, as far out as it was; `free` leaves it. */
export function snapEnd(from: Vec2, to: Vec2, free = false): Vec2 {
  const [x, y] = [to[0] - from[0], to[1] - from[1]];
  const deg = (Math.atan2(y, x) * 180) / Math.PI;
  const step = Math.round(deg / SNAP_STEP);
  if (free || Math.abs(deg - step * SNAP_STEP) > SNAP) return to;
  // Which way the step runs, in whole numbers, so a level line comes out exactly level.
  const a = (step * SNAP_STEP * Math.PI) / 180;
  const [dx, dy] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
  const t = (x * dx + y * dy) / (dx * dx + dy * dy);
  return [from[0] + dx * t, from[1] + dy * t];
}

/** Something moved over a page settles on the page's middle within this many px of it. */
export const MIDDLE_SNAP = 8;

/** Where something moved to `at` settles: on the page's `middle`, across and down each on its own, within `reach` of it; `free` leaves it. */
export function snapMiddle(at: Vec2, middle: Vec2, reach: number, free = false): Vec2 {
  const settle = (v: number, m: number) => (!free && Math.abs(v - m) <= reach ? m : v);
  return [settle(at[0], middle[0]), settle(at[1], middle[1])];
}
