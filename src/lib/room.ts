// What is left of the stage once the floating cards and bars are set over it:
// pages and the whole net fit into that part, so nothing hides under a card.

/** Pixels at each edge of the stage that floating tools cover. */
export type Room = { left: number; top: number; right: number; bottom: number };

/** A box on screen, as getBoundingClientRect gives it. */
export type Box = { left: number; top: number; right: number; bottom: number };

const SIDES = ["left", "top", "right", "bottom"] as const;

/**
 * The room the `cards` leave on `stage`: each card that lies over the stage
 * covers it from the side it reaches in from least, plus a `gap` to breathe.
 * Cards beside the stage (stacked under it on small screens) cover nothing.
 * Every side keeps at least what `edge` gives it.
 */
export function roomAround(stage: Box, cards: Box[], edge: Room, gap: number): Room {
  const room = { ...edge };
  for (const c of cards) {
    if (c.right <= stage.left || c.left >= stage.right || c.bottom <= stage.top || c.top >= stage.bottom) continue;
    const cut: Room = {
      left: c.right - stage.left,
      top: c.bottom - stage.top,
      right: stage.right - c.left,
      bottom: stage.bottom - c.top,
    };
    const side = SIDES.reduce((a, b) => (cut[b] < cut[a] ? b : a));
    room[side] = Math.max(room[side], Math.round(cut[side] + gap));
  }
  return room;
}

export const sameRoom = (a: Room, b: Room) => SIDES.every((s) => a[s] === b[s]);
