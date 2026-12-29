// The stickers a page can carry: little drawings in the hand of the app's own icons, fine ink lines
// with soft corners and round ends, on a 32 grid. Stroked in one ink; nothing is filled.

import { BOOTH_STICKERS } from "./boothStickers";
import { CARD_STICKERS } from "./cardStickers";
import { COSMETIC_STICKERS } from "./cosmeticStickers";
import { GINGERBREAD_STICKERS } from "./gingerbreadStickers";
import { MILK_STICKERS } from "./milkStickers";

export const STICKER_GRID = 32;

/**
 * A sticker's line, as a share of its shorter side, from `FULL_SIDE` up. A text's strokes in the hand
 * font are 0.0566 of its size, and a text is first set half as large as a sticker (see `textOn`,
 * `stickerOn`): with half that share, the two match.
 */
const STICKER_LINE = 0.0566 / 2;

/** Below this size (mm) a line gets finer more slowly than its drawing gets smaller. */
const FULL_SIDE = 20;

/** The widest line of a sticker that runs across a whole page (mm): it is low, however wide. */
const ACROSS_LINE_MAX = 0.7;

/**
 * The line width (mm) of anything w × h drawn in lines, a sticker, a text sticker or a shape, unless
 * set by hand. It goes by the thing's own size, as a text's strokes do. In full proportion, small
 * things would look faint beside the rest; at one width, their drawing would clog. So below
 * `FULL_SIDE` it goes by the cube root: half as large, a line a fifth finer.
 * Rounded, as Node and browsers differ in the last digit of a cube root: left as it is, a page drawn
 * on the server would not match the one in the browser (a hydration error).
 */
export const stickerLine = (w: number, h: number) => {
  const side = Math.min(w, h);
  const width = STICKER_LINE * (side < FULL_SIDE ? FULL_SIDE * Math.cbrt(side / FULL_SIDE) : side);
  return Math.round(width * 1000) / 1000;
};

/**
 * A drawing's path on the 32 grid, stretched to w × h and centred on the origin. The points move,
 * not the line: stroked afterwards, it keeps one width all round however far it is stretched.
 * The drawings use only M, L, C and Z, so every number is an x then a y.
 */
export function stretchPath(d: string, w: number, h: number) {
  let i = 0;
  return d.replace(/-?\d*\.?\d+(?:e-?\d+)?/gi, (n) => {
    const v = i++ % 2 === 0 ? (Number(n) / STICKER_GRID - 0.5) * w : (Number(n) / STICKER_GRID - 0.5) * h;
    return String(Math.round(v * 1000) / 1000);
  });
}

/** A sticker's paths on the 32 grid, mirrored as it is: its points move, so its lines stay lines wherever they are drawn. */
export function pathsOf(el: { sticker: string; flipX?: true; flipY?: true }): readonly string[] {
  const { paths } = stickerOf(el.sticker);
  if (!el.flipX && !el.flipY) return paths;
  return paths.map((d) => {
    let i = 0;
    return d.replace(/-?\d*\.?\d+/g, (n) => ((i++ % 2 === 0 ? el.flipX : el.flipY) ? String(Math.round((STICKER_GRID - Number(n)) * 1000) / 1000) : n));
  });
}

