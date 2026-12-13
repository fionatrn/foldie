// The stickers a page can carry: little drawings in the hand of the app's own icons, fine ink lines
// with soft corners and round ends, on a 32 grid. Stroked in one ink; nothing is filled.

import { BOOTH_STICKERS } from "./boothStickers";

export const STICKER_GRID = 32;

/** A sticker's line, as a share of its shorter side: as fine as the app's own icons. */
export const STICKER_LINE = 1.9 / STICKER_GRID;

/** The widest a sticker's line gets (mm): a big sticker keeps a fine line, not a thick one. */
export const STICKER_LINE_MAX = 0.7;

/** A w × h sticker's line width (mm): in proportion to its shorter side, up to STICKER_LINE_MAX. */
export const stickerLine = (w: number, h: number) => Math.min(STICKER_LINE * Math.min(w, h), STICKER_LINE_MAX);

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
  ...BOOTH_STICKERS,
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

/** Which of a sticker's paths are its paper: filled white, under its ink, so it reads as one sticker on any page. */
export function paperParts(id: string): readonly number[] {
  const s = stickerOf(id);
  return "paper" in s ? s.paper : [];
}
