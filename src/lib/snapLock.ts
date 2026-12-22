// The four flaps of a snap-lock (1-2-3) bottom, as on a real carton. The two short flaps fold in first, then the long one
// with the recess, then the other long one, whose tongue goes in through the recess: its sides hold the recessed flap from
// outside while its tongue lies on it inside, so neither can drop open. The short flaps' hooks sit round the tongue.

import { roundCorners, type Vec2 } from "./net";

/** Which of the four flaps: the long one with the recess, the long one with the tongue, or one of the short ones. */
export type SnapPart = "notch" | "tongue" | "side";

/** The shortest edge (mm) of an opening that can be closed so: smaller, the hooks could not be cut out. */
export const SNAP_SMALLEST = 20;

/** Shares of the opening's short edge, measured on a real dieline. */
const LONG_DEEP = 0.9;
const SIDE_DEEP = 0.8;
const STEP = 0.06;
const HOOK = 0.155;
const ROUND = 0.09;
/** The farthest the recess starts from the ends of its flap, as a share of the opening's long edge. */
const RECESS_FROM = 0.3125;
/** How much narrower (mm) the tongue is than the recess, at each side, and how far short of the middle the short flaps stop. */
const PLAY = 0.5;

/** The measures of a snap-lock bottom for an opening `long` × `short` mm. */
function measures(long: number, short: number) {
  /** Where recess, tongue and hooks meet: this far in from the short walls, halfway between the long ones. */
  const inset = Math.min(long * RECESS_FROM, short / 2);
  return { inset, half: short / 2, step: Math.min(short * STEP, 4), round: short * ROUND, deep: short * LONG_DEEP, side: Math.min(short * SIDE_DEEP, long / 2 - PLAY) };
}

/**
 * The outline of flap `part`, on an edge `len` mm long with the opening `across` mm wide away from it: its corners off the
 * edge, each as mm along the edge from its end and mm out from it, going back to its start. A short flap slants from the end
 * of its edge, or mirrored from the start: the end beside the flap with the recess.
 */
export function snapOutline(part: SnapPart, len: number, across: number, mirror = false): Vec2[] {
  if (part === "side") {
    const { inset, half, step, round, side } = measures(across, len);
    const hook = half - len * HOOK;
    const h = side - inset;
    // From the slanted end round to the straight one, `s` mm from the slanted end.
    const pts = roundCorners([[0, 0], [half, inset], [hook, inset + h * 0.3], [hook, side], [len - step, side], [len - step, step], [len, 0]], [2, 3], h * 0.45);
    const at = pts.findIndex((p) => p[0] === len - step && p[1] === side);
    const smooth = roundCorners(pts, [at], Math.min(round, h * 0.45));
    return mirror ? smooth.reverse() : smooth.map(([s, d]) => [len - s, d]);
  }
  const { inset, half, step, round, deep } = measures(len, across);
  /** Both halves alike: what is given for one end, then mirrored for the other. */
  const both = (pts: Vec2[]): Vec2[] => [...pts, ...pts.map(([s, d]): Vec2 => [len - s, d]).reverse()];
  if (part === "notch") return roundCorners(both([[0, 0], [step, step], [step, deep], [inset, deep], [inset, half]]), [3, 6], round).reverse();
  const neck = inset + PLAY;
  return roundCorners(both([[0, 0], [neck, half], [neck, deep]]), [2, 3], round).reverse();
}
