// The milk carton: four walls round a square foot, two roofs leaning in to a ridge with a fin standing on each, the sides
// tucked in between them, and a snap-lock below, so it is filled from there once its top is glued.

import type { Design, FaceElement, TextElement } from "./design";
import { textBox } from "./elements";
import { drawing, page } from "./machine";
import type { Face, NetTemplate, Tab, Vec2 } from "./net";
import type { StickerId } from "./stickers";

/** Its foot is `w` mm square, its walls `h` tall, its roofs `roof` long up to the ridge, the fins on them `fin` high. */
const SIZE = { w: 50, h: 92, roof: 32, fin: 12 };

const degrees = (rad: number) => (rad * 180) / Math.PI;

/** The walls in a row on the flat net, from the left. */
const WALLS = [
  { id: "left", name: "Left" },
  { id: "front", name: "Front" },
  { id: "right", name: "Right" },
  { id: "back", name: "Back" },
];

function carton({ w, h, roof, fin }: typeof SIZE): NetTemplate {
  /** Down the flat net: the fins, the ridge, the walls' tops, their feet. */
  const y = { ridge: fin, top: fin + roof, foot: fin + roof + h };
  const rect = (x: number, y0: number, y1: number): Vec2[] => [[x, y0], [x + w, y0], [x + w, y1], [x, y1]];
  /** How far a roof, or a side between them, leans in from upright: its ridge lies over the middle of the foot. */
  const lean = degrees(Math.asin(w / 2 / roof));
  /** How far a side's corner folds back from its triangle to lie flat under the roof beside it. */
  const back = degrees(Math.acos(-((w / 2 / roof) ** 2)));

  const faces = WALLS.flatMap(({ id, name }, i): Face[] => {
    const x = i * w;
    const wall: Face = { id, name, points: rect(x, y.top, y.foot) };
    if (id === "front" || id === "back")
      return [
        wall,
        { id: `roof-${id}`, name: `${name} roof`, points: rect(x, y.ridge, y.top), fold: lean },
        // Upright again; the two fins lie on each other.
        { id: `fin-${id}`, name: `${name} fin`, points: rect(x, 0, y.ridge), fold: -lean, layer: 1 },
      ];
    // Which roof each corner lies under: the one of the wall beside it on that side.
    const [before, after] = id === "left" ? ["back", "front"] : ["front", "back"];
    const tip: Vec2 = [x + w / 2, y.ridge];
    /** Hung on the front's roof it folds right back; on the triangle, only as far as brings it under the back's. */
    const corner = (roofOf: string, points: Vec2[]): Face => ({ id: `gable-${id}-${roofOf}`, name: `${name} gable corner`, points, fold: roofOf === "front" ? 180 : -back, layer: 1 });
    return [
      wall,
      { id: `gable-${id}`, name: `${name} gable`, points: [tip, [x + w, y.top], [x, y.top]], fold: lean },
      corner(before, [[x, y.ridge], tip, [x, y.top]]),
      corner(after, [tip, [x + w, y.ridge], [x + w, y.top]]),
    ];
  });
  const tabs: Tab[] = [
    // The row closed round: the left wall and the corner over it glued to the back.
    { face: "left", edge: 3 },
    { face: "gable-left-back", edge: 2 },
    { face: "back", edge: 2, kind: "snap", part: "notch", across: w },
    { face: "right", edge: 2, kind: "snap", part: "side", across: w, mirror: true },
    { face: "left", edge: 2, kind: "snap", part: "side", across: w },
    { face: "front", edge: 2, kind: "snap", part: "tongue", across: w },
  ];
  return {
    slug: "milk-carton",
    name: "Milk carton",
    blurb: "A little milk carton with a gabled top.",
    root: "front",
    faces,
    tabs,
    // It has no page to stand on: its front stands up from its foot.
    pieces: [{ root: "front", stands: [[w, y.foot], [2 * w, y.foot]] }],
  };
}

export const MILK_CARTON = carton(SIZE);

// ---------------------------------------------------------------------------
// Its example design: chocolate milk, set as a printed carton is. Cocoa and oat on cream; the oat runs down from the gable in
// one wave round all four walls, the name large in front, what is in it, how to have it and small print on the others.

const COCOA = "#4E3B34";
const OAT = "#DCC7A8";
const CARAMEL = "#B08E68";
const CREAM = "#FBF7EF";

/** How far down each wall the oat comes, troughs and all. */
const OAT_DEEP = 23.5;
/** How far in from a wall's folds its print keeps. */
const SIDE = 5;

/** What a glass holds, as on any carton's side; the finer rows are part of the one before. */
const CONTENTS: [what: string, much: string, fine?: true][] = [
  ["Energy", "154 kcal"],
  ["Fat", "4.8 g"],
  ["of which saturates", "3.1 g", true],
  ["Carbohydrate", "21 g"],
  ["of which sugars", "20 g", true],
  ["Protein", "6.8 g"],
  ["Calcium", "240 mg"],
];

