/**
 * The cursor for turning something: a curved arrow with a head at each end (it turns either way),
 * white with a black outline like the system's own cursors.
 */
const TURN_ARC = "M4.93 12.43A10 10 0 0 1 19.07 12.43";
const TURN_HEADS = "M2.46 14.9L7.76 14.55L2.81 9.6ZM21.54 14.9L16.24 14.55L21.19 9.6Z";
const TURN_ARROW = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" stroke-linejoin="round"><path d="${TURN_ARC}" fill="none" stroke="#000000" stroke-width="3.5"/><path d="${TURN_HEADS}" fill="#000000" stroke="#000000" stroke-width="1.5"/><path d="${TURN_ARC}" fill="none" stroke="#FFFFFF" stroke-width="2"/><path d="${TURN_HEADS}" fill="#FFFFFF"/></svg>`;
export const TURN_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(TURN_ARROW)}") 12 12, alias`;
