// The little house's example design: a gingerbread house. Ginger walls, white icing along the roof and the eaves, a lattice
// of icing on the roof, blush sweets, dusk blue windows and door.

import type { Design, FaceElement, StickerElement, TextElement } from "./design";
import { ROOF_ICING } from "./gingerbreadStickers";
import type { StickerId } from "./stickers";

const GINGER = "#B07A4C";
/** The gingerbread man, baked a little darker, and the shade under the icing. */
const BAKED = "#86552F";
const ICING = "#FFFFFF";
const BLUSH = "#F4B6C4";
const DUSK = "#6A83A3";

/** The candy stripe along the foot of the walls, in mm. */
const FOOT = 5;

/** The design for a house `w` wide and `d` deep, its walls `h` tall, its gables `g` over them. */
export function gingerbreadDesign(w: number, d: number, h: number, g: number): Design {
  let n = 0;
  const sticker = (sticker: StickerId, x: number, y: number, sw: number, sh: number, color: string, rotate = 0): StickerElement => ({ id: `ginger-${n++}`, kind: "sticker", sticker, x, y, w: sw, h: sh, rotate, color });
  const text = (words: string, y: number, size: number): TextElement => ({ id: `ginger-${n++}`, kind: "text", text: words, x: 0, y, size, rotate: 0, color: ICING, font: "sunny" });
  const page = (elements: FaceElement[] = [], pattern: "none" | "lattice" = "none") => ({ fill: GINGER, pattern, elements });

  // A gable's middle lies halfway up the whole of it: from there, its foot and its eaves.
  const foot = (h + g) / 2;
  const eaves = foot - h;
  const stripe = (across: number, y: number, tall = FOOT) => sticker("candy-stripe", 0, y, across, tall, BLUSH);
  const gable = (middle: FaceElement[]) => {
    const tall = (ROOF_ICING.h / ROOF_ICING.slope) * g;
    return page([
      stripe(w, foot - FOOT / 2),
      sticker("roof-icing", 0, -foot + tall / 2, w, tall, BAKED),
      ...middle,
    ]);
  };
  const canes = (y: number, size: number) => [-1, 1].map((side) => sticker("candy-cane", side * (w / 2 - size / 2 - 0.4), y, size, size, BLUSH));

  const wall = () =>
    page([
      stripe(d, h / 2 - FOOT / 2),
      sticker("icing", 0, -h / 2 + 5, d, 10, BAKED),
      sticker("sweet-window", -d * 0.24, 3.5, 15, 18, DUSK),
      sticker("sweet-window", d * 0.24, 3.5, 15, 18, DUSK),
      sticker("peppermint", 0, 7, 6, 6, BLUSH),
      sticker("snowflake", 0, -2.5, 6, 6, ICING),
    ]);
  // The ridge is at the top of either side of the roof: half a band of candy stripe on each.
  const slope = Math.hypot(w / 2, g);
  const roof = () => page([stripe(d, -slope / 2 + 2.5)], "lattice");

  return {
    floor: page([text("baked with love", 0, 6), sticker("snowflake", 0, -10, 7, 7, ICING), sticker("heart", 0, 10, 6, 6, ICING)]),
    front: gable([
      text("home sweet home", eaves + 6, 4.6),
      sticker("peppermint", 0, eaves - 4, 8, 8, BLUSH),
      sticker("sweet-door", 0, foot - 12.5, 20, 25, DUSK),
      ...canes(foot - 14, 17),
    ]),
    back: gable([
      sticker("snowflake", 0, eaves - 5, 7, 7, ICING),
      sticker("gingerbread", 0, eaves + 17, 27, 30, BAKED),
      ...canes(foot - 14, 17),
    ]),
    left: wall(),
    right: wall(),
    "roof-left": roof(),
    "roof-right": roof(),
  };
}
