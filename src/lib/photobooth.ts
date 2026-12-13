// The photo booth: a box with a slot for a photo strip and a sign on its roof, its front wall carried on up into the sign's
// front, so the sign is part of the booth and has no bottom. The curtain and the photo strip are cut out on their own and
// glued on (see pieces.ts); everything else (the grey band, the sign's panel, the instructions, sample strips, the mirror)
// is printed on.

import type { Design, FaceElement, FontId, StickerElement, TextElement } from "./design";
import type { Face, NetTemplate, Vec2 } from "./net";
import type { StickerId } from "./stickers";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
// rect edges: 0 top, 1 right, 2 bottom, 3 left

// The booth: 8 cm wide, 3.8 deep, 6.4 tall, the sign 1.8 cm over the roof and 1 cm deep.
const W = 80;
const D = 38;
const H = 64;
const SIGN = { h: 18, d: 10 };
/** Where the front starts, down the flat net: under the sign's back, top and front. */
const Y = 2 * SIGN.h + SIGN.d;
/** The middle of the front on the flat net: the front's art is laid out from here. */
const FRONT: Vec2 = [D + W / 2, Y + H / 2];
/** A point on the front, in its art frame (mm from its middle, x right, y down), on the flat net. */
const onFront = (x: number, y: number): Vec2 => [FRONT[0] + x, FRONT[1] + y];

/** Where the photo strip comes out: a slit on the front, its middle and width. */
const SLOT = { x: -18, y: 8, w: 26 };
/** The grey band round the top. */
const BAND = 7;
/** The cabin: an opening in the right of the front down to the floor (art frame), as deep, and its seat at the back. */
const CABIN = { left: 6, right: 36, top: -H / 2 + BAND + 1, depth: 24, seat: { h: 16, d: 13 } };
const OPEN = { w: CABIN.right - CABIN.left, h: H / 2 - CABIN.top };
/** The curtain glued over the top of the opening, a little wider than it, so the seat shows under it. */
const CURTAIN = { x: (CABIN.left + CABIN.right) / 2, top: CABIN.top - 1, bottom: 6, w: OPEN.w + 2 };
/** Where the cabin is laid out on the flat net: its back's top left corner. */
const CABIN_AT: Vec2 = [270, 24];
const STRIP = { w: 22, segments: [16, 20, 22] };
const STRIP_AT: Vec2 = [200, 100];

/**
 * The cabin set in behind the opening: a back down to the seat, a ceiling, sides down to the floor, and the seat, its top and
 * front. Seen from inside, so everything folds towards its printed side (the front), not away from it.
 */
function cabin(): Face[] {
  const [x, y] = CABIN_AT;
  const { w } = OPEN;
  const back = OPEN.h - CABIN.seat.h;
  const d = CABIN.depth;
  const floor = y + back + CABIN.seat.h;
  return [
    { id: "cabin-back", name: "Cabin back", points: rect(x, y, w, back) },
    { id: "cabin-top", name: "Cabin ceiling", points: rect(x, y - d, w, d), fold: -90 },
    { id: "seat-top", name: "Seat", points: rect(x, y + back, w, CABIN.seat.d), fold: -90 },
    { id: "seat-front", name: "Seat front", points: rect(x, y + back + CABIN.seat.d, w, CABIN.seat.h), fold: 90 },
    // The sides hang off the back and run on down past it to the floor, beside the seat.
    { id: "cabin-left", name: "Cabin left", points: [[x - d, y], [x, y], [x, y + back], [x, floor], [x - d, floor]], fold: -90 },
    { id: "cabin-right", name: "Cabin right", points: [[x + w, y], [x + w + d, y], [x + w + d, floor], [x + w, floor], [x + w, y + back]], fold: -90 },
  ];
}

