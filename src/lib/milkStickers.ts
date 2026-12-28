// Stickers for the milk carton: a cow, a bottle, a splash and a wave of milk, in the hand of the other stickers. Each is one
// whole little picture in one ink: `paper` parts filled white, `solid` parts in the ink, lines as fine as the others'.

import { oval, poly, type Pt } from "./boothStickers";

/** The top of the milk, `x` from 0 to 1 across the page: a slow wave with a smaller one on it, the same at either end. */
const swell = (x: number) => 3.4 - 1.9 * Math.sin(2 * Math.PI * x) - 1 * Math.sin(4 * Math.PI * x + 0.7);
const WAVE_STEPS = 48;
const WAVE = poly([...Array.from({ length: WAVE_STEPS + 1 }, (_, i): Pt => [(i / WAVE_STEPS) * 32, swell(i / WAVE_STEPS)]), [32, 32], [0, 32]]);

/** A cow's head from the front: a long face, wider at the brow, its muzzle a soft oval over its chin. */
const HEAD = "M10.2 8.4C11.8 6.6 13.8 5.9 16 5.9C18.3 5.9 20.4 6.7 21.9 8.5C23.4 10.5 23.2 13.4 22.7 16.2C22.4 17.9 22.4 18.8 22.4 20L9.7 20C9.7 18.7 9.6 17.6 9.3 16.1C8.8 13.3 8.7 10.4 10.2 8.4Z";
const MUZZLE = "M16.1 18.6C20.6 18.5 24.4 20.4 24.5 23.8C24.6 27.4 20.8 29.6 16 29.6C11.2 29.6 7.5 27.3 7.6 23.7C7.7 20.4 11.6 18.7 16.1 18.6Z";
const EARS = "M9.4 10.4C6.6 8.2 3.4 8.3 1.6 10.2C2.6 13.2 6 14.4 9 13.2Z" + "M22.8 10.4C25.5 8.1 28.7 8.1 30.5 9.9C29.6 13 26.2 14.4 23.2 13.2Z";
const HORNS = "M11.4 7.2C9.6 6.2 8.9 4.2 9.6 2.2C10.6 3.8 12.2 4.6 13.9 6.1" + "M20.7 7.2C22.5 6.1 23.2 4.1 22.4 2.1C21.5 3.8 19.9 4.6 18.2 6.1";
/** The patch over one eye, running up to the brow and out to the ear. */
const PATCH = "M17.6 6C19.9 6.2 21.6 7.4 22.4 9.2C23.4 11.4 23.1 14 22.6 16.6C20.6 18 17.9 16.8 17.4 14.2C17 11.8 19 10.2 17.6 6Z";

/** A drop, its point at `tip`, `long` long, falling at `deg` from straight down. */
function drop([x, y]: Pt, long: number, deg: number) {
  const a = (deg * Math.PI) / 180;
  const at = (across: number, down: number) => {
    const [u, v] = [across * long, down * long];
    return `${Math.round((x + u * Math.cos(a) - v * Math.sin(a)) * 100) / 100} ${Math.round((y + u * Math.sin(a) + v * Math.cos(a)) * 100) / 100}`;
  };
  return `M${at(0, 0)}C${at(0.1, 0.3)} ${at(0.32, 0.48)} ${at(0.32, 0.7)}C${at(0.32, 0.88)} ${at(0.18, 1)} ${at(0, 1)}C${at(-0.18, 1)} ${at(-0.32, 0.88)} ${at(-0.32, 0.7)}C${at(-0.32, 0.48)} ${at(-0.1, 0.3)} ${at(0, 0)}Z`;
}

export const MILK_STICKERS = [
  {
    id: "cow",
    name: "Cow",
    paths: [
      HORNS + "Z",
      EARS,
      HEAD,
      PATCH,
      MUZZLE,
      HORNS,
      EARS + HEAD.replace("L9.7 20", "M9.7 20").replace("Z", ""),
      MUZZLE,
      // Her eyes, the one in the patch white; her nostrils and her smile.
      oval(12.6, 13.6, 1.1, 1.4),
      oval(19.8, 13.5, 1.1, 1.4),
      oval(13, 22.8, 0.85, 1.1) + oval(19.1, 22.7, 0.85, 1.1),
      "M13.2 26.2C14.7 27.4 17.4 27.4 18.9 26.1",
    ],
    paper: [0, 1, 2, 4, 9],
    solid: [3, 8, 10],
  },
  {
    id: "milk-bottle",
    name: "Milk",
    paths: [
      "M12.4 5.4L19.6 5.4C19.6 9.4 23.2 10.8 23.2 15.4L23.2 27.4C23.2 29.4 22 30.6 20 30.6L12 30.6C10 30.6 8.8 29.4 8.8 27.4L8.8 15.4C8.8 10.8 12.4 9.4 12.4 5.4Z",
      "M11.6 1.6L20.4 1.6L20 5.4L12 5.4Z",
      "M12.4 5.4L19.6 5.4C19.6 9.4 23.2 10.8 23.2 15.4L23.2 27.4C23.2 29.4 22 30.6 20 30.6L12 30.6C10 30.6 8.8 29.4 8.8 27.4L8.8 15.4C8.8 10.8 12.4 9.4 12.4 5.4Z" +
        "M8.8 15.6C11.2 14 13.4 17 16 15.6C18.6 14.2 20.8 17 23.2 15.4",
      "M16 26.6C13.6 24.9 11.9 23.4 11.9 21.6C11.9 20.3 12.9 19.4 14 19.4C14.9 19.4 15.6 19.9 16 20.7C16.5 19.9 17.2 19.3 18.1 19.4C19.3 19.5 20.2 20.4 20.1 21.7C20 23.5 18.4 25 16 26.6Z",
    ],
    paper: [0],
    solid: [1, 3],
  },
  {
    // Drops flying up and out from where something fell in.
    id: "splash",
    name: "Splash",
    paths: [drop([15.8, 17], 15, 180) + drop([10.4, 19], 11.6, 148) + drop([21.6, 18.8], 11, 211) + drop([8, 25], 7, 112) + drop([24, 24.6], 6.6, 247)],
    solid: [0],
  },
  {
    // Runs along the foot of a wall and on round the next, the page below it all milk.
    id: "milk-wave",
    name: "Milk wave",
    paths: [WAVE],
    across: 1,
    solid: [0],
  },
] as const;
