// The cake slice's example design: strawberry cake.
import type { Design } from "./design";
import { drawing, page } from "./machine";
import { artFrame, type NetTemplate } from "./net";

const BERRY = "#C93A4B";
const SPONGE = "#EDC27F";
const FILLING = "#FCE4E6";
const BLUSH = "#F4B6C4";
const ROSE = "#D98495";
const CREAM = "#FFFFFF";

export function strawberryCakeDesign(net: NetTemplate): Design {
  const { sticker, text, shape } = drawing("berry-cake");
  const at = (id: string) => artFrame(net.faces.find((f) => f.id === id)!);
  const { w, h } = at("right");
  /** A cut side: cream on top, sponge, berries in cream, sponge. */
  const side = (lean: number[], flip: boolean) => {
    const berries = [-35.5, -11.8, 11.8, 35.5];
    const layer = (y: number, deep: number, f: boolean) => ({ ...sticker("sponge", 0, y, w, deep, SPONGE), ...(f && { flipX: true as const }) });
    return page(FILLING, [
      layer(-h / 2 + 8, 11.7, flip),
      shape("square", 0, h / 2 - 0.75, w, 1.5, SPONGE),
      ...berries.map((x, i) => sticker("berry-half", x, 2.6, 18, 15, BERRY, lean[i])),
      layer(h / 2 - 5, 10, !flip),
      { ...sticker("cream-top", 0, -h / 2 + 3.6, w, 7.2, ROSE), ...(flip && { flipX: true as const }) },
    ]);
  };
  const back = at("back");
  return {
    right: side([-5, 4, -3, 6], false),
    left: side([4, -6, 5, -3], true),
    back: page(BLUSH, [
      sticker("cream-top", 0, -back.h / 2 + 3.6, back.w, 7.2, ROSE),
      text("strawberry", 0, 0.5, 9, BERRY, "sunny"),
      text("cake", 0, 9, 9, BERRY, "sunny"),
      sticker("strawberry", -25, 4.5, 11.5, 11.5, BERRY, -12),
      sticker("strawberry", 25, 4.5, 11.5, 11.5, BERRY, 12),
    ]),
    // Berries laid out on the cream: a big one at the broad end, cut ones round it, hearts running out to the tip.
    lid: page(CREAM, [
      sticker("strawberry", 8, -3, 29, 31, BERRY, 10),
      sticker("berry-half", -13, 7, 16, 15, BERRY, -14),
      sticker("berry-half", 27, 11, 14, 13, BERRY, 14),
      sticker("berry-half", 14.5, -27, 10.5, 9.5, BERRY, 16),
      sticker("heart", -27.5, 12.5, 6.5, 6.5, BERRY, -14),
      sticker("heart", -37.5, 15.6, 4.4, 4.4, BERRY, 10),
      sticker("heart", 8.5, 16, 5, 5, BERRY, 8),
    ]),
    base: page(BLUSH, [
      sticker("strawberry", 11, -10, 17, 17, BERRY, 8),
      text("a slice for you", 7, 5, 7.4, BERRY, "sunny"),
    ]),
  };
}
