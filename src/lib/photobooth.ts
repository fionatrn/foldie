// The photo booth: a box with a slot for a photo strip and a sign on its roof, its front wall carried on up into the sign's
// front, so the sign is part of the booth and has no bottom. The booth closes below with a snap-lock. The curtain and the
// photo strip are cut out on their own and glued on (see pieces.ts); everything else (the grey band, the sign's panel, the
// instructions, sample strips, the mirror) is printed on.

import type { Design, FaceElement, FontId, ShapeElement, StickerElement, TextElement } from "./design";
import type { Face, NetTemplate, Vec2 } from "./net";
import type { StickerId } from "./stickers";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
// rect edges: 0 top, 1 right, 2 bottom, 3 left

// The booth: 7 cm wide, 3.8 deep, 6.4 tall, the sign 1.8 cm over the roof and 1 cm deep.
const W = 70;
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
const SLOT = { x: -13, y: 8, w: 26 };
/** The grey band round the top. */
const BAND = 7;
/** The curtain over the right of the front, down to the darker panel under it. */
const CURTAIN = { x: 21, top: -H / 2 + BAND + 1, bottom: 14, w: 24 };
/** The photo strip: three frames of one size, a photo in each. */
const STRIP = { w: 22, segments: [21, 21, 21] };
/** Where it lies on the flat net, the curtain beside it: clear of the booth, level with its walls. */
const STRIP_AT: Vec2 = [2 * (W + D) + 20, Y];

