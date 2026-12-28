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
  const sticker = (sticker: StickerId, x: number, y: number, sw: number, sh: number, color: string, rotate = 0, flipX = false): StickerElement => ({ id: id(), kind: "sticker", sticker, x, y, w: sw, h: sh, rotate, color, ...(flipX && { flipX }) });
  const text = (words: string, y: number, size: number): TextElement => ({ id: id(), kind: "text", text: words, x: 0, y, size, rotate: 0, color: ICING, font: "sunny" });
/** A small heart piped on in icing, its line as wide as those round it: by itself so small a one would have a finer line. */
  const heart = (x: number, y: number, rotate: number): ShapeElement => ({ id: id(), kind: "shape", shape: "heart", x, y, w: 3.26, h: 3, rotate, color: ICING, line: 0.5 });
  const page = (fill: string, elements: FaceElement[], pattern: "none" | "lattice" = "none") => ({ fill, pattern, elements });
  /** Snow along the foot of a wall `across` wide: icing the other way up. */
  const snow = (across: number, foot: number) => sticker("icing", 0, foot - SNOW / 2, across, SNOW, ICING, 180);

  // A gable's middle lies halfway up the whole of it: from there, its foot and its eaves.
  const foot = (h + g) / 2;
  const eaves = foot - h;
  /** A gable: `under` lies beneath the snow at its foot, `over` on top of it. */
  const gable = (under: FaceElement[], over: FaceElement[]) => {
    const tall = (ROOF_ICING.h / ROOF_ICING.slope) * g;
    return page(GINGER, [
      ...[-1, 1].map((side) => sticker("candy-stripe", side * (w / 2 - POST / 2), foot - h / 2, h, POST, BLUSH, 90)),
      sticker("roof-icing", 0, -foot + tall / 2, w, tall, ICING),
      ...under,
      snow(w, foot),
      ...over,
    ]);
  };

  /** A side wall: how high the spray and the sweet between its windows sit. */
  const wall = (spray: number, sweet: number) =>
    page(GINGER, [
      sticker("icing", 0, -h / 2 + 5.5, d, 11, ICING),
      snow(d, h / 2),
      sticker("sweet-window", -d * 0.26, 2.5, 15, 18, BAKED),
      sticker("sweet-window", d * 0.26, 2.5, 15, 18, BAKED),
      sticker("heart-spray", 0, spray, 11, 11, ICING),
      sticker("peppermint", 0, sweet, 9, 9, BLUSH),
      sticker("snowflake", 0, 12, 7, 7, ICING),
    ]);
  const slope = Math.hypot(w / 2, g);
  const roof = () => page(BAKED, [sticker("icing", 0, -slope / 2 + 4, d, 8, ICING)], "lattice");

  return {
    floor: page(GINGER, []),
    front: gable(
      [sticker("beads", 0, foot - 11.5, 25, 25, CHERRY)],
      [
        sticker("sweet-door", 0, foot - 10, 17, 20, BLUSH),
        sticker("lollipop", -15.9, foot - 11.9, 20, 20, BAKED),
        sticker("lollipop", 16, foot - 10.9, 20, 20, BAKED),
        text("home sweet home", eaves + 7.6, 4.4),
        sticker("bow", 0, eaves - 9.4, 11.4, 11.4, ICING),
        heart(-8, eaves - 6.9, -26),
        heart(7.1, eaves - 6.5, 23),
        sticker("sparkle", 19.4, eaves + 2.5, 5.4, 5.4, ICING),
        sticker("sparkle", -19.4, eaves + 2.1, 5.4, 5.4, ICING, 0, true),
      ],
    ),
    back: gable(
      [],
      [
        sticker("gingerbread", 0, eaves + 19, 27, 30, BAKED),
        sticker("candy-cane", -16.1, foot - 10.5, 13, 17, BLUSH, 8),
        sticker("candy-cane", 17, foot - 11, 15.7, 20.5, BLUSH, -12, true),
        sticker("moon", 0, eaves - 6.8, 11.5, 11.5, ICING, -13),
        // On the gingerbread man's head.
        sticker("bow", -4.8, eaves + 7, 11, 11, ICING, -19),
        sticker("heart", -10, eaves - 5.8, 5.1, 5.1, ICING, -25),
        sticker("heart", 9.4, eaves - 5.4, 5.1, 5.1, ICING, 24),
      ],
    ),
    left: wall(-4.9, 3.3),
    right: wall(-4.7, 4.2),
    "roof-left": roof(),
    "roof-right": roof(),
  };
}
