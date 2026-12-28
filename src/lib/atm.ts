// The ATM: the ticket dispenser's bigger brother, its front bending once more over the panel into an upright sign. Its screen,
// buttons, card slot and keypad are printed on the panel, and it pays out a strip of its own play money.

import type { Design, FaceElement } from "./design";
import { drawing, machine, page, panelLength } from "./machine";

// 6.6 cm wide, 4.6 deep, 10 tall: the front goes straight up 3.4 cm, the panel leans back, the sign stands up again on it.
const SIZE = { w: 66, d: 46, low: 34, run: 20, rise: 47, sign: 19 };
const SLOT = { y: -10, w: 38 };
const NOTES = { id: "notes", name: "Notes", w: 24, h: 44, perStrip: 4, strips: 1, out: 2, tilt: 80 };

export const ATM = machine({
  slug: "atm",
  name: "ATM",
  blurb: "A little cash machine, with a strip of tear-off play money.",
  body: "ATM",
  size: SIZE,
  slot: SLOT,
  slips: NOTES,
});

// ---------------------------------------------------------------------------
// Its example design: the tea box's sage and deep green, the ticket dispenser's red and slate, green notes, golden coins.

const SAGE = "#BFD1B5";
const SHADE = "#A3BA98";
const MOSS = "#55704C";
const WHITE = "#FFFFFF";
const RED = "#D9455F";
const BUTTER = "#EFD58A";
const SLATE = "#41505E";
const KEYS = "#B9C4D0";
const GOLD = "#D9A93B";
/** A note's paper, and the lighter field on it. */
const NOTE = { fill: "#DCE7D5", field: "#F1F6EE" };

/** The strip of notes: across it, each with its worth at both ends and a coin between them. */
function strip({ sticker, text, shape }: ReturnType<typeof drawing>): FaceElement[] {
  return Array.from({ length: NOTES.perStrip }, (_, i) => {
    const cx = (i + 0.5 - NOTES.perStrip / 2) * NOTES.h;
    return [
      shape("square", cx, 0, NOTES.h - 6, NOTES.w - 6, NOTE.field, { radius: 1.5, outline: MOSS, line: 0.5 }),
      sticker("coin", cx, 0, 12, 12, MOSS),
      text("5", cx - 12.5, 0.2, 6, MOSS, "round", true),
      text("5", cx + 12.5, 0.2, 6, MOSS, "round", true),
    ];
  }).flat();
}

export function atmDesign(): Design {
  const draw = drawing("atm");
  const { sticker, text, shape } = draw;
  const foot = panelLength(SIZE) / 2;
  /** Along the middle of the band under the screen. */
  const row = foot - 10;
  return {
    sign: page(MOSS, [text("ATM", 0, 0.6, 11, WHITE, "round", true), sticker("coin", -24, 0, 8, 8, GOLD), sticker("coin", 24, 0, 8, 8, GOLD)]),
    // The leaning panel: the screen between two rows of buttons; below, on a deeper band, a card slot, the keypad and its three
    // coloured keys, and where the receipt comes out.
    panel: page(SAGE, [
      shape("square", 0, -9.5, 37, 24.5, WHITE, { radius: 2, outline: MOSS, line: 2.4 }),
      text("● ● ●", -12.5, -18, 1.5, MOSS, "round"),
      text("TAKE YOUR\nCASH", 0, -8.6, 4, SLATE, "round", true),
      sticker("buttons", -26, -9.5, 5, 21, WHITE),
      sticker("buttons", 26, -9.5, 5, 21, WHITE),
      shape("square", 0, row, SIZE.w, 17, SHADE),
      sticker("card-slot", -22, row, 12, 8, SLATE),
      sticker("keypad", -1.5, row, 13, 13, KEYS),
      ...[RED, BUTTER, MOSS].map((fill, i) => shape("square", 8, row + (i - 1) * 4.5, 3.4, 3.4, fill, { radius: 0.8 })),
      text("RECEIPT", 22, row - 3, 2.1, WHITE, "round", true),
      shape("square", 22, row + 1, 13, 2, SLATE, { radius: 1 }),
    ]),
    // The front: the slot in a dark bar, over the safe's door and a vent.
    front: page(SAGE, [
      shape("square", 0, SLOT.y, SLOT.w + 6, 4, SLATE, { radius: 2 }),
      shape("square", 0, 1, 44, 12, SHADE),
      shape("circle", -17, 1, 3, 3, MOSS),
      ...[10, 12, 14].map((y) => shape("square", 0, y, 44, 0.7, MOSS)),
    ]),
    top: page(SAGE),
    back: page(SAGE),
    left: page(SAGE, [sticker("coin", 1, 13, 11, 11, GOLD), sticker("coin", -8, 2, 7, 7, MOSS), sticker("coin", 8, 0, 8, 8, GOLD)]),
    right: page(SAGE, [text("cash\n& love", 0, 8, 6, MOSS, "script")]),
    notes: page(NOTE.fill, strip(draw)),
  };
}