export const STICKERS = [
  {
    id: "star",
    name: "Star",
    paths: ["M16 4.6C17.4 8.7 18.3 11.6 19.6 12.6C21 13.6 24 13.6 27.6 13.7C24.6 16 22.2 17.6 21.7 19.2C21.2 20.9 22.2 23.7 23.3 27.3C20.2 25.1 17.8 23.3 16 23.3C14.2 23.3 11.8 25.1 8.7 27.3C9.8 23.7 10.8 20.9 10.3 19.2C9.8 17.6 7.4 16 4.4 13.7C8 13.6 11 13.6 12.4 12.6C13.7 11.6 14.6 8.7 16 4.6Z"],
  },
  {
    id: "sparkle",
    name: "Sparkle",
    paths: [
      "M14 4.5C14.8 10.5 15.9 12.6 22.6 13.6C15.9 14.7 14.8 16.8 14 22.8C13.2 16.8 12.1 14.7 5.4 13.6C12.1 12.6 13.2 10.5 14 4.5Z",
      "M24 19.5C24.4 22.4 25 23.4 27.8 23.9C25 24.4 24.4 25.4 24 28.3C23.6 25.4 23 24.4 20.2 23.9C23 23.4 23.6 22.4 24 19.5Z",
    ],
  },
  {
    id: "heart",
    name: "Heart",
    paths: ["M16 26.6C11.2 23.1 5.3 19 5.2 12.7C5.1 9.2 7.6 6.6 10.7 6.6C13.1 6.6 14.8 8 16 10.1C17.2 8 18.9 6.6 21.3 6.6C24.4 6.6 26.9 9.2 26.8 12.7C26.7 19 20.8 23.1 16 26.6Z"],
  },
  {
    id: "flower",
    name: "Flower",
    paths: [
      "M16 12.6C13.9 9.8 13.8 6.9 16 5.3C18.2 6.9 18.1 9.8 16 12.6ZM16 19.4C18.1 22.2 18.2 25.1 16 26.7C13.8 25.1 13.9 22.2 16 19.4ZM12.6 16C9.8 18.1 6.9 18.2 5.3 16C6.9 13.8 9.8 13.9 12.6 16ZM19.4 16C22.2 13.9 25.1 13.8 26.7 16C25.1 18.2 22.2 18.1 19.4 16Z",
      "M13.6 13.6C11 11.4 10.5 8.6 12.3 7.6M18.4 13.6C21 11.4 21.5 8.6 19.7 7.6",
      "M17.9 16C17.9 17.1 17.1 17.9 16 17.9C14.9 17.9 14.1 17.1 14.1 16C14.1 14.9 14.9 14.1 16 14.1C17.1 14.1 17.9 14.9 17.9 16Z",
    ],
  },
  {
    id: "moon",
    name: "Moon",
    paths: [
      "M20.6 5.6C15.4 6.3 11.8 10.6 11.9 15.9C12 21.1 15.9 25.3 21.1 25.8C19.4 27 17.3 27.6 15.1 27.5C8.9 27.2 4.3 22.1 4.6 15.9C4.9 9.7 10 5 16.2 5.1C17.8 5.1 19.3 5.3 20.6 5.6Z",
      "M24.5 9.5L24.6 9.6M26.8 16.2L26.9 16.3M22.4 20.6L22.5 20.7",
    ],
  },
  {
    id: "bow",
    name: "Bow",
    paths: [
      "M14.3 14.6C11.6 11.6 8.5 9 5.8 9.9C4.3 10.5 4.3 13.4 4.8 15.5C5.4 18 7.1 19.8 9.4 19.3C11 18.9 12.7 17.3 14.3 16.6",
      "M17.7 14.6C20.4 11.6 23.5 9 26.2 9.9C27.7 10.5 27.7 13.4 27.2 15.5C26.6 18 24.9 19.8 22.6 19.3C21 18.9 19.3 17.3 17.7 16.6",
      "M14.3 14.2C15.4 13.7 16.6 13.7 17.7 14.2C17.9 15.1 17.9 16 17.7 16.9C16.6 17.4 15.4 17.4 14.3 16.9C14.1 16 14.1 15.1 14.3 14.2Z",
      "M14.6 17.2C13.4 20.3 11.6 23.3 9.8 25.6M17.4 17.2C18.6 20.3 20.4 23.3 22.2 25.6",
    ],
  },
  {
    id: "cloud",
    name: "Cloud",
    paths: ["M9.4 23.6C6.7 23.7 4.6 21.8 4.6 19.3C4.6 16.9 6.5 15 8.9 15C9.1 11.5 11.8 8.6 15.4 8.5C18.6 8.4 21.2 10.6 21.9 13.6C22.4 13.5 22.9 13.4 23.4 13.4C26 13.5 27.6 15.9 27.4 18.6C27.2 21.4 25.2 23.6 22.4 23.6C18.1 23.7 13.7 23.5 9.4 23.6Z"],
  },
  {
    id: "scissors",
    name: "Scissors",
    paths: [
      "M11.6 9.2C11.6 11.1 10.1 12.6 8.2 12.6C6.3 12.6 4.8 11.1 4.8 9.2C4.8 7.3 6.3 5.8 8.2 5.8C10.1 5.8 11.6 7.3 11.6 9.2Z",
      "M11.6 22.8C11.6 24.7 10.1 26.2 8.2 26.2C6.3 26.2 4.8 24.7 4.8 22.8C4.8 20.9 6.3 19.4 8.2 19.4C10.1 19.4 11.6 20.9 11.6 22.8Z",
      "M10.9 11.3C15.8 14.4 21.2 18.6 27.2 23.8M10.9 20.7C15.8 17.6 21.2 13.4 27.2 8.2",
    ],
  },
  {
    id: "blossom",
    name: "Blossom",
    paths: [
      "M14.5 13.9C10.5 8.9 10.8 3.2 13.7 3L16 5.6L18.3 3C21.2 3.2 21.5 8.9 17.5 13.9C21 8.5 26.6 7.1 27.7 9.8L25.9 12.8L29.1 14.2C29.8 17 24.5 19.1 18.5 16.8C24.7 18.5 27.7 23.3 25.5 25.2L22.1 24.4L21.8 27.9C19.3 29.4 15.7 25 16 18.6C16.3 25 12.7 29.4 10.2 27.9L9.9 24.4L6.5 25.2C4.3 23.3 7.3 18.5 13.5 16.8C7.5 19.1 2.2 17 2.9 14.2L6.1 12.8L4.3 9.8C5.4 7.1 11 8.5 14.5 13.9Z",
      "M17.4 16C17.4 16.8 16.8 17.4 16 17.4C15.2 17.4 14.6 16.8 14.6 16C14.6 15.2 15.2 14.6 16 14.6C16.8 14.6 17.4 15.2 17.4 16Z",
    ],
  },
  {
    id: "sprig",
    name: "Sprig",
    paths: [
      "M7.5 27.5C11.5 21.5 17 13.5 25.5 5",
      "M11.5 21.6C14 24 17.3 23.2 19 21C17 19.1 13.6 18.8 11.5 21.6ZM14.5 17.6C16.5 14.9 15.3 11.7 12.8 10.3C11.2 12.6 11.4 16 14.5 17.6ZM17.8 13.4C20.1 16 23.4 15.5 25.3 13.4C23.4 11.3 20.1 10.8 17.8 13.4ZM21.6 9C23.9 6.5 23 3.2 20.7 1.6C18.8 3.7 18.8 7.1 21.6 9Z",
    ],
  },
  {
    id: "cherries",
    name: "Cherries",
    paths: [
      "M15.1 22.5C15.1 25 13 27.1 10.5 27.1C8 27.1 5.9 25 5.9 22.5C5.9 20 8 17.9 10.5 17.9C13 17.9 15.1 20 15.1 22.5Z",
      "M26.1 24C26.1 26.5 24 28.6 21.5 28.6C19 28.6 16.9 26.5 16.9 24C16.9 21.5 19 19.4 21.5 19.4C24 19.4 26.1 21.5 26.1 24Z",
      "M10.5 17.9C11.5 12.5 14.5 8 18.5 5.5M21.5 19.4C21 13.5 20 9 18.5 5.5",
      "M18.5 5.5C21.3 7.6 24.8 6.5 26.4 4.1C24 2.4 20.4 2.5 18.5 5.5Z",
    ],
  },
  {
    id: "cake",
    name: "Cake",
    paths: [
      "M5 26L27 26L27 13.5L5 19.5Z",
      "M5 22.8L27 18.8",
      "M24.9 8.6C24.9 9.9 23.8 11 22.5 11C21.2 11 20.1 9.9 20.1 8.6C20.1 7.3 21.2 6.2 22.5 6.2C23.8 6.2 24.9 7.3 24.9 8.6Z",
      "M22.5 6.2C22.9 4.8 23.9 3.8 25.4 3.4",
    ],
  },
  {
    id: "teacup",
    name: "Teacup",
    paths: [
      "M5.5 13L22.5 13C22.5 20 19.3 25 14 25C8.7 25 5.5 20 5.5 13Z",
      "M22.2 15.4C25.6 14.5 27.6 16.3 26.8 18.7C26.1 20.8 23.8 21.4 21 21",
      "M3.5 27.6C10 29.3 18 29.3 24.5 27.6",
      "M11 10C9.9 8.6 12.1 7.4 11 5.5M16.5 10C15.4 8.6 17.6 7.4 16.5 5.5",
    ],
  },
  {
    id: "fern",
    name: "Fern",
    paths: [
      "M9 29C10 20 15 10 25 4",
      "M9.5 25.7C9.5 22.7 6.9 20.6 4.5 20.3C4.6 22.7 6.6 25.5 9.5 25.7ZM9.5 25.7C12.4 26.7 15.3 25 16.4 22.9C14 22.1 10.8 23 9.5 25.7ZM11.2 20.2C11.7 17.6 9.8 15.4 7.7 14.9C7.4 17 8.7 19.6 11.2 20.2ZM11.2 20.2C13.5 21.5 16.2 20.5 17.4 18.8C15.6 17.7 12.7 18.1 11.2 20.2ZM13.9 14.9C14.7 12.8 13.5 10.7 11.8 9.9C11.2 11.6 11.9 14 13.9 14.9ZM13.9 14.9C15.6 16.3 18 15.9 19.3 14.6C17.9 13.4 15.5 13.2 13.9 14.9ZM17.8 9.9C18.8 8.3 18.1 6.5 16.8 5.6C16 6.9 16.2 8.9 17.8 9.9ZM17.8 9.9C18.9 11.4 20.8 11.4 22.1 10.5C21.1 9.3 19.2 8.7 17.8 9.9ZM22.7 5.5C23.8 4.5 23.5 3 22.7 2.2C21.8 3 21.6 4.5 22.7 5.5ZM22.7 5.5C23.3 6.9 24.8 7.2 25.8 6.6C25.3 5.5 24 4.8 22.7 5.5Z",
    ],
  },
  {
    id: "mushroom",
    name: "Shroom",
    paths: [
      "M4.5 17C4.5 10 9.6 5 16 5C22.4 5 27.5 10 27.5 17C27.5 18.2 26.6 18.8 25.5 18.8L6.5 18.8C5.4 18.8 4.5 18.2 4.5 17Z",
      "M12.6 18.8C12.2 22.5 11.6 25.5 10.6 27.6C14.2 28.6 17.8 28.6 21.4 27.6C20.4 25.5 19.8 22.5 19.4 18.8",
      "M12.6 12.2C12.6 13.1 11.9 13.8 11 13.8C10.1 13.8 9.4 13.1 9.4 12.2C9.4 11.3 10.1 10.6 11 10.6C11.9 10.6 12.6 11.3 12.6 12.2ZM19.8 9.4C19.8 10.1 19.2 10.7 18.5 10.7C17.8 10.7 17.2 10.1 17.2 9.4C17.2 8.7 17.8 8.1 18.5 8.1C19.2 8.1 19.8 8.7 19.8 9.4ZM23.7 14C23.7 14.6 23.2 15.1 22.6 15.1C22 15.1 21.5 14.6 21.5 14C21.5 13.4 22 12.9 22.6 12.9C23.2 12.9 23.7 13.4 23.7 14Z",
      "M6 28.4L8.6 28.4M23.4 28.4L26 28.4",
    ],
  },
  {
    id: "clover",
    name: "Clover",
    paths: [
      "M16 13.5C12.3 11.2 10.7 6 13.2 4.8C14.8 4 16 5 16 6.4C16 5 17.1 4 18.8 4.8C21.3 6 19.7 11.2 16 13.5ZM16 13.5C19.8 11.5 25.1 12.7 24.9 15.5C24.8 17.3 23.4 17.8 22.2 17.1C23.4 17.8 23.7 19.3 22.2 20.3C19.8 21.8 16.2 17.8 16 13.5ZM16 13.5C15.8 17.8 12.2 21.8 9.8 20.3C8.3 19.3 8.6 17.8 9.8 17.1C8.6 17.8 7.2 17.3 7.1 15.5C6.9 12.7 12.2 11.5 16 13.5Z",
      "M16 13.5C16.4 18.5 17.6 23.5 20.5 28.5",
      "M14.6 8.4L15.3 9.9M21.2 15.5L19.6 15.6M10.8 15.4L12.4 15.7",
    ],
  },
  {
    id: "berries",
    name: "Berries",
    paths: [
      "M14.6 21.5C14.6 23.5 13 25.1 11 25.1C9 25.1 7.4 23.5 7.4 21.5C7.4 19.5 9 17.9 11 17.9C13 17.9 14.6 19.5 14.6 21.5ZM22.8 23.2C22.8 25.2 21.2 26.8 19.2 26.8C17.2 26.8 15.6 25.2 15.6 23.2C15.6 21.2 17.2 19.6 19.2 19.6C21.2 19.6 22.8 21.2 22.8 23.2ZM19.1 15.4C19.1 17.2 17.6 18.7 15.8 18.7C14 18.7 12.5 17.2 12.5 15.4C12.5 13.6 14 12.1 15.8 12.1C17.6 12.1 19.1 13.6 19.1 15.4Z",
      "M9 21C9.2 19.9 9.9 19.3 10.8 19.3M17.2 22.7C17.4 21.6 18.1 21 19 21M14 14.9C14.2 13.9 14.8 13.4 15.6 13.4",
      "M15.8 12.1C16.4 9.5 18 7 20.5 5.6M11 17.9C11.8 13.5 14.6 9.5 18.4 7.4",
      "M20.5 5.6C23.5 7.7 26.9 6.2 28.2 3.5C25.7 1.9 22.1 2.3 20.5 5.6ZM19 6.6C18.4 3.5 15.4 2.3 12.9 3.1C13.5 5.6 16 7.6 19 6.6Z",
    ],
  },
  {
    id: "leaf",
    name: "Leaf",
    paths: [
      "M6 27C5.5 19 8 11 14.5 7.5C18.5 5.4 22.6 5.2 26.5 5.5C26.6 9.6 26.2 14 24 18C20.5 24.3 13.5 27.4 6 27Z",
      "M6 27C12 20.5 19 12.5 26.5 5.5M3.8 29.2L6 27",
      "M10.7 21.9L10.9 16.4M10.7 21.9L16.2 21.1M14.7 17.5L14.9 12.8M14.7 17.5L19.4 16.9M18.8 13.1L19.1 9.2M18.8 13.1L22.8 12.7",
    ],
  },
  {
    id: "wreath",
    name: "Wreath",
    paths: [
      "M16 12.1L16 11.9L16.2 11.2L16.6 10.2L17.3 9.1L18.4 8.1L19.8 7.3L21.4 7L23.1 7.1L24.8 7.8L26.2 8.9L27.2 10.3L27.8 12L27.8 13.7L27.2 15.5L26.2 17.2L24.8 18.8L23.1 20.4L21.4 21.8L19.8 23.3L18.4 24.6L17.3 25.8L16.6 26.9L16.2 27.7L16 28.2L16 28.4L16 28.2L15.8 27.7L15.4 26.9L14.7 25.8L13.6 24.6L12.2 23.3L10.6 21.8L8.9 20.4L7.2 18.8L5.8 17.2L4.8 15.5L4.2 13.7L4.2 12L4.8 10.3L5.8 8.9L7.2 7.8L8.9 7.1L10.6 7L12.2 7.3L13.6 8.1L14.7 9.1L15.4 10.2L15.8 11.2L16 11.9L16 12.1",
      "M16.1 11.4C18.1 11.6 19.4 10.1 19.4 8.4C17.8 8.3 16.1 9.4 16.1 11.4ZM18.9 7.8C20.8 7.3 21.5 5.4 20.9 3.9C19.3 4.3 18.2 5.9 18.9 7.8ZM24.7 7.7C24 9.6 25.2 11.2 26.8 11.6C27.3 10 26.6 8.1 24.7 7.7ZM27.8 12.8C27.2 14.7 28.5 16.3 30.1 16.6C30.6 15 29.8 13.2 27.8 12.8ZM24.7 18.9C23 17.8 21.2 18.5 20.4 19.9C21.7 20.9 23.7 20.7 24.7 18.9ZM18.9 24.1C17.1 25 16.9 27 17.8 28.4C19.3 27.6 20 25.8 18.9 24.1ZM16.1 27.8C14.2 27.5 12.8 29 12.7 30.6C14.3 30.8 16.1 29.8 16.1 27.8ZM15.9 27.8C15.8 25.8 14 24.8 12.4 25.1C12.5 26.7 13.9 28.2 15.9 27.8ZM13.1 24.1C14.3 22.5 13.5 20.6 12.1 19.9C11.2 21.2 11.4 23.2 13.1 24.1ZM7.3 18.9C6.4 17.2 4.4 17 3.1 17.9C3.9 19.4 5.7 20.1 7.3 18.9ZM4.2 12.8C6.1 12.5 7 10.7 6.5 9.1C4.9 9.4 3.6 10.9 4.2 12.8ZM7.3 7.7C9.3 7.3 10 5.5 9.6 3.9C8 4.3 6.7 5.8 7.3 7.7ZM13.1 7.8C12.4 9.6 13.5 11.3 15.1 11.7C15.7 10.2 15.1 8.3 13.1 7.8ZM15.9 11.4C15.8 13.4 17.5 14.5 19.1 14.4C19.1 12.7 17.9 11.2 15.9 11.4Z",
    ],
  },
  {
    id: "frame",
    name: "Frame",
    paths: [
      "M30 16C30.9 17.8 30.6 19.4 29.2 20.8C29.4 22.8 28.6 24.2 26.7 25C26.3 27 25 28 23 28.1C21.9 29.8 20.4 30.4 18.4 29.8C16.8 31 15.2 31 13.6 29.8C11.6 30.4 10.1 29.8 9 28.1C7 28 5.7 27 5.3 25C3.4 24.2 2.6 22.8 2.8 20.8C1.4 19.4 1.1 17.8 2 16C1.1 14.2 1.4 12.6 2.8 11.2C2.6 9.2 3.4 7.8 5.3 7C5.7 5 7 4 9 3.9C10.1 2.2 11.6 1.6 13.6 2.2C15.2 1 16.8 1 18.4 2.2C20.4 1.6 21.9 2.2 23 3.9C25 4 26.3 5 26.7 7C28.6 7.8 29.4 9.2 29.2 11.2C30.6 12.6 30.9 14.2 30 16Z",
      "M27.6 16C27.6 22.4 22.4 27.6 16 27.6C9.6 27.6 4.4 22.4 4.4 16C4.4 9.6 9.6 4.4 16 4.4C22.4 4.4 27.6 9.6 27.6 16Z",
    ],
  },
  {
    id: "layers",
    name: "Layers",
    paths: [
      "M1.5 6L30.5 6M1.5 6L1.5 10.5C2 15.5 6 15.5 6.5 10.5L10 10.5C10.5 15.5 15 15.5 15.5 10.5L19 10.5C19.5 15.5 24 15.5 24.5 10.5L28 10.5C28.5 15.5 30 15.5 30.5 10.5L30.5 6",
      "M1.5 21C4 19.4 6.5 22.6 9 21C11.5 19.4 14 22.6 16.5 21C19 19.4 21.5 22.6 24 21C26.5 19.4 29 22.6 30.5 21.4",
      "M5 25L5.1 25.1M10 27L10.1 27.1M14.5 24.6L14.6 24.7M19 26.8L19.1 26.9M24 25L24.1 25.1M27.6 27.4L27.7 27.5M7.6 17.4L7.7 17.5M21.6 17.2L21.7 17.3M12.4 16.8L12.5 16.9",
    ],
  },
  ...BOOTH_STICKERS,
  ...GINGERBREAD_STICKERS,
  ...MILK_STICKERS,
  ...COSMETIC_STICKERS,
  ...CARD_STICKERS,
] as const;

