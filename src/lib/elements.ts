// Editing elements on a face. Every point is in the face's upright art frame
// (mm from the face's middle), the same frame the elements are stored in.

import { artFrame, type Face, type Vec2 } from "./net";
import { wrap } from "./camera";
import { fontOf, newElementId, PHOTO_COVER, PHOTO_ID, shapeLine, type FaceDesign, type FaceElement, isStandIn, type LabelElement, type Mirrored, type PhotoElement, type PhotoPlace, type TextElement } from "./design";
import { labelOf } from "./labels";
import { shapeOf } from "./shapes";
import { snapAngle } from "./snap";

/** Smallest font size a resize can reach, in mm: 4 pt, the small print on a pack, still legible once printed. */
export const MIN_TEXT_SIZE = 1.4;
/** Smallest a sticker can be made, in mm across: still worth cutting out round. */
export const MIN_STICKER_SIZE = 3;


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

/** The box around any element, unturned, centred on (x, y): a text's lines, or a sticker's square; a line's holds all its width. */
export function elementBox(el: FaceElement) {
  if (el.kind === "text") return textBox(el);
  return { w: el.w, h: el.kind === "shape" && shapeOf(el.shape).open ? Math.max(el.h, shapeLine(el)) : el.h };
}

/** How far past its box an element's ink can reach, in mm: half an outline, and glyphs a little wider than guessed. */
const INK_PAST_BOX = 1;

/** Something on a page by the turned box it fills: an element, or the photo. */
type Boxed = { id: string; x: number; y: number; rotate: number; box: { w: number; h: number } };
const boxedElement = (el: FaceElement): Boxed => ({ id: el.id, x: el.x, y: el.y, rotate: el.rotate, box: elementBox(el) });

/** Where an element reaches on the page, its turned box's corners taken in: left, top, right, bottom. */
function reach(el: Boxed) {
  const { w: bw, h: bh } = el.box;
  const [w, h] = [bw + 2 * INK_PAST_BOX, bh + 2 * INK_PAST_BOX];
  const t = (el.rotate * Math.PI) / 180;
  const [c, d] = [Math.abs(Math.cos(t)), Math.abs(Math.sin(t))];
  const [rx, ry] = [(w * c + h * d) / 2, (w * d + h * c) / 2];
  return [el.x - rx, el.y - ry, el.x + rx, el.y + ry];
}

const touch = (a: Boxed, b: Boxed) => {
  const [p, q] = [reach(a), reach(b)];
  return p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3];
};

/**
 * The elements with `id` moved a layer up (1, drawn later, over more) or down (-1): past the ones
 * it does not touch, which it changes nothing to pass, to just over or under the next one it lies
 * on; to the very top or bottom when none that way touch it. Measured by boxes, so anything whose
 * ink could show over or under it counts, see-through insides too. As they are at the top or bottom.
 */
export function restack(elements: FaceElement[], id: string, by: 1 | -1): FaceElement[] {
  const stack = elements.map(boxedElement);
  const next = moveLayer(stack, id, by);
  return next === stack ? elements : next.map((b) => elements[stack.indexOf(b)]);
}

function moveLayer(stack: Boxed[], id: string, by: 1 | -1): Boxed[] {
  const i = stack.findIndex((b) => b.id === id);
  if (i < 0 || i + by < 0 || i + by >= stack.length) return stack;
  const it = stack[i];
  let j = i + by;
  while (j + by >= 0 && j + by < stack.length && !touch(it, stack[j])) j += by;
  const next = stack.filter((b) => b !== it);
  next.splice(j, 0, it);
  return next;
}

/** A page's elements under its photo and over it, each bottom up. */
export const layersAround = ({ elements }: Pick<FaceDesign, "elements">) => ({ under: elements.filter((e) => e.under), over: elements.filter((e) => !e.under) });

/** What lies on a page, bottom up: its elements' ids, and `PHOTO_ID` where it has a photo. */
export function layerIds(page: Pick<FaceDesign, "elements" | "image">): string[] {
  const { under, over } = layersAround(page);
  return [...under.map((e) => e.id), ...(page.image ? [PHOTO_ID] : []), ...over.map((e) => e.id)];
}