function photoBooth(): NetTemplate {
  const curtainH = CURTAIN.bottom - CURTAIN.top;
  // The photo strip in segments, one under the next, each folding down a little more as it comes out.
  let y = STRIP_AT[1];
  const strip: Face[] = STRIP.segments.map((h, i) => {
    const f: Face = {
      id: i ? `strip-${i + 1}` : "strip",
      name: i ? `Photo strip ${i + 1}` : "Photo strip",
      points: rect(STRIP_AT[0], y, STRIP.w, h),
      ...(i && { fold: 30 }),
    };
    y += h;
    return f;
  });
  return {
    slug: "photo-booth",
    name: "Photo booth",
    blurb: "A little booth with a sign on top, a curtain and a photo strip.",
    root: "base",
    faces: [
      // The sign: its back, top and front in a column over the booth's front, its ends either side of its front.
      { id: "sign-back", name: "Sign back", points: rect(D, 0, W, SIGN.h), upright: 180 },
      { id: "sign-top", name: "Sign top", points: rect(D, SIGN.h, W, SIGN.d) },
      // The front wall carried on up: no fold between them.
      { id: "sign-front", name: "Sign", points: rect(D, SIGN.h + SIGN.d, W, SIGN.h), fold: 0 },
      { id: "sign-left", name: "Sign left", points: rect(D - SIGN.d, SIGN.h + SIGN.d, SIGN.d, SIGN.h) },
      { id: "sign-right", name: "Sign right", points: rect(D + W, SIGN.h + SIGN.d, SIGN.d, SIGN.h) },
      // The front, its opening cut away up from the floor.
      {
        id: "front",
        name: "Front",
        points: [
          [D, Y],
          [D + W, Y],
          [D + W, Y + H],
          onFront(CABIN.right, H / 2),
          onFront(CABIN.right, CABIN.top),
          onFront(CABIN.left, CABIN.top),
          onFront(CABIN.left, H / 2),
          [D, Y + H],
        ],
      },
      { id: "left", name: "Left", points: rect(0, Y, D, H) },
      { id: "right", name: "Right", points: rect(D + W, Y, D, H) },
      // The base, its front edge in three: under the front, the opening (the cabin's floor), under the front again.
      {
        id: "base",
        name: "Base",
        points: [[D, Y + H], onFront(CABIN.left, H / 2), onFront(CABIN.right, H / 2), [D + W, Y + H], [D + W, Y + H + D], [D, Y + H + D]],
      },
      { id: "back", name: "Back", points: rect(D, Y + H + D, W, H), upright: 180 },
      // The roof, off the back's top: the sign stands on it.
      { id: "lid", name: "Roof", points: rect(D, Y + 2 * H + D, W, D), upright: 180 },
      ...cabin(),
      { id: "curtain", name: "Curtain", points: rect(STRIP_AT[0] + 30, STRIP_AT[1], CURTAIN.w, curtainH) },
      ...strip,
    ],
    tabs: [
      { face: "base", edge: 3 },
      { face: "base", edge: 5 },
      { face: "back", edge: 1 },
      { face: "back", edge: 3 },
      { face: "lid", edge: 1 },
      { face: "lid", edge: 2, depth: 6 },
      { face: "lid", edge: 3 },
      // The sign's back glued down onto the roof, its ends onto its back, its top onto its ends.
      { face: "sign-back", edge: 0, depth: 6 },
      { face: "sign-back", edge: 1 },
      { face: "sign-back", edge: 3 },
      { face: "sign-top", edge: 1 },
      { face: "sign-top", edge: 3 },
      // The cabin: its ceiling and sides glued to the front round the opening, the ceiling and seat onto the sides.
      { face: "cabin-top", edge: 0, depth: 5 },
      { face: "cabin-top", edge: 1 },
      { face: "cabin-top", edge: 3 },
      { face: "cabin-left", edge: 4, depth: 5 },
      { face: "cabin-right", edge: 1, depth: 5 },
      { face: "seat-top", edge: 1 },
      { face: "seat-top", edge: 3 },
      { face: "seat-front", edge: 1 },
      { face: "seat-front", edge: 3 },
    ],
    lines: [{ id: "slot", face: "front", kind: "slit", a: onFront(SLOT.x - SLOT.w / 2, SLOT.y), b: onFront(SLOT.x + SLOT.w / 2, SLOT.y) }],
    pieces: [
      { root: "base", name: "Booth" },
      // Set in behind the opening, its back as deep as the cabin.
      { root: "cabin-back", name: "Cabin", on: { face: "front", at: onFront((CABIN.left + CABIN.right) / 2, CABIN.top + (OPEN.h - CABIN.seat.h) / 2), inset: CABIN.depth } },
      { root: "curtain", name: "Curtain", on: { face: "front", at: onFront(CURTAIN.x, CURTAIN.top + curtainH / 2) } },
      // Its top in the slot, coming out nearly level, then curling down.
      { root: "strip", name: "Photo strip", on: { face: "front", at: onFront(SLOT.x, SLOT.y), from: [STRIP_AT[0] + STRIP.w / 2, STRIP_AT[1]], tilt: 72 } },
    ],
  };
}

export const PHOTO_BOOTH = photoBooth();

// ---------------------------------------------------------------------------
// Its example design, as the booth in the picture: pale grey, a grey band, a black sign with a white panel, a green curtain.