function photoBooth(): NetTemplate {
  const curtainH = CURTAIN.bottom - CURTAIN.top;
  /** Where the back starts, along the flat net. */
  const back = 2 * D + W;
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
    root: "front",
    faces: [
      // The sign: its back, top and front in a column over the booth's front, its ends either side of its front.
      { id: "sign-back", name: "Sign back", points: rect(D, 0, W, SIGN.h), upright: 180 },
      { id: "sign-top", name: "Sign top", points: rect(D, SIGN.h, W, SIGN.d) },
      // The front wall carried on up: no fold between them.
      { id: "sign-front", name: "Sign", points: rect(D, SIGN.h + SIGN.d, W, SIGN.h), fold: 0 },
      { id: "sign-left", name: "Sign left", points: rect(D - SIGN.d, SIGN.h + SIGN.d, SIGN.d, SIGN.h) },
      { id: "sign-right", name: "Sign right", points: rect(D + W, SIGN.h + SIGN.d, SIGN.d, SIGN.h) },
      // The walls in a row, round to the back.
      { id: "front", name: "Front", points: rect(D, Y, W, H) },
      { id: "left", name: "Left", points: rect(0, Y, D, H) },
      { id: "right", name: "Right", points: rect(D + W, Y, D, H) },
      { id: "back", name: "Back", points: rect(back, Y, W, H) },
      // The roof, off the back's top: the sign stands on it.
      { id: "lid", name: "Roof", points: rect(back, Y - D, W, D) },
      { id: "curtain", name: "Curtain", points: rect(STRIP_AT[0] + 30, STRIP_AT[1], CURTAIN.w, curtainH) },
      ...strip,
    ],
    tabs: [
      // The row closed round, glued to the left side.
      { face: "back", edge: 1 },
      // A snap-lock below: the recess on the back, the tongue on the front, a hook on either side.
      { face: "back", edge: 2, kind: "snap", part: "notch", across: D },
      { face: "right", edge: 2, kind: "snap", part: "side", across: W, mirror: true },
      { face: "left", edge: 2, kind: "snap", part: "side", across: W },
      { face: "front", edge: 2, kind: "snap", part: "tongue", across: D },
      { face: "lid", edge: 0, depth: 6 },
      { face: "lid", edge: 1 },
      { face: "lid", edge: 3 },
      // The sign's back glued down onto the roof, its ends onto its back, its top onto its ends.
      { face: "sign-back", edge: 0, depth: 6 },
      { face: "sign-back", edge: 1 },
      { face: "sign-back", edge: 3 },
      { face: "sign-top", edge: 1 },
      { face: "sign-top", edge: 3 },
    ],
    lines: [{ id: "slot", face: "front", kind: "slit", a: onFront(SLOT.x - SLOT.w / 2, SLOT.y), b: onFront(SLOT.x + SLOT.w / 2, SLOT.y) }],
    pieces: [
      // It has no page to stand on: its front stands up from its foot.
      { root: "front", name: "Booth", stands: [[D, Y + H], [D + W, Y + H]] },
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
const GREEN = "#5E8B62";
const DEEP_GREEN = "#46704B";
const PAPER = "#FFFFFF";
const MIRROR = "#C9C8C4";

/**
 * A grey stand-in photo, a sun over two hills, for the strip's frames: a real picture on the page, so it swaps for a
 * photo of your own like any other.
 */
const PLACEHOLDER =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#9A9995"/>' +
      '<circle cx="68" cy="32" r="10" fill="#C4C3BF"/><path d="M0 78L30 46L52 68L66 56L100 84L100 100L0 100Z" fill="#B3B2AE"/></svg>',
  );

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
/** A plain area of colour: a filled square, no outline. */
const area = (x: number, y: number, w: number, h: number, fill: string, radius?: number): ShapeElement => ({
  id: `booth-${n++}`,
  kind: "shape",
  shape: "square",
  x,
  y,
  w,
  h,
  rotate: 0,
  filled: true,
  fill,
  outline: false,
  ...(radius && { radius }),
});
/** The grey band along the top of a wall `w` wide and `h` tall. */
const band = (w: number, h: number) => area(0, -h / 2 + BAND / 2, w, BAND, BAND_GREY);
/** A sample photo strip on the front: a white card, three green photos, as one sticker. */
const sample = (x: number, y: number, rotate: number) => sticker("sample-strip", x, y, 4.6, 14, rotate, GREEN);
/** A frame of the strip, holding the grey stand-in photo in its middle, the same size in every frame. */
const frame = () => ({ ...page(PAPER), image: PLACEHOLDER, photo: { x: 0, y: 0, scale: 0.8, rotate: 0 } });

export function photoBoothDesign(): Design {
  n = 0;
  return {
    front: page(BODY, [
      band(W, H),
      area(CURTAIN.x, (CURTAIN.bottom + H / 2) / 2, CURTAIN.w, H / 2 - CURTAIN.bottom, LOWER_GREY),
      text("YOU LOOK SO CUTE", -3, -22.8, 1.7, { font: "round", bold: true }),
      sticker("instructions", -27, -13.5, 11, 15, -2),
      sample(-16, -13, -14),
      sample(-10, -13.5, 0),
      sample(-4.5, -13.2, 5),
      sticker("mirror-shine", 3, -14, 8.5, 11, 0, MIRROR),
      text("PICK UP PHOTOS", SLOT.x, SLOT.y - 4, 2.7, { font: "round", bold: true }),
    ]),
    left: page(BODY, [band(D, H)]),
    right: page(BODY, [band(D, H), sticker("latch", -11, 12, 6, 16, 0, "#6E6B67")]),
    back: page(BODY, [band(W, H)]),
    lid: page(ROOF),
    "sign-front": page(INK, [area(0, 0.4, W - 6, SIGN.h - 5, PAPER, 0.8), text("PHOTO BOOTH", 0, 0.6, 7.4, { font: "round", bold: true })]),
    "sign-back": page(INK),
    "sign-top": page(INK),
    "sign-left": page(INK),
    "sign-right": page(INK),
    // Pleats down the curtain, from its rod to its hem.
    curtain: page(
      GREEN,
      [-8, 0, 8].map((x) => sticker("drape", x, 0, 8, CURTAIN.bottom - CURTAIN.top, 0, DEEP_GREEN)),
    ),
    strip: frame(),
    "strip-2": frame(),
    "strip-3": frame(),
  };
}