const lifted = <T extends FaceElement>(el: T): T => {
  if (!el.under) return el;
  const next = { ...el };
  delete next.under;
  return next;
};

/** `page`, `size` across, with an element or its photo (`PHOTO_ID`) moved a layer up or down, as `restack` does. */
export function restackPage(page: FaceDesign, size: { w: number; h: number }, id: string, by: 1 | -1): FaceDesign {
  const place = page.photo ?? PHOTO_COVER;
  const byId = new Map(page.elements.map((e) => [e.id, e]));
  const stack = layerIds(page).map((l): Boxed => {
    const el = byId.get(l);
    return el ? boxedElement(el) : { id: PHOTO_ID, x: place.x, y: place.y, rotate: place.rotate, box: photoBox(place, size) };
  });
  const next = moveLayer(stack, id, by);
  if (next === stack) return page;
  const photoAt = next.findIndex((b) => b.id === PHOTO_ID);
  const elements = next.flatMap((b, i) => {
    const el = byId.get(b.id);
    return el ? [i < photoAt ? { ...el, under: true as const } : lifted(el)] : [];
  });
  return { ...page, elements };
}

/** `page` with its photo taken off, and its elements no longer under one: the next photo lies at the bottom again. */
export const withoutPhoto = (page: FaceDesign): FaceDesign => ({ ...page, image: undefined, photo: undefined, elements: page.elements.map(lifted) });

/** The photos on a page, bottom up, one that is there twice only once. */
export function photosOn(page: Pick<FaceDesign, "elements" | "image">): string[] {
  const { under, over } = layersAround(page);
  const images = (els: FaceElement[]) => els.flatMap((e) => (e.kind === "photo" ? [e.image] : []));
  return [...new Set([...images(under), ...(page.image ? [page.image] : []), ...images(over)])];
}

/** `page` with the photo `image` taken off, wherever it is on it. */
export function withoutImage(page: FaceDesign, image: string): FaceDesign {
  const rest = { ...page, elements: page.elements.filter((e) => e.kind !== "photo" || e.image !== image) };
  return page.image === image ? withoutPhoto(rest) : rest;
}

/** Whether a photo put on `page` is its first, or takes the place of a template's stand-in. */
export const takesFirstPhoto = (page: FaceDesign) => (page.image ? isStandIn(page.image) : photosOn(page).length === 0);

/** The photo `image`, placed as a page's own is on a face, as an element beside it. */
export function photoElement(image: string, place: PhotoPlace, face: { w: number; h: number }): PhotoElement {
  const { x, y, rotate, flipX, flipY, crop } = place;
  return { id: newElementId(), kind: "photo", image, x, y, ...photoBox(place, face), rotate, ...(flipX && { flipX }), ...(flipY && { flipY }), ...(crop && { crop }) };
}

/** How large one more photo is put on a page, next to its first: that one shows around it. */
const NEXT_PHOTO = 0.6;

/** One more photo for a page shown turned `turn` degrees clockwise: whole, the right way up, smaller than a first one. */
export function nextPhoto(image: string, face: { w: number; h: number }, turn: number, shape: number | undefined): PhotoElement {
  const el = photoElement(image, newPhotoPlace(face, turn, shape) ?? PHOTO_COVER, face);
  return { ...el, w: el.w * NEXT_PHOTO, h: el.h * NEXT_PHOTO };
}

/** `page` with a copy of `el` on it, and that copy's id: nudged off one on the same spot; a photo right over the topmost photo, anything else on top. */
export function withCopy(page: FaceDesign, face: Face, el: FaceElement): [FaceDesign, string] {
  const first = page.image ? [page.photo ?? PHOTO_COVER] : [];
  const copy = pasteElement(el, face, el.kind === "photo" ? [...page.elements, ...first] : page.elements);
  if (el.kind !== "photo") return [{ ...page, elements: [...page.elements, copy] }, copy.id];
  const { under, over } = layersAround(page);
  const at = over.findLastIndex((e) => e.kind === "photo") + 1;
  return [{ ...page, elements: [...under, ...over.slice(0, at), copy, ...over.slice(at)] }, copy.id];
}

