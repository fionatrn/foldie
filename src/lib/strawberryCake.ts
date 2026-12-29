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
      sticker("piping", 0, back.h / 2 - 4, back.w, 8, ROSE),
      text("strawberry", 0, -3.4, 9, BERRY, "sunny"),
      text("cake", 0, 5, 9, BERRY, "sunny"),
      sticker("strawberry", -24, 0.6, 11, 11, BERRY, -12),
      sticker("strawberry", 24, 0.6, 11, 11, BERRY, 12),
    ]),
    lid: page(CREAM, [
      sticker("piping", 24.2, -8.8, 55, 8, ROSE, -110),
      sticker("cake-card", -8.5, -8.5, 13, 13, BERRY, -14),
      sticker("strawberry", 3, -7.5, 23, 25, BERRY, 10),
      sticker("whipped-cream", 2, 4.2, 37, 28, ROSE),
      sticker("berry-blossom", -20.5, 10.5, 12, 12, ROSE),
      sticker("heart", -31.5, 14.8, 6, 6, BERRY, -14),
    ]),
    base: page(BLUSH, [
      sticker("ribbon-bow", 10, -9.5, 19, 19, BERRY),
      text("a slice for you", 7, 6, 7.4, BERRY, "sunny"),
    ]),
  };
}
