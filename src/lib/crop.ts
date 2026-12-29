// Cropping a photo: a frame over the whole picture, of which only what is inside shows. A place's
// box is that frame, so a cropped photo is moved, sized and stretched as any other. Points are in
// the face's upright art frame (mm from the face's middle), as in `elements`.

import type { Crop, PhotoElement, PhotoPlace } from "./design";
import { boxed, type Grip, MIN_STICKER_SIZE, photoBox, turned } from "./elements";
import type { Vec2 } from "./net";

type Size = { w: number; h: number };

const ALL: Crop = { x: 0, y: 0, w: 1, h: 1 };

/** `crop` on the picture as it is seen, or back again: in a mirror, counted from the other side. */
const asSeen = (c: Crop, { flipX, flipY }: PhotoPlace): Crop => ({ ...c, x: flipX ? 1 - c.x - c.w : c.x, y: flipY ? 1 - c.y - c.h : c.y });

/** The whole picture's box, what is cropped off too, unturned, centred on its (x, y). */
export function wholePicture(place: PhotoPlace, face: Size) {
  const { w: fw, h: fh } = photoBox(place, face);
  const c = asSeen(place.crop ?? ALL, place);
  const [w, h] = [fw / c.w, fh / c.h];
  const [dx, dy] = turned([(0.5 - c.x - c.w / 2) * w, (0.5 - c.y - c.h / 2) * h], place.rotate);
  return { x: place.x + dx, y: place.y + dy, rotate: place.rotate, w, h };
}

/** `place` cropped to `seen`, a part of the picture as it is seen, the picture staying where it is. */
function cropped(place: PhotoPlace, face: Size, seen: Crop): PhotoPlace {
  const whole = wholePicture(place, face);
  const [dx, dy] = turned([(seen.x + seen.w / 2 - 0.5) * whole.w, (seen.y + seen.h / 2 - 0.5) * whole.h], place.rotate);
  const next = { ...boxed(place, face, { w: seen.w * whole.w, h: seen.h * whole.h }), x: whole.x + dx, y: whole.y + dy };
  delete next.crop;
  return seen.w > 1 - 1e-6 && seen.h > 1 - 1e-6 ? next : { ...next, crop: asSeen(seen, place) };
}

/** How far the pointer went from `from` to `to` along the picture's own sides, as shares of it. */
function gone(place: PhotoPlace, face: Size, from: Vec2, to: Vec2): Vec2 {
  const { w, h } = wholePicture(place, face);
  const [x, y] = turned([to[0] - from[0], to[1] - from[1]], -place.rotate);
  return [x / w, y / h];
}

const within = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** One stretch of the frame, `size` long from `at`, its near (-1) or far (1) end pulled by `by`: inside the picture, never shorter than `least`. */
function pulled(at: number, size: number, end: -1 | 0 | 1, by: number, least: number): [at: number, size: number] {
  const min = Math.min(least, size);
  if (end === 1) return [at, within(size + by, min, 1 - at)];
  if (end === -1) {
    const start = within(at + by, 0, at + size - min);
    return [start, at + size - start];
  }
  return [at, size];
}

/** Pull the frame's `grip` side or corner from `from` to `to`: more or less of the picture shows there, the rest as it was. */
export function pullCrop(place: PhotoPlace, face: Size, grip: Grip, from: Vec2, to: Vec2): PhotoPlace {
  const whole = wholePicture(place, face);
  const [dx, dy] = gone(place, face, from, to);
  const c = asSeen(place.crop ?? ALL, place);
  const [x, w] = pulled(c.x, c.w, grip[0], dx, MIN_STICKER_SIZE / whole.w);
  const [y, h] = pulled(c.y, c.h, grip[1], dy, MIN_STICKER_SIZE / whole.h);
  return cropped(place, face, { x, y, w, h });
}

/** Drag the frame over the picture from `from` to `to`: another part of it shows, as large. */
export function slideCrop(place: PhotoPlace, face: Size, from: Vec2, to: Vec2): PhotoPlace {
  const [dx, dy] = gone(place, face, from, to);
  const c = asSeen(place.crop ?? ALL, place);
  return cropped(place, face, { ...c, x: within(c.x + dx, 0, 1 - c.w), y: within(c.y + dy, 0, 1 - c.h) });
}

/** A photo beside a page's own as that one is placed, on a face as large as its box, to crop it likewise. */
export const placeOfPhoto = ({ x, y, rotate, flipX, flipY, crop }: PhotoElement): PhotoPlace => ({ x, y, scale: 1, rotate, wide: 1, tall: 1, flipX, flipY, crop });

/** `el` with the frame it is cropped with dragged from `from` to `to` by its `grip`: a side or corner pulled, or (0, 0) the whole of it. */
export function cropPhoto<T extends PhotoElement>(el: T, grip: Grip, from: Vec2, to: Vec2): T {
  const place = grip[0] || grip[1] ? pullCrop(placeOfPhoto(el), el, grip, from, to) : slideCrop(placeOfPhoto(el), el, from, to);
  const next = { ...el, x: place.x, y: place.y, ...photoBox(place, el) };
  delete next.crop;
  return place.crop ? { ...next, crop: place.crop } : next;
}