/** The element drawn on top at `at`, if any: the last one whose turned box holds the point. Empty text is not there to hit. */
export function elementAt(elements: FaceElement[], at: Vec2): FaceElement | null {
  for (const el of [...elements].reverse()) {
    if (el.kind === "text" && !el.text) continue;
    const { w, h } = elementBox(el);
    const a = (-el.rotate * Math.PI) / 180;
    const [dx, dy] = [at[0] - el.x, at[1] - el.y];
    const x = dx * Math.cos(a) - dy * Math.sin(a);
    const y = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2) return el;
  }
  return null;
}

/** What a click at `at` picks on a page `size` across: the topmost thing there, an element or the page's photo (`PHOTO_ID`), if any. */
export function pickAt(page: Pick<FaceDesign, "elements" | "image" | "photo">, size: { w: number; h: number }, at: Vec2): string | null {
  const { under, over } = layersAround(page);
  const el = elementAt(over, at);
  if (el) return el.id;
  if (page.image && onPhoto(page, size, at)) return PHOTO_ID;
  return elementAt(under, at)?.id ?? null;
}

function onPhoto(page: Pick<FaceDesign, "photo">, size: { w: number; h: number }, at: Vec2) {
  const place = page.photo ?? PHOTO_COVER;
  const { w, h } = photoBox(place, size);
  const a = (-place.rotate * Math.PI) / 180;
  const [dx, dy] = [at[0] - place.x, at[1] - place.y];
  const [x, y] = [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)];
  return Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2;
}

/** `text` broken into `lines` lines of about even length, at spaces. */
export function wrapWords(text: string, lines: number) {
  const words = text.trim().split(/\s+/);
  const target = text.trim().length / lines;
  const out: string[] = [];
  let line = "";
  for (const word of words) {
    const longer = line ? `${line} ${word}` : word;
    // Break before this word when the line is already nearer the target without it.
    if (line && out.length < lines - 1 && Math.abs(line.length - target) < Math.abs(longer.length - target)) {
      out.push(line);
      line = word;
    } else line = longer;
  }
  return [...out, line].join("\n");
}

/** Most lines a text sticker's words are broken into by themselves. */
const MAX_LABEL_LINES = 4;

/**
 * The words of a text sticker as a text of their own, set to fit inside it: broken into as many
 * lines as lets them be largest, centred, as large as the label's inside allows, turned with it.
 * More words, smaller words. Lines the user broke themselves stay as they are. Never larger than
 * the inside's height over 1.6, so one short word reads as a label rather than a poster.
 */
export function labelText(el: LabelElement): TextElement {
  const inner = labelOf(el.label).inner(el.w, el.h);
  const fit = (text: string) => {
    const unit = textBox({ id: el.id, kind: "text", text, x: 0, y: 0, size: 1, rotate: 0, font: el.font });
    return { text, size: Math.max(0.5, Math.min(inner.w / unit.w, inner.h / unit.h, inner.h / 1.6)) };
  };
  const words = el.text.trim().split(/\s+/).length;
  const tries = el.text.includes("\n") ? [fit(el.text)] : Array.from({ length: Math.min(words, MAX_LABEL_LINES) }, (_, i) => fit(wrapWords(el.text, i + 1)));
  // Ties go to fewer lines.
  const { text, size } = tries.reduce((best, t) => (t.size > best.size * 1.001 ? t : best));
  const t = (el.rotate * Math.PI) / 180;
  return {
    id: el.id,
    kind: "text",
    text,
    x: el.x + inner.x * Math.cos(t) - inner.y * Math.sin(t),
    y: el.y + inner.x * Math.sin(t) + inner.y * Math.cos(t),
    size,
    rotate: el.rotate,
    ...(el.font && { font: el.font }),
    ...(el.color && { color: el.color }),
  };
}

/**
 * Drag the turn handle (straight above the text) to `pointer`: the text turns
 * to face it, in whole degrees, snapping to the steps of 45° nearby; `free` leaves it where the pointer is.
 */
export function rotateText<T extends { x: number; y: number; rotate: number }>(el: T, pointer: Vec2, free = false): T {
  let deg = snapAngle((Math.atan2(pointer[0] - el.x, el.y - pointer[1]) * 180) / Math.PI, free);
  if (deg <= -180) deg += 360;
  return { ...el, rotate: deg };
}

