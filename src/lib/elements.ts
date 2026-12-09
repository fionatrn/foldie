// Editing elements on a face. Every point is in the face's upright art frame
// (mm from the face's middle), the same frame the elements are stored in.

import type { TextElement } from "./design";
import type { Vec2 } from "./net";

/** Smallest font size a resize can reach, in mm: still legible once printed. */
export const MIN_TEXT_SIZE = 2;

const dist = (el: TextElement, p: Vec2) => Math.hypot(p[0] - el.x, p[1] - el.y);

/** Line height and average glyph width of the hand-drawn font, in ems. */
const LINE_HEIGHT = 1.2;
const GLYPH = 0.5;

/**
 * Size of the box around a text block, unturned, centred on (x, y). Estimated
 * from the font's average glyph width so it needs no layout pass, which
 * keeps it the same on screen, in print and in tests.
 */
export function textBox(el: TextElement) {
  const lines = el.text.split("\n");
  const longest = Math.max(2, ...lines.map((l) => l.length));
  return { w: longest * GLYPH * el.size, h: lines.length * LINE_HEIGHT * el.size };
}

/** Within this many degrees of a right angle, a turn snaps straight. */
const SNAP = 4;

/**
 * Drag the turn handle (straight above the text) to `pointer`: the text turns
 * to face it, in whole degrees, snapping straight near 0°, 90°, 180° and -90°.
 */
export function rotateText(el: TextElement, pointer: Vec2): TextElement {
  let deg = Math.round((Math.atan2(pointer[0] - el.x, el.y - pointer[1]) * 180) / Math.PI);
  const straight = Math.round(deg / 90) * 90;
  if (Math.abs(deg - straight) <= SNAP) deg = straight;
  if (deg <= -180) deg += 360;
  return { ...el, rotate: deg };
}

/**
 * Drag a corner handle from `from` to `to`: the box scales about its middle,
 * and the font scales with it.
 */
export function resizeText(el: TextElement, from: Vec2, to: Vec2): TextElement {
  return { ...el, size: Math.max(MIN_TEXT_SIZE, el.size * (dist(el, to) / dist(el, from))) };
}
