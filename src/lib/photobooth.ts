// The photo booth: a box with a slot for a photo strip, a sign standing on its roof, and the parts glued onto it as on a
// paper booth: the grey band, the curtain and the panel under it, the instructions, sample strips, the mirror and a latch.
// Each piece is cut out on its own (see pieces.ts).

import type { Design, FaceElement, FontId, StickerElement, TextElement } from "./design";
import type { Face, NetTemplate, Tab, Vec2 } from "./net";
import type { StickerId } from "./stickers";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
// rect edges: 0 top, 1 right, 2 bottom, 3 left

/** A closed box w × d × h with its base as root, its pages named with `prefix`, laid out from (x, y) as the cube is. */
function boxPiece(prefix: string, label: string, x: number, y: number, w: number, d: number, h: number): { faces: Face[]; tabs: Tab[] } {
  const id = (s: string) => `${prefix}${s}`;
  const name = (s: string) => (label ? `${label} ${s.toLowerCase()}` : s);
  return {
    faces: [
      { id: id("lid"), name: name(prefix ? "Top" : "Roof"), points: rect(x + d, y, w, d) },
      { id: id("front"), name: name("Front"), points: rect(x + d, y + d, w, h) },
      { id: id("base"), name: name("Base"), points: rect(x + d, y + d + h, w, d) },
      { id: id("back"), name: name("Back"), points: rect(x + d, y + 2 * d + h, w, h), upright: 180 },
      { id: id("left"), name: name("Left"), points: rect(x, y + d, d, h) },
      { id: id("right"), name: name("Right"), points: rect(x + d + w, y + d, d, h) },
    ],
    tabs: [
      { face: id("lid"), edge: 1 },
      { face: id("lid"), edge: 3 },
      { face: id("base"), edge: 1 },
      { face: id("base"), edge: 3 },
      { face: id("back"), edge: 1 },
      { face: id("back"), edge: 2 },
      { face: id("back"), edge: 3 },
    ],
  };
}

// The booth: 9 cm wide, 4.5 deep, 8 tall. Its front is the page on the base's far side, as the 3D view faces it.
const W = 90;
const D = 45;
const H = 80;
/** The middle of the front on the flat net: the front's art is laid out from here. */
const FRONT: Vec2 = [D + W / 2, D + H / 2];
/** A point on the front, in its art frame (mm from its middle, x right, y down), on the flat net. */
const onFront = (x: number, y: number): Vec2 => [FRONT[0] + x, FRONT[1] + y];

/** Where the photo strip comes out: a slit on the front, its middle and width. */
const SLOT = { x: -21, y: 9, w: 28 };
/** The grey band round the top. */
const BAND = 8;
/** The curtain over the right of the front, and the darker panel under it, down to the floor. */
const CURTAIN = { x: 24, top: -40 + BAND + 1, bottom: 18, w: 36 };
const SIGN = { w: 88, d: 12, h: 20 };
const STRIP = { w: 22, segments: [16, 20, 22] };

/** A card w × h with its top left corner at (x, y): a piece of one page. */
const card = (id: string, name: string, x: number, y: number, w: number, h: number): Face => ({ id, name, points: rect(x, y, w, h) });

/** An oval w × h about (cx, cy), as a ring of corners. */
const oval = (cx: number, cy: number, w: number, h: number, n = 28): Vec2[] =>
  Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    return [Math.round((cx + (Math.sin(a) * w) / 2) * 100) / 100, Math.round((cy - (Math.cos(a) * h) / 2) * 100) / 100] as Vec2;
  });