/**
 * `el` as a mirror shows it, where it is: left and right swapped along "x", top and bottom along "y".
 * It is the page that is seen in the mirror, so what leans one way leans the other after.
 */
export function mirrored<T extends { rotate: number } & Mirrored>(el: T, along: "x" | "y"): T {
  const flip = along === "x" ? "flipX" : "flipY";
  const next = { ...el, rotate: el.rotate === 180 ? 180 : 0 - el.rotate };
  if (el[flip]) delete next[flip];
  else next[flip] = true;
  return next;
}

/** Which corner or side of a box a handle sits on, in its own unturned frame: -1 left or top, 1 right or bottom, 0 the middle. */
export type Grip = [-1 | 0 | 1, -1 | 0 | 1];

/** `v` (in the box's own frame) turned `deg` onto the page. */
export function turned([x, y]: Vec2, deg: number): Vec2 {
  const t = (deg * Math.PI) / 180;
  return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
}

/**
 * Pull the `grip` corner of a box (w × h, centred on `at`, turned) from `from` to `to`: how much
 * it scales, about the opposite corner, by how far the pointer has gone along the diagonal.
 */
function cornerScale(at: { x: number; y: number; rotate: number }, { w, h }: { w: number; h: number }, grip: Grip, from: Vec2, to: Vec2) {
  const [ax, ay] = turned([(-grip[0] * w) / 2, (-grip[1] * h) / 2], at.rotate);
  const anchor: Vec2 = [at.x + ax, at.y + ay];
  const [dx, dy] = [-ax * 2, -ay * 2];
  const along = (p: Vec2) => (p[0] - anchor[0]) * dx + (p[1] - anchor[1]) * dy;
  const k = Math.max(0, along(to) / Math.max(1e-6, along(from)));
  /** Where the middle goes once the box is scaled by `f` about the opposite corner. */
  const middle = (f: number) => ({ x: anchor[0] - ax * f, y: anchor[1] - ay * f });
  return { k, middle };
}

/**
 * Drag the `grip` corner from `from` to `to`: the box scales about the opposite corner, which
 * stays put, and the font (or the sticker) scales with it.
 */
export function resizeElement<T extends FaceElement>(el: T, grip: Grip, from: Vec2, to: Vec2): T {
  const { k, middle } = cornerScale(el, elementBox(el), grip, from, to);
  if (el.kind === "text") {
    const size = Math.max(MIN_TEXT_SIZE, el.size * k);
    return { ...el, size, ...middle(size / el.size) };
  }
  // A sticker keeps its shape: its shorter side stops at the smallest size.
  const fit = Math.max(k, MIN_STICKER_SIZE / Math.min(el.w, el.h));
  return { ...el, w: el.w * fit, h: el.h * fit, ...middle(fit) };
}

/**
 * Drag the `grip` side to `pointer`: the box grows or shrinks across that one side, along its own
 * turn, up to the pointer, while the opposite side stays put.
 */
export function stretchElement<T extends { x: number; y: number; rotate: number; w: number; h: number }>(el: T, grip: Grip, pointer: Vec2): T {
  const side = grip[0] ? "w" : "h";
  const sign = grip[0] || grip[1];
  const axis = turned(side === "w" ? [1, 0] : [0, 1], el.rotate);
  const along = (pointer[0] - el.x) * axis[0] + (pointer[1] - el.y) * axis[1];
  const size = Math.max(MIN_STICKER_SIZE, sign * along + el[side] / 2);
  const shift = (sign * (size - el[side])) / 2;
  return { ...el, [side]: size, x: el.x + axis[0] * shift, y: el.y + axis[1] * shift };
}

/** Smallest a photo can be made, as a share of its face. */
export const MIN_PHOTO_SCALE = 0.1;

/** The box a page's photo fills, unturned, centred on (x, y): the face's own box, scaled and stretched. */
export function photoBox(place: PhotoPlace, face: { w: number; h: number }) {
  const [w, h] = place.sideways ? [face.h, face.w] : [face.w, face.h];
  return { w: w * place.scale * (place.wide ?? 1), h: h * place.scale * (place.tall ?? 1) };
}