const INK = "#2F2E2C";
const BODY = "#E3E2DF";
const ROOF = "#ECEBE8";
const BAND_GREY = "#A9A8A4";
const LOWER_GREY = "#9C9B97";
const CABIN_WALL = "#D3D1CC";
const GREEN = "#5E8B62";
const DEEP_GREEN = "#46704B";
const PAPER = "#FFFFFF";
const PHOTO_GREY = "#8E8D89";
const SHINE = "#D5D4D0";

let n = 0;
const sticker = (sticker: StickerId, x: number, y: number, w: number, h: number, rotate = 0, color = INK): StickerElement => ({
  id: `booth-${n++}`,
  kind: "sticker",
  sticker,
  x,
  y,
  w,
  h,
  rotate,
  color,
});
const text = (words: string, x: number, y: number, size: number, look: { font?: FontId; bold?: boolean; color?: string; rotate?: number } = {}): TextElement => ({
  id: `booth-${n++}`,
  kind: "text",
  text: words,
  x,
  y,
  size,
  rotate: look.rotate ?? 0,
  color: look.color ?? INK,
  ...(look.font && { font: look.font }),
  ...(look.bold && { bold: true }),
});
const page = (fill: string, elements: FaceElement[] = []) => ({ fill, pattern: "none" as const, elements });
/** The grey band along the top of a wall `w` wide and `h` tall. */
const band = (w: number, h: number) => sticker("panel", 0, -h / 2 + BAND / 2, w, BAND, 0, BAND_GREY);
/** A sample photo strip on the front: a white card, three green photos. */
const sample = (x: number, y: number, rotate: number) => [sticker("panel", x, y, 4.6, 14, rotate, PAPER), sticker("photo-squares", x, y, 3.6, 13, rotate, GREEN)];

export function photoBoothDesign(): Design {
  n = 0;
  return {
    front: page(BODY, [
      band(W, H),
      text("YOU LOOK SO CUTE", -8, -22.8, 1.7, { font: "round", bold: true }),
      // The instructions card.
      sticker("panel", -32, -14.5, 11, 15, -2, PAPER),
      text("INSTRUCTIONS", -32.2, -19.8, 1.25, { font: "round", bold: true, rotate: -2 }),
      sticker("steps", -32, -13.2, 8.5, 10, -2),
      ...sample(-21, -14.5, -14),
      ...sample(-15, -15.5, 0),
      ...sample(-9.5, -15, 5),
      // The mirror, striped with its shine.
      sticker("oval-fill", -2, -15.5, 8.5, 11, 0, PAPER),
      sticker("shine", -2, -15.5, 8.5, 11, 0, SHINE),
      text("PICK UP PHOTOS", SLOT.x, SLOT.y - 4, 2.7, { font: "round", bold: true }),
    ]),
    left: page(BODY, [band(D, H)]),
    right: page(BODY, [band(D, H), sticker("panel", -11, 12, 6, 16, 0, PAPER), sticker("handle", -11, 12, 6, 16, 0, "#6E6B67")]),
    back: page(BODY, [band(W, H)]),
    base: page(BODY),
    lid: page(ROOF),
    // Inside the cabin: pale walls, a darker ceiling, the grey seat.
    "cabin-back": page(CABIN_WALL),
    "cabin-left": page(CABIN_WALL),
    "cabin-right": page(CABIN_WALL),
    "cabin-top": page(BAND_GREY),
    "seat-top": page(LOWER_GREY),
    "seat-front": page(LOWER_GREY),
    "sign-front": page(INK, [sticker("panel", 0, 0.4, W - 6, SIGN.h - 5, 0, PAPER), text("PHOTO BOOTH", 0, 0.6, 7.4, { font: "round", bold: true })]),
    "sign-back": page(INK),
    "sign-top": page(INK),
    "sign-left": page(INK),
    "sign-right": page(INK),
    // Pleats down the curtain, from its rod to its hem.
    curtain: page(
      GREEN,
      [-12, -4, 4, 12].map((x) => sticker("drape", x, 0, 8, CURTAIN.bottom - CURTAIN.top, 0, DEEP_GREEN)),
    ),
    strip: page(PAPER),
    "strip-2": page(PAPER, [sticker("photo", 0, 0, 17, 16, 0, PHOTO_GREY), sticker("smile", 0, 0, 9, 9, 0, PAPER)]),
    "strip-3": page(PAPER, [sticker("photo", 0, -2.5, 17, 15, 0, PHOTO_GREY), sticker("heart", 0, -2.5, 8, 8, 0, PAPER), text("xoxo", 0, 8.2, 2.8, { font: "typewriter" })]),
  };
}
