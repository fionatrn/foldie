// The little house's example design: a gingerbread house. Ginger walls under a darker roof, white icing dripping off its
// edges, a lattice of icing on it, candy-striped corner posts, blush sweets and door, dark windows, a little cherry.

import type { Design, FaceElement, ShapeElement, StickerElement, TextElement } from "./design";
import { ROOF_ICING } from "./gingerbreadStickers";
import type { StickerId } from "./stickers";

const GINGER = "#BC8654";
/** Baked darker: the roof, the gingerbread man, the windows. */
const BAKED = "#83522F";
const ICING = "#FFFFFF";
const BLUSH = "#F4B6C4";
const CHERRY = "#B23A48";

/** How wide the candy-striped posts at the corners are, and how high the snow lies along the walls' feet, in mm. */
const POST = 4.4;
const SNOW = 4;

/** The design for a house `w` wide and `d` deep, its walls `h` tall, its gables `g` over them. */
export function gingerbreadDesign(w: number, d: number, h: number, g: number): Design {
  let n = 0;
  const id = () => `ginger-${n++}`;
  const sticker = (sticker: StickerId, x: number, y: number, sw: number, sh: number, color: string, rotate = 0): StickerElement => ({ id: id(), kind: "sticker", sticker, x, y, w: sw, h: sh, rotate, color });
  const text = (words: string, y: number, size: number): TextElement => ({ id: id(), kind: "text", text: words, x: 0, y, size, rotate: 0, color: ICING, font: "sunny" });
  const heart = (x: number, y: number, across: number): ShapeElement => ({ id: id(), kind: "shape", shape: "heart", x, y, w: across, h: across * 0.92, rotate: 0, filled: true, fill: CHERRY, outline: false });
  const page = (fill: string, elements: FaceElement[], pattern: "none" | "lattice" = "none") => ({ fill, pattern, elements });
  /** Snow along the foot of a wall `across` wide: icing the other way up. */
  const snow = (across: number, foot: number) => sticker("icing", 0, foot - SNOW / 2, across, SNOW, ICING, 180);

  // A gable's middle lies halfway up the whole of it: from there, its foot and its eaves.
  const foot = (h + g) / 2;
  const eaves = foot - h;
  const gable = (middle: FaceElement[]) => {
    const tall = (ROOF_ICING.h / ROOF_ICING.slope) * g;
    return page(GINGER, [
      ...[-1, 1].map((side) => sticker("candy-stripe", side * (w / 2 - POST / 2), foot - h / 2, h, POST, BLUSH, 90)),
      sticker("roof-icing", 0, -foot + tall / 2, w, tall, ICING),
      snow(w, foot),
      ...middle,
    ]);
  };

  const wall = () =>
    page(GINGER, [
      sticker("icing", 0, -h / 2 + 5.5, d, 11, ICING),
      snow(d, h / 2),
      sticker("sweet-window", -d * 0.26, 2.5, 15, 18, BAKED),
      sticker("sweet-window", d * 0.26, 2.5, 15, 18, BAKED),
      sticker("peppermint", 0, -1, 7, 7, BLUSH),
      sticker("flourish", 0, 9, 9, 9, ICING),
    ]);
  const slope = Math.hypot(w / 2, g);
  const roof = () => page(BAKED, [sticker("icing", 0, -slope / 2 + 4, d, 8, ICING)], "lattice");

  return {
    floor: page(GINGER, [text("baked with love", 0, 6), sticker("snowflake", 0, -11, 9, 9, ICING), sticker("flourish", 0, 11, 9, 9, ICING)]),
    front: gable([
      heart(0, eaves - 5, 6.5),
      text("home sweet home", eaves + 4.6, 4.6),
      sticker("piping", 0, eaves + 11, 30, 3.9, ICING),
      sticker("sweet-door", 0, foot - 12.5, 20, 25, BLUSH),
      ...[-1, 1].map((side) => sticker("lollipop", side * 15.5, foot - 11, 16, 18, BAKED)),
    ]),
    back: gable([
      sticker("holly", 0, eaves - 3.5, 14, 14, BAKED),
      sticker("gingerbread", 0, eaves + 19, 26, 29, BAKED),
      ...[-1, 1].map((side) => sticker("candy-cane", side * 17, foot - 12, 13, 17, BLUSH)),
    ]),
    left: wall(),
    right: wall(),
    "roof-left": roof(),
    "roof-right": roof(),
  };
}