/**
 * Where a photo put on a face goes, for a page shown turned `turn` degrees clockwise: the right way up, covering the face;
 * nothing for one not turned. One that takes the place of a photo moved by hand (`before`) stays there.
 */
export function coverPhoto(face: { w: number; h: number }, turn: number, before?: PhotoPlace): PhotoPlace | undefined {
  if (before && !sameCover(before, coverPhoto(face, -before.rotate) ?? PHOTO_COVER)) return before;
  if (!turn) return undefined;
  const sideways = Math.round(turn / 90) % 2 !== 0;
  // What is left of the turn past whole quarters: the box grows until the face's corners are in it.
  const past = ((turn - Math.round(turn / 90) * 90) * Math.PI) / 180;
  const [c, s] = [Math.cos(past), Math.abs(Math.sin(past))];
  const [long, short] = [Math.max(face.w, face.h), Math.min(face.w, face.h)];
  return { ...PHOTO_COVER, scale: c + (s * long) / short, rotate: wrap(-turn), ...(sideways && { sideways }) };
}
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const sameCover = (a: PhotoPlace, b: PhotoPlace) =>
  a.x === b.x && a.y === b.y && !a.flipX && !a.flipY && !a.crop && !b.crop && !!a.sideways === !!b.sideways && near(a.wide ?? 1, b.wide ?? 1) && near(a.tall ?? 1, b.tall ?? 1) && near(a.scale, b.scale);

/** `place` without a stretch of its own: a picture there is cut to its box. */
function cutToBox(place: PhotoPlace): PhotoPlace {
  const plain = { ...place };
  delete plain.wide;
  delete plain.tall;
  return plain;
}

/** `place` with its box made `w` × `h` mm about the same middle. */
export function boxed(place: PhotoPlace, face: { w: number; h: number }, { w, h }: { w: number; h: number }): PhotoPlace {
  const plain = cutToBox(place);
  const full = photoBox(plain, face);
  return { ...plain, wide: w / full.w, tall: h / full.h };
}

/** A picture of `shape` (its width over its height) put where `place` is, all of it to see: as large as fits in the face's box, scaled. */
export function wholePhoto(place: PhotoPlace, face: { w: number; h: number }, shape: number): PhotoPlace {
  const { w, h } = photoBox({ ...place, wide: 1, tall: 1 }, face);
  const next = boxed(place, face, { w: Math.min(w, h * shape), h: Math.min(h, w / shape) });
  // What was cropped off was another picture's.
  delete next.crop;
  return next;
}

/**
 * Where a photo with no place of its own is: covering the face, what is cut off there reaching past
 * it, so that making it smaller brings that in. Until its `shape` is known, the face's own box.
 */
export function coveringPhoto(face: { w: number; h: number }, shape: number | undefined): PhotoPlace {
  return uncutPhoto(PHOTO_COVER, face, shape);
}

/**
 * A place from before photos had their own shape, cut to its page's, with what was cut off back: the
 * same middle, the picture as large as it was. Any other, or one whose `shape` is not known yet, as it is.
 */
export function uncutPhoto(place: PhotoPlace, face: { w: number; h: number }, shape: number | undefined): PhotoPlace {
  if (!shape || isUncut(place)) return place;
  const { w, h } = photoBox(place, face);
  return boxed(place, face, { w: Math.max(w, h * shape), h: Math.max(h, w / shape) });
}

/** Whether a photo at `place` fills its box whole, stretched to it, rather than cut to it. */
export const isUncut = (place: Pick<PhotoPlace, "wide" | "tall">) => place.wide !== undefined || place.tall !== undefined;

/** A photo's place on the face `from` as it is on the face `to`: the same size in mm, all of the picture, once its `shape` is known. */
export function photoOnto(place: PhotoPlace, from: { w: number; h: number }, to: { w: number; h: number }, shape?: number): PhotoPlace {
  if (from.w === to.w && from.h === to.h) return place;
  const whole = uncutPhoto(place, from, shape);
  return isUncut(whole) ? boxed(whole, to, photoBox(whole, from)) : place;
}