function photoBooth(): NetTemplate {
  const body = boxPiece("", "", 0, 0, W, D, H);
  // The pieces glued on, laid out beside the booth on the flat net (print lays them out afresh).
  const sign = boxPiece("sign-", "Sign", 200, 0, SIGN.w, SIGN.d, SIGN.h);
  const signFront: Vec2 = [200 + SIGN.d + SIGN.w / 2, SIGN.d + SIGN.h / 2];
  const curtainH = CURTAIN.bottom - CURTAIN.top;
  const lowerH = 40 - CURTAIN.bottom;
  // The photo strip in segments, one above the next, each folding down a little more as it comes out.
  let y = 200;
  const strip: Face[] = STRIP.segments.map((h, i) => {
    const f: Face = { ...card(i ? `strip-${i + 1}` : "strip", i ? `Photo strip ${i + 1}` : "Photo strip", 200, y, STRIP.w, h), ...(i && { fold: 30 }) };
    y += h;
    return f;
  });
  return {
    slug: "photo-booth",
    name: "Photo booth",
    blurb: "A little booth with a curtain, a sign on top and a photo strip.",
    root: "base",
    faces: [
      ...body.faces,
      ...sign.faces,
      card("sign-panel", "Sign panel", 200, 80, SIGN.w - 8, SIGN.h - 6),
      // The band: along the front, folded round onto both sides.
      card("band-left", "Band left", 200, 100, D, BAND),
      card("band", "Band", 200 + D, 100, W, BAND),
      card("band-right", "Band right", 200 + D + W, 100, D, BAND),
      card("curtain", "Curtain", 200, 120, CURTAIN.w, curtainH),
      card("lower", "Lower panel", 240, 120, CURTAIN.w, lowerH),
      card("instructions", "Instructions", 280, 120, 13, 17),
      ...[0, 1, 2].map((i) => card(`sample-${i + 1}`, `Sample strip ${i + 1}`, 300 + i * 8, 120, 5, 16)),
      { id: "mirror", name: "Mirror", points: oval(335, 128, 10, 13) },
      ...strip,
      card("latch", "Latch", 240, 200, 7, 18),
    ],
    tabs: [...body.tabs, ...sign.tabs],
    lines: [{ id: "slot", face: "front", kind: "slit", a: onFront(SLOT.x - SLOT.w / 2, SLOT.y), b: onFront(SLOT.x + SLOT.w / 2, SLOT.y) }],
    pieces: [
      { root: "base", name: "Booth" },
      // Standing on the roof, along its front edge.
      { root: "sign-base", name: "Sign", on: { face: "lid", at: [D + W / 2, D - SIGN.d / 2 - 1.5], stand: true } },
      { root: "sign-panel", name: "Sign panel", on: { face: "sign-front", at: signFront } },
      { root: "band", name: "Band", on: { face: "front", at: onFront(0, -40 + BAND / 2) } },
      { root: "curtain", name: "Curtain", on: { face: "front", at: onFront(CURTAIN.x, CURTAIN.top + curtainH / 2) } },
      { root: "lower", name: "Lower panel", on: { face: "front", at: onFront(CURTAIN.x, CURTAIN.bottom + lowerH / 2) } },
      { root: "instructions", name: "Instructions", on: { face: "front", at: onFront(-35.5, -18), turn: -2 } },
      { root: "sample-1", name: "Sample strip 1", on: { face: "front", at: onFront(-24, -18), turn: -14 } },
      { root: "sample-2", name: "Sample strip 2", on: { face: "front", at: onFront(-17, -19) } },
      { root: "sample-3", name: "Sample strip 3", on: { face: "front", at: onFront(-10.5, -18.5), turn: 5 } },
      { root: "mirror", name: "Mirror", on: { face: "front", at: onFront(-1.5, -18.5) } },
      // Its top in the slot, coming out nearly level, then curling down.
      { root: "strip", name: "Photo strip", on: { face: "front", at: onFront(SLOT.x, SLOT.y), from: [200 + STRIP.w / 2, 200], tilt: 72 } },
      // On the right side, by its front edge.
      { root: "latch", name: "Latch", on: { face: "right", at: [D + W + 9, D + H / 2 + 14] } },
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
const PHOTO_GREY = "#8E8D89";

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
const page = (fill: string, elements: FaceElement[] = [], pattern: Design[string]["pattern"] = "none") => ({ fill, pattern, elements });

export function photoBoothDesign(): Design {
  n = 0;
  const sample = () => page(PAPER, [sticker("photo-squares", 0, 0, 4, 15, 0, GREEN)]);
  return {
    front: page(BODY, [
      text("YOU LOOK SO CUTE", -10, -29.5, 1.9, { font: "round", bold: true }),
      text("PICK UP PHOTOS", SLOT.x, SLOT.y - 4.5, 3, { font: "round", bold: true }),
    ]),
    lid: page(ROOF),
    base: page(BODY),
    back: page(BODY),
    left: page(BODY),
    right: page(BODY),
    "sign-front": page(INK),
    "sign-back": page(INK),
    "sign-lid": page(INK),
    "sign-base": page(INK),
    "sign-left": page(INK),
    "sign-right": page(INK),
    "sign-panel": page(PAPER, [text("PHOTO BOOTH", 0, 0.3, 8.6, { font: "round", bold: true })]),
    band: page(BAND_GREY),
    "band-left": page(BAND_GREY),
    "band-right": page(BAND_GREY),
    // Pleats down the curtain, from its rod to its hem.
    curtain: page(
      GREEN,
      [-13.5, -4.5, 4.5, 13.5].map((x) => sticker("drape", x, 0, 9, CURTAIN.bottom - CURTAIN.top, 0, DEEP_GREEN)),
    ),
    lower: page(LOWER_GREY),
    instructions: page(PAPER, [text("INSTRUCTIONS", 0, -6.2, 1.5, { font: "round", bold: true }), sticker("steps", 0, 1.4, 10, 12)]),
    "sample-1": sample(),
    "sample-2": sample(),
    "sample-3": sample(),
    mirror: page(PAPER, [sticker("shine", 0, 0, 10, 13, 0, "#D5D4D0")]),
    strip: page(PAPER),
    "strip-2": page(PAPER, [sticker("photo", 0, 0, 17, 16, 0, PHOTO_GREY), sticker("smile", 0, 0, 9, 9, 0, PAPER)]),
    "strip-3": page(PAPER, [sticker("photo", 0, -2.5, 17, 15, 0, PHOTO_GREY), sticker("heart", 0, -2.5, 8, 8, 0, PAPER), text("xoxo", 0, 8.2, 2.8, { font: "typewriter" })]),
    latch: page(PAPER, [sticker("handle", 0, 0, 7, 18, 0, "#6E6B67")]),
  };
}
