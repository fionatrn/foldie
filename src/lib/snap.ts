// Where a drag settles, and the keys that let it go exactly where the pointer is.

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
