// Editing elements on a face. Every point is in the face's upright art frame
// (mm from the face's middle), the same frame the elements are stored in.

import { artFrame, type Face, type Vec2 } from "./net";
import { fontOf, newElementId, type FaceElement, type PhotoPlace, type TextElement } from "./design";

/** Smallest font size a resize can reach, in mm: still legible once printed. */
export const MIN_TEXT_SIZE = 2;
/** Smallest a sticker can be made, in mm across: still worth cutting out round. */
export const MIN_STICKER_SIZE = 3;

const dist = (el: { x: number; y: number }, p: Vec2) => Math.hypot(p[0] - el.x, p[1] - el.y);

/** How much wider bold glyphs run than regular ones. */
const BOLD_WIDER = 1.08;

/** Line height, in ems. */
const LINE_HEIGHT = 1.2;

/**
 * Size of the box around a text block, unturned, centred on (x, y). Estimated
 * from the font's average glyph width so it needs no layout pass, which
 * keeps it the same on screen, in print and in tests.
 */
export function textBox(el: TextElement) {
  const lines = el.text.split("\n");
  const longest = Math.max(2, ...lines.map((l) => l.length));
  const weight = el.bold ? BOLD_WIDER : 1;
  return { w: longest * fontOf(el).glyph * weight * el.size, h: lines.length * LINE_HEIGHT * el.size };
}

/** The box around any element, unturned, centred on (x, y): a text's lines, or a sticker's square. */
export function elementBox(el: FaceElement) {
  return el.kind === "text" ? textBox(el) : { w: el.w, h: el.h };
}

/** Within this many degrees of a right angle, a turn snaps straight. */
const SNAP = 4;

/**
 * Drag the turn handle (straight above the text) to `pointer`: the text turns
 * to face it, in whole degrees, snapping straight near 0°, 90°, 180° and -90°.
 */
export function rotateText<T extends { x: number; y: number; rotate: number }>(el: T, pointer: Vec2): T {
  let deg = Math.round((Math.atan2(pointer[0] - el.x, el.y - pointer[1]) * 180) / Math.PI);
  const straight = Math.round(deg / 90) * 90;
  if (Math.abs(deg - straight) <= SNAP) deg = straight;
  if (deg <= -180) deg += 360;
  return { ...el, rotate: deg };
}

/**
 * Drag a corner handle from `from` to `to`: the box scales about its middle,
 * and the font (or the sticker) scales with it.
 */
export function resizeElement<T extends FaceElement>(el: T, from: Vec2, to: Vec2): T {
  const k = dist(el, to) / Math.max(1e-6, dist(el, from));
  if (el.kind === "text") return { ...el, size: Math.max(MIN_TEXT_SIZE, el.size * k) };
  // A sticker keeps its shape: its shorter side stops at the smallest size.
  const fit = Math.max(k, MIN_STICKER_SIZE / Math.min(el.w, el.h));
  return { ...el, w: el.w * fit, h: el.h * fit };
}

/**
 * Drag a side handle to `pointer`: the box grows or shrinks along that one side, about its
 * middle, as wide (or tall) as twice the pointer's distance from the middle along its own turn.
 */
export function stretchElement<T extends { x: number; y: number; rotate: number; w: number; h: number }>(el: T, side: "w" | "h", pointer: Vec2): T {
  const t = (el.rotate * Math.PI) / 180;
  const [dx, dy] = [pointer[0] - el.x, pointer[1] - el.y];
  const along = side === "w" ? dx * Math.cos(t) + dy * Math.sin(t) : -dx * Math.sin(t) + dy * Math.cos(t);
  return { ...el, [side]: Math.max(MIN_STICKER_SIZE, 2 * Math.abs(along)) };
}

/** Smallest a photo can be made, as a share of its face. */
export const MIN_PHOTO_SCALE = 0.1;

/** The box a page's photo fills, unturned, centred on (x, y): the face's own box, scaled. */
export function photoBox(place: PhotoPlace, face: { w: number; h: number }) {
  return { w: face.w * place.scale, h: face.h * place.scale };
}

/** Drag the photo's corner handle from `from` to `to`: it scales about its middle, as text does. */
export function resizePhoto(place: PhotoPlace, from: Vec2, to: Vec2): PhotoPlace {
  return { ...place, scale: Math.max(MIN_PHOTO_SCALE, place.scale * (dist(place, to) / Math.max(1e-6, dist(place, from)))) };
}

/**
 * A copy of `el` to paste onto `face`, among the elements already there: a new
 * id, and nudged down and right past any element sitting on the same spot, so a
 * paste never hides under what it was copied from. Kept inside the face.
 */
export function pasteElement<T extends FaceElement>(el: T, face: Face, existing: FaceElement[], id = newElementId()): T {
  const { w, h } = artFrame(face);
  const step = el.kind === "text" ? el.size * 0.8 : Math.min(el.w, el.h) * 0.3;
  const inside = (v: number, half: number) => Math.max(-half, Math.min(half, v));
  let x = inside(el.x, w / 2);
  let y = inside(el.y, h / 2);
  for (let i = 0; i < 50 && existing.some((e) => Math.abs(e.x - x) < 0.5 && Math.abs(e.y - y) < 0.5); i++) {
    x = inside(x + step, w / 2);
    y = inside(y + step, h / 2);
  }
  return { ...el, id, x, y };
}
