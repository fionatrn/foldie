// The milk carton: four walls round a square foot, two roofs leaning in to a ridge with a fin standing on each, the sides
// tucked in between them, and a snap-lock below, so it is filled from there once its top is glued.

import type { Design } from "./design";
import { drawing, page } from "./machine";
import type { Face, NetTemplate, Tab, Vec2 } from "./net";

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
// Its example design: a pale blue sky over a wave of milk that runs round all four walls, a cow standing in it, under a blush roof.

const MIST = "#CFD9E4";
const DUSK = "#6A83A3";
const BLUSH = "#F4B6C4";
const WHITE = "#FFFFFF";
const INK = "#3A3836";

/** How much of each wall, from its foot up, the milk's wave takes, crests and all. */
const MILK = 50;

export function milkCartonDesign(): Design {
  const { sticker, text, shape } = drawing("milk");
  const { w, h, fin } = SIZE;
  const foot = h / 2;
  const milk = () => sticker("milk-wave", 0, foot - MILK / 2, w, MILK, WHITE);
  // Light, so the folds slanting across the gables show on the net.
  const corner = page(BLUSH);
  const roof = (words: string) => page(BLUSH, [sticker("splash", 0, 7.5, 13, 13, WHITE), text(words, 0, -6, 5.8, INK, "sunny")]);
  const finned = (words: string) => page(DUSK, [text(words, 0, fin * 0.04, 4.2, WHITE, "sunny")]);
  const gable = () => page(BLUSH, [shape("heart", 0, 1, 7, 6.4, WHITE)]);
  return {
    front: page(MIST, [
      milk(),
      text("milk", 0, -26, 23, DUSK, "sunny"),
      sticker("cow", 0, 7, 36, 36, INK),
      text("fresh this morning", 0, 36, 5, DUSK, "sunny"),
    ]),
    back: page(MIST, [
      milk(),
      text("shake it,\npour it,\nshare it", 0, -25, 8.4, DUSK, "sunny"),
      sticker("milk-bottle", 0, 16, 34, 34, DUSK),
    ]),
    left: page(MIST, [
      milk(),
      sticker("splash", 0, -24, 26, 26, WHITE),
      sticker("blossom", -11, 28, 15, 15, DUSK, -12),
      sticker("blossom", 9, 20, 20, 20, DUSK, 14),
    ]),
    right: page(MIST, [milk(), text("moo", 0, -26, 17, DUSK, "sunny"), sticker("splash", 0, 18, 26, 26, MIST)]),
    "roof-front": roof("one pint of cosy"),
    "roof-back": roof("keep me cool"),
    "fin-front": finned("best before breakfast"),
    "fin-back": finned("best before bedtime"),
    "gable-left": gable(),
    "gable-right": gable(),
    "gable-left-front": corner,
    "gable-left-back": corner,
    "gable-right-front": corner,
    "gable-right-back": corner,
  };
}
