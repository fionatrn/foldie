// The photo booth: a box with a slot for a photo strip, a curtain glued on its front and a sign standing on its roof.
// Four pieces, each cut out on its own (see pieces.ts), the smaller three glued onto the booth.

import type { Design, FaceElement, FontId, LabelElement, StickerElement, TextElement } from "./design";
import type { LabelId } from "./labels";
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
const SLOT = { x: -22, y: 19, w: 26 };
const CURTAIN = { x: 24, y: -5, w: 36, h: 50 };
const STRIP = { w: 20, h: 52 };
const SIGN = { w: 86, d: 10, h: 20 };

function photoBooth(): NetTemplate {
  const body = boxPiece("", "", 0, 0, W, D, H);
  // The pieces glued on, laid out beside the booth on the flat net (print lays them out afresh).
  const sign = boxPiece("sign-", "Sign", 200, 0, SIGN.w, SIGN.d, SIGN.h);
  const curtain: Face = { id: "curtain", name: "Curtain", points: rect(200, 80, CURTAIN.w, CURTAIN.h) };
  const strip: Face = { id: "strip", name: "Photo strip", points: rect(250, 80, STRIP.w, STRIP.h) };
  return {
    slug: "photo-booth",
    name: "Photo booth",
    blurb: "A little booth with a curtain, a sign on top and a photo strip.",
    root: "base",
    faces: [...body.faces, ...sign.faces, curtain, strip],
    tabs: [...body.tabs, ...sign.tabs],
    lines: [{ id: "slot", face: "front", kind: "slit", a: onFront(SLOT.x - SLOT.w / 2, SLOT.y), b: onFront(SLOT.x + SLOT.w / 2, SLOT.y) }],
    // The curtain's hem hangs in soft waves.
    profiles: [{ face: "curtain", edge: 2, profile: "wave" }],
    pieces: [
      { root: "base", name: "Booth" },
      // Standing on the roof, along its front edge.
      { root: "sign-base", name: "Sign", on: { face: "lid", at: [D + W / 2, D - SIGN.d / 2 - 2], stand: true } },
      { root: "curtain", name: "Curtain", on: { face: "front", at: onFront(CURTAIN.x, CURTAIN.y) } },
      // Its top edge in the slot, leaning out as it comes out.
      { root: "strip", name: "Photo strip", on: { face: "front", at: onFront(SLOT.x, SLOT.y), from: [250 + STRIP.w / 2, 80], tilt: 28 } },
    ],
  };
}

export const PHOTO_BOOTH = photoBooth();

// ---------------------------------------------------------------------------
// Its example design: a pale grey booth, a green curtain, a black and white sign.

const INK = "#3A3836";
const BODY = "#ECE8E2";
const STEEL = "#B9B4AC";
const GREEN = "#5E8B62";
const DEEP_GREEN = "#3E6645";
const PAPER = "#FFFFFF";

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
const label = (id: LabelId, words: string, x: number, y: number, w: number, h: number, rotate = 0): LabelElement => ({
  id: `booth-${n++}`,
  kind: "label",
  label: id,
  text: words,
  x,
  y,
  w,
  h,
  rotate,
  color: INK,
});
const page = (fill: string, elements: FaceElement[] = [], pattern: Design[string]["pattern"] = "none") => ({ fill, pattern, elements });

export function photoBoothDesign(): Design {
  n = 0;
  return {
    front: page(BODY, [
      text("you look so cute", -21, -33, 3, { font: "typewriter" }),
      sticker("sparkle", -40, -34, 5, 5, 0, GREEN),
      // The instructions, sample strips and the mirror, as on a real booth.
      sticker("notes", -37, -14, 13, 17, -3),
      sticker("photo-strip", -26, -13, 5.5, 16, -10, DEEP_GREEN),
      sticker("photo-strip", -19.5, -15, 5.5, 16, 0, DEEP_GREEN),
      sticker("photo-strip", -13, -13, 5.5, 16, 9, DEEP_GREEN),
      sticker("mirror", -1, -14, 9.5, 13, 0, INK),
      text("PICK UP PHOTOS", SLOT.x, SLOT.y - 5, 3.2, { font: "typewriter", bold: true }),
      text("say cheese!", CURTAIN.x, 32, 4.5, { font: "script", color: DEEP_GREEN }),
    ]),
    lid: page(STEEL),
    base: page(STEEL),
    back: page(BODY, [sticker("smile", 0, -8, 22, 22, 0, INK), text("strike a pose", 0, 16, 6, { font: "hand" })], "dots"),
    left: page(BODY, [sticker("camera", 0, -10, 24, 24), text("snap!", 0, 16, 7, { font: "hand", rotate: -6 })]),
    right: page(BODY, [label("ticket", "4 pics", 0, -22, 30, 15), sticker("coin-slot", 0, 10, 12, 22)]),
    "sign-front": page(PAPER, [
      text("PHOTO BOOTH", 0, 0, 8.5, { font: "round", bold: true }),
      sticker("sparkle", -38, -4, 5, 5, 0, GREEN),
      sticker("sparkle", 38, 4, 5, 5, 0, GREEN),
    ]),
    "sign-back": page(INK, [text("say cheese", 0, 0, 7, { font: "script", color: PAPER })]),
    "sign-lid": page(INK),
    "sign-base": page(INK),
    "sign-left": page(INK),
    "sign-right": page(INK),
    // Folds down the curtain, from its rod to its hem.
    curtain: page(
      GREEN,
      [-13.5, -4.5, 4.5, 13.5].map((x) => sticker("drape", x, 0, 9, CURTAIN.h, 0, DEEP_GREEN)),
    ),
    strip: page(PAPER, [sticker("photo-strip", 0, -3, 16, 42, 0, "#6E6B67"), text("xoxo", 0, 22, 3.2, { font: "typewriter" })]),
  };
}
