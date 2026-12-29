// Stickers for the strawberry cake: a whole berry and a cut one, sponge and a cream edge to run along a wall. Each is one whole
// little picture in one ink: `solid` parts in the ink, `paper` parts and `piped` lines white, all lines as fine as the other
// stickers'.

import { oval, poly, type Pt } from "./boothStickers";

const num = (v: number) => String(Math.round(v * 100) / 100);
const line = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${num(x)} ${num(y)}`).join("");

/** The berry's body: broad shoulders, the one a little higher, down to a blunt tip off the middle. */
const BODY = "M15.8 9.2C18.4 7.4 22.4 7.6 24.9 9.8C27.6 12.3 27.4 16.6 25.7 20.4C23.8 24.8 20.4 29.6 16.6 30.2C12.8 30.4 8.8 26 6.6 21.4C4.7 17.4 4.4 12.8 7 10.2C9.4 7.8 13 7.6 15.8 9.2Z";
/** Its leaves, fanned out from the stalk, no two alike. */
const LEAVES =
  "M15.8 9.6C13.6 10.6 12.6 13 10.4 13.8C10.2 12 10.6 10.8 11.4 9.8C9.4 10.2 7.4 9.8 5.6 8.2C7.6 6.8 10 6.4 12.4 7C11.2 5.8 10.6 4.4 10.8 2.6C13 3.2 14.6 4.6 15.4 6.4" +
  "C15.4 4.6 15.8 3 17 1.6C18.2 3 18.4 4.8 17.8 6.6C19.2 5 21 4.2 23.2 4.2C22.8 6 21.8 7.2 20.2 8C22.4 7.8 24.6 8.4 26.2 10.2C24.2 11.2 22 11.2 20 10.4C20.8 11.6 21 12.8 20.6 14.4C18.4 13.6 17.4 11 15.8 9.6Z";
/** Its seeds: short strokes leaning in towards the tip. */
const SEEDS = ([[9, 15.8, 0.5], [13.6, 16.2, 0.2], [18, 16.8, -0.1], [23.2, 14.8, -0.5], [10.8, 20.4, 0.5], [15.4, 21, 0.1], [20.2, 20.6, -0.4], [13.6, 25, 0.4], [18, 25, -0.3]] as const)
  .map(([x, y, lean]) => line([[x, y], [x + lean, y + 1.2]]))
  .join("");

/** A berry cut in half, tip up as it stands in the cream: its pale heart, and veins running out from it to the rim. */
const HALF = "M16.4 2.6C19.6 2.6 23.4 6.6 26.4 11.6C29.4 16.8 31 22.6 28.6 26.2C26.4 29.6 21.2 29.8 16.2 29.6C11 29.8 5.8 29.6 3.4 26C1 22.2 2.8 16.4 5.8 11.4C8.8 6.6 13 2.6 16.4 2.6Z";
const CORE = "M16.3 12.2C18 14 20.4 18 20.8 21C21.2 23.8 19.2 25.6 16.2 25.6C13.2 25.6 11 23.8 11.4 20.8C11.8 17.8 14.4 14 16.3 12.2Z";
const VEINS = ([[[16.3, 9.4], [16.4, 6.4]], [[13, 13], [11.2, 9.8]], [[19.8, 13.2], [21.4, 10.2]], [[10.2, 16.8], [7.6, 14.4]], [[22.4, 17], [25, 14.8]], [[8.8, 20.8], [5.8, 20]], [[23.6, 21.2], [26.6, 20.4]], [[9.4, 24.4], [6.8, 25.6]], [[23, 24.6], [25.6, 25.8]]] as [Pt, Pt][]).map(line).join("");

/** Sponge from side to side: its edges baked a little uneven, crumbs in it. Low, so a unit up is far finer than one across. */
const wobble = (x: number, a: number, b: number) => Math.sin(x * 0.9 + a) * 0.5 + Math.sin(x * 2.3 + b) * 0.35;
const STEPS = Array.from({ length: 65 }, (_, i) => i / 2);
const SPONGE = poly([...STEPS.map((x): Pt => [x, 1.6 + 1.6 * wobble(x, 0, 1)]), ...[...STEPS].reverse().map((x): Pt => [x, 30.4 + 1.6 * wobble(x, 2, 4)])]);
const CRUMBS = ([[2, 11], [4.4, 21], [7, 9], [9.2, 17], [11.8, 23], [13.9, 10], [16.8, 18], [19, 24], [20.6, 9], [23.4, 15], [25.2, 23], [27.8, 10], [30, 19]] as Pt[]).map(([x, y], i) => oval(x, y, i % 3 ? 0.13 : 0.2, i % 3 ? 1.3 : 1.7)).join("");

/** Cream lying over the top of a wall, its edge in slow waves, no two alike. */
const wave: Pt[] = [[0, 17], [3.4, 26], [7.2, 14], [11.4, 29], [15.4, 16], [18.6, 23], [22.4, 13], [26.8, 28], [32, 17]];
const HEM = wave.slice(1).flatMap((b, i) => Array.from({ length: 10 }, (_, k): Pt => {
  const a = wave[i];
  const t = (k + 1) / 10;
  return [a[0] + (b[0] - a[0]) * t, a[1] + ((b[1] - a[1]) * (1 - Math.cos(Math.PI * t))) / 2];
}));
const TOP = [wave[0], ...HEM];

export const STRAWBERRY_STICKERS = [
  { id: "strawberry", name: "Berry", paths: [BODY, SEEDS, LEAVES, LEAVES], solid: [0], piped: [1], paper: [2] },
  { id: "berry-half", name: "Cut berry", paths: [HALF, CORE, VEINS], solid: [0], paper: [1], piped: [2] },
  { id: "sponge", name: "Sponge", paths: [SPONGE, CRUMBS], across: 0.1, solid: [0], paper: [1] },
  { id: "cream-top", name: "Cream top", paths: [poly([[0, 0], [32, 0], ...[...TOP].reverse()]), line(TOP.filter(([x]) => x >= 0.2 && x <= 31.8))], across: 0.11, paper: [0] },
] as const;
