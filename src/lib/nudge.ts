// The arrow keys, moving what is picked a little at a time.

import type { Vec2 } from "./net";

/** How far an arrow key moves what is picked, in mm; ten times as far with Shift. */
const NUDGE = 0.5;
const ARROWS: Record<string, Vec2> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** How far an arrow key moves what is picked, in mm across and down; null for any other key. */
export function nudgeOf(e: { key: string; shiftKey: boolean }): Vec2 | null {
  const way = ARROWS[e.key];
  if (!way) return null;
  const step = e.shiftKey ? NUDGE * 10 : NUDGE;
  return [way[0] * step, way[1] * step];
}
