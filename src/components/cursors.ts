/**
 * The cursor for turning something: a curved arrow with a head at each end (it turns either way),
 * white with a black outline like the system's own cursors.
 */
const TURN_ARC = "M4.93 12.43A10 10 0 0 1 19.07 12.43";
const TURN_HEADS = "M2.46 14.9L7.76 14.55L2.81 9.6ZM21.54 14.9L16.24 14.55L21.19 9.6Z";
const TURN_ARROW = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" stroke-linejoin="round"><path d="${TURN_ARC}" fill="none" stroke="#000000" stroke-width="3.5"/><path d="${TURN_HEADS}" fill="#000000" stroke="#000000" stroke-width="1.5"/><path d="${TURN_ARC}" fill="none" stroke="#FFFFFF" stroke-width="2"/><path d="${TURN_HEADS}" fill="#FFFFFF"/></svg>`;
export const TURN_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(TURN_ARROW)}") 12 12, alias`;

/** The system's resize arrows, a quarter turn apart in half turns: across, down-right, down, down-left. */
const RESIZE_KEYWORDS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"] as const;
/** A two-headed arrow across, drawn as the turn arrow is: a fine line with a head at each end. */
const RESIZE_LINE = "M6 12H18";
const RESIZE_HEADS = "M2.5 12L7.5 8.8V15.2ZM21.5 12L16.5 8.8V15.2Z";

/**
 * The cursor for sizing along a line turned `deg` (clockwise on screen) from across: a two-headed
 * arrow turned just as far, falling back to the nearest of the system's own.
 */
export function resizeCursor(deg: number): string {
  const turn = ((Math.round(deg) % 180) + 180) % 180;
  const fallback = RESIZE_KEYWORDS[Math.round(turn / 45) % 4];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" stroke-linejoin="round"><g transform="rotate(${turn} 12 12)"><path d="${RESIZE_LINE}" fill="none" stroke="#000000" stroke-width="3.5"/><path d="${RESIZE_HEADS}" fill="#000000" stroke="#000000" stroke-width="1.5"/><path d="${RESIZE_LINE}" fill="none" stroke="#FFFFFF" stroke-width="2"/><path d="${RESIZE_HEADS}" fill="#FFFFFF"/></g></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, ${fallback}`;
}