export function milkCartonDesign(): Design {
  const { sticker, text, shape } = drawing("milk");
  const { w, h } = SIZE;
  const head = -h / 2;
  const print = w / 2 - SIDE;
  const round = (words: string, x: number, y: number, size: number, color = COCOA, bold = true) => text(words, x, y, size, color, "round", bold);
  /** Set from the left edge of the print, or up to its right one: a text's place is its middle, so it goes by its width. */
  const flush = (words: string, side: -1 | 1, y: number, size: number, color = COCOA, bold = true, inset = 0): TextElement => {
    const el: TextElement = { ...round(words, 0, y, size, color, bold), align: side < 0 ? "left" : "right" };
    return { ...el, x: side * (print - textBox(el).w / 2) - side * inset };
  };
  const rule = (y: number, line = 0.2) => shape("square", 0, y, 2 * print, line, COCOA);
  const wave = () => ({ ...sticker("milk-wave", 0, head + OAT_DEEP / 2, w, OAT_DEEP, OAT), flipY: true as const });
  const wall = (elements: FaceElement[]) => page(CREAM, [wave(), ...elements]);
  /** The name in its two lines, set close, its middle at (x, y). */
  const name = (x: number, y: number, size: number, color = COCOA) => [round("choco", x, y - size * 0.39, size, color), round("milk", x, y + size * 0.39, size, color)];
  /** A sign on a round cocoa ground, its word under it. */
  const sign = (id: StickerId, words: string, x: number, y: number) => [
    shape("circle", x, y, 9.6, 9.6, COCOA),
    sticker(id, x, y, 6, 6, CREAM),
    round(words, x, y + 6.5, 2.1),
  ];
  /** A drop of oat with `words` on its round end. */
  const drop = (x: number, y: number, size: number, words?: string, letters = 0) => [
    sticker("milk-drop", x, y, size, size, OAT),
    ...(words ? [round(words, x + size * 0.01, y - size * 0.04, letters)] : []),
  ];
  /** A small sign drawn in a ring. */
  const ring = (id: StickerId, x: number, y: number) => [
    shape("circle", x, y, 6.6, 6.6, CREAM, { outline: COCOA, line: 0.3 }),
    sticker(id, x, y, 4.4, 4.4, COCOA),
  ];
  const fin = (words: string) =>
    page(COCOA, [
      ...name(-14, 0, 4.4, CREAM),
      shape("square", 11.5, 0, 19, 7.4, OAT, { radius: 3.7 }),
      round(`best before\n${words}`, 11.5, 0, 2.3),
    ]);
  const oat = () => page(OAT);

  let row = -19.4;
  return {
    front: wall([
      sticker("splash", -14, head + 8, 12.5, 12.5, COCOA),
      flush("made with", 1, head + 6, 3, COCOA, false),
      flush("real cocoa", 1, head + 9.8, 4.2),
      ...name(0, -9.4, 15.5),
      round("the everyday original", 0, 5.4, 3),
      sticker("cocoa-bean", -15.4, 23.4, 10.5, 12.5, CARAMEL, -28),
      sticker("cocoa-bean", 15.6, 17.4, 9.5, 11.5, CARAMEL, 32),
      sticker("chocolate", 0, 20.4, 28, 28, COCOA),
      ...(["cow", "clover", "leaf", "heart", "snowflake"] as const).flatMap((id, i) => ring(id, (i - 2) * 8.3, 38.4)),
    ]),
    left: wall([
      flush("What's inside", -1, head + 6.4, 4.4),
      flush("one glass, 200 ml", -1, head + 11, 2.5, COCOA, false),
      rule(-22, 0.6),
      ...CONTENTS.flatMap(([what, much, fine]) => {
        const y = row;
        row += 4.4;
        return [flush(what, -1, y, 2.4, COCOA, !fine, fine ? 2 : 0), flush(much, 1, y, 2.4, COCOA, !fine), rule(y + 2.2)];
      }),
      sticker("cow", -11, 22.5, 15, 15, COCOA),
      round("whole milk,\ncocoa, a little\nsugar. that's it.", 8.4, 22.5, 2.9),
      sticker("barcode", 9.5, 37.6, 20, 8.6, COCOA),
      round("200 ml", -12, 37.6, 4.4),
    ]),
    right: wall([
      ...sign("snowflake", "keep cool", -14.6, head + 6.6),
      ...sign("mini-carton", "shake well", 0, head + 6.6),
      ...sign("heart", "enjoy", 14.6, head + 6.6),
      // Drops leaning one way out of the bottle, what is in it written on the three big ones.
      ...drop(-19.8, -3.4, 8),
      ...drop(-10.8, -9, 17, "cocoa\n2%", 2.3),
      ...drop(2.4, -11, 23, "milk\n94%", 3),
      ...drop(14.6, -4.6, 17, "sugar\n4%", 2.3),
      ...drop(19.8, 5.4, 8),
      sticker("milk-bottle", 0, 24, 37, 39, COCOA),
      ...name(0, 33, 5.2),
    ]),
    back: wall([
      round("SHAKE", 0, -18.6, 10.4),
      round("IT UP", 0, -11.8, 3.6),
      round("POUR", 0, -4.6, 10.4),
      round("IT COLD", 0, 2.2, 3.6),
      round("SHARE", 0, 9.4, 10.4),
      round("IT ROUND", 0, 16.2, 3.6),
      rule(21, 0.4),
      round("Good for slow mornings, long\nafternoons and the last ten\nminutes before bed.", 0, 27.4, 2.5, COCOA, false),
      ...name(0, 39, 5.4),
    ]),
    "roof-front": oat(),
    "roof-back": oat(),
    "fin-front": fin("breakfast"),
    "fin-back": fin("bedtime"),
    "gable-left": oat(),
    "gable-right": oat(),
    "gable-left-front": oat(),
    "gable-left-back": oat(),
    "gable-right-front": oat(),
    "gable-right-back": oat(),
  };
}