/** A picture of `shape` in the middle of a face shown turned `turn` degrees clockwise: the right way up, as large as fits whole on it. */
function uprightPhoto(face: { w: number; h: number }, turn: number, shape: number): PhotoPlace {
  const quarters = Math.round(turn / 90);
  const sideways = quarters % 2 !== 0;
  const past = ((turn - quarters * 90) * Math.PI) / 180;
  const [c, s] = [Math.cos(past), Math.abs(Math.sin(past))];
  const [across, down] = sideways ? [face.h, face.w] : [face.w, face.h];
  const w = Math.min(across / (c + s / shape), down / (s + c / shape));
  return boxed({ ...PHOTO_COVER, rotate: turn ? wrap(-turn) : 0, ...(sideways && { sideways }) }, face, { w, h: w / shape });
}

/**
 * Where a photo put on a face goes, for a page shown turned `turn` degrees clockwise: whole and the right way up, or fitted
 * in where the one `before` it was moved to by hand. Until its `shape` is known, it covers the face.
 */
export function newPhotoPlace(face: { w: number; h: number }, turn: number, shape: number | undefined, before?: { place: PhotoPlace; shape?: number }): PhotoPlace | undefined {
  if (!shape) {
    const place = coverPhoto(face, turn, before?.place);
    if (!place) return place;
    const plain = cutToBox(place);
    // What was cropped off was another picture's.
    delete plain.crop;
    return plain;
  }
  if (before) {
    const back = -before.place.rotate;
    const asPut = sameCover(before.place, coverPhoto(face, back) ?? PHOTO_COVER) || (before.shape && sameCover(before.place, uprightPhoto(face, back, before.shape)));
    if (!asPut) return wholePhoto(before.place, face, shape);
  }
  return uprightPhoto(face, turn, shape);
}

/** Drag the photo's `grip` corner from `from` to `to`: it scales about the opposite corner, as a sticker does. */
export function resizePhoto(place: PhotoPlace, face: { w: number; h: number }, grip: Grip, from: Vec2, to: Vec2): PhotoPlace {
  const { k, middle } = cornerScale(place, photoBox(place, face), grip, from, to);
  // Its shorter share stops at the smallest; pulled in further than that already, it only grows.
  const least = place.scale * Math.min(1, place.wide ?? 1, place.tall ?? 1);
  const fit = Math.max(k, Math.min(1, MIN_PHOTO_SCALE / least));
  return { ...place, scale: place.scale * fit, ...middle(fit) };
}

/** Drag the photo's `grip` side to `pointer`: it gets wider or taller alone, as a sticker does. */
export function stretchPhoto(place: PhotoPlace, face: { w: number; h: number }, grip: Grip, pointer: Vec2): PhotoPlace {
  const box = photoBox(place, face);
  const { x, y, w, h } = stretchElement({ ...box, x: place.x, y: place.y, rotate: place.rotate }, grip, pointer);
  return { ...place, x, y, ...(grip[0] ? { wide: ((place.wide ?? 1) * w) / box.w } : { tall: ((place.tall ?? 1) * h) / box.h }) };
}

/**
 * A copy of `el` to paste onto `face`, among the elements already there: a new
 * id, and nudged down and right past any element sitting on the same spot, so a
 * paste never hides under what it was copied from, nor under the photo. Kept inside the face.
 */
export function pasteElement<T extends FaceElement>(el: T, face: Face, existing: { x: number; y: number }[], id = newElementId()): T {
  const { w, h } = artFrame(face);
  const step = el.kind === "text" ? el.size * 0.8 : (el.kind === "shape" && shapeOf(el.shape).open ? el.h : Math.min(el.w, el.h) * 0.3);
  const inside = (v: number, half: number) => Math.max(-half, Math.min(half, v));
  let x = inside(el.x, w / 2);
  let y = inside(el.y, h / 2);
  for (let i = 0; i < 50 && existing.some((e) => Math.abs(e.x - x) < 0.5 && Math.abs(e.y - y) < 0.5); i++) {
    x = inside(x + step, w / 2);
    y = inside(y + step, h / 2);
  }
  return { ...lifted(el), id, x, y };
}