export type StickerId = (typeof STICKERS)[number]["id"];

/** The sticker by its id; unknown ids read as the first. */
export const stickerOf = (id: string) => STICKERS.find((s) => s.id === id) ?? STICKERS[0];

export const isSticker = (id: unknown): id is StickerId => STICKERS.some((s) => s.id === id);

/** Which of a sticker's paths are filled in its ink, not stroked: none for most. */
export function solidParts(id: string): readonly number[] {
  const s = stickerOf(id);
  return "solid" in s ? s.solid : [];
}

/** Its height as a share of its width, for a sticker drawn to run across a whole page (icing, a band); null for the rest. */
export function acrossPage(id: string): number | null {
  const s = stickerOf(id);
  return "across" in s ? s.across : null;
}

/** Whether any of a sticker is drawn in lines; the rest are solid through and through, with no line to set a width for. */
export const hasLines = (id: string) => stickerOf(id).paths.some((_, i) => !solidParts(id).includes(i) && !paperParts(id).includes(i));

/** The line width (mm) a sticker is drawn with: as set; else by its size, where a low one that runs across a page has the line of a square one as wide. */
export const lineOf = (el: { sticker: string; w: number; h: number; line?: number }) =>
  el.line ?? (acrossPage(el.sticker) ? Math.min(stickerLine(el.w, el.w), ACROSS_LINE_MAX) : stickerLine(el.w, el.h));

/** Which of a sticker's paths are piped: lines like its others, but white, as icing on its ink. */
export function pipedParts(id: string): readonly number[] {
  const s = stickerOf(id);
  return "piped" in s ? s.piped : [];
}

/** Which of a sticker's paths are its paper: filled white, under its ink, so it reads as one sticker on any page. */
export function paperParts(id: string): readonly number[] {
  const s = stickerOf(id);
  return "paper" in s ? s.paper : [];
}
