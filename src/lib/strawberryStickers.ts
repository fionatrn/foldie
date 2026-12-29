// Stickers for the strawberry cake: a whole berry and a cut one, whipped cream, sponge and piping to run along a wall, a
// blossom, a bow and a little card. Each is one whole little picture in one ink: `solid` parts in the ink, `paper` parts and
// `piped` lines white, all lines as fine as the other stickers'.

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

/** A nest of whipped cream, piped round in ropes: low and broad, a dip on top for a berry to sit in. */
const CREAM =
  "M2.6 20.6C1.4 16.4 4.6 12.8 8.8 13.2C10 10.4 13.6 9.8 16.2 11.8C18.8 9.6 22.4 10.2 23.6 13C27.8 12.4 31 16 29.4 20C30.8 23.8 27.4 27 23.4 26C21 28.4 16.8 28.6 14.4 26.8C10.4 28.8 6.2 27.8 5.4 25C3.4 24.4 2.4 22.6 2.6 20.6Z";
const ROPES = "M8.8 13.2C7.6 16.6 9 20 12.6 21.4M16.2 11.8C14.4 15.6 16.2 20 20.6 21.4M23.6 13C22 15.6 22.6 18.2 25 19.6M5.4 25C8.4 25.4 11 24.6 12.6 21.4M14.4 26.8C17.6 26.4 20 24.6 20.6 21.4M23.4 26C25 24.6 25.8 22.4 25 19.6";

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

/** Shells piped in a row, each tucked under the next. */
const SHELLS = 8;
const shell = (i: number) => {
  const x = (i * 32) / SHELLS;
  const w = 32 / SHELLS;
  const p = (u: number, y: number) => `${num(x + u * w)} ${num(y)}`;
  return {
    body: `M${p(0.02, 27)}C${p(-0.02, 10)} ${p(0.2, 3)} ${p(0.5, 3)}C${p(0.82, 3)} ${p(1, 12)} ${p(0.98, 27)}C${p(0.7, 30)} ${p(0.3, 30)} ${p(0.02, 27)}Z`,
    folds: `M${p(0.36, 10)}C${p(0.26, 14)} ${p(0.24, 19)} ${p(0.28, 24)}M${p(0.64, 10)}C${p(0.74, 14)} ${p(0.76, 19)} ${p(0.72, 24)}`,
  };
};
const PIPING = Array.from({ length: SHELLS }, (_, i) => shell(i));

/** A strawberry blossom: five round petals, each its own size, and its button. */
const PETALS = [[-92, 8.1, 6], [-18, 8.3, 5.7], [53, 8, 6.1], [127, 8.2, 5.8], [198, 8.1, 6]].map(([deg, out, r]) => {
  const a = (deg * Math.PI) / 180;
  // A petal: narrow at the middle, round at the end, with a small nick in it.
  const at = (u: number, v: number) => `${num(16 + u * Math.cos(a) - v * Math.sin(a))} ${num(16 + u * Math.sin(a) + v * Math.cos(a))}`;
  const end = out + r * 0.95;
  return `M${at(2, 0)}C${at(4, -r * 0.3)} ${at(6.2, -r * 0.7)} ${at(9.6, -r)}C${at(end - 0.6, -r * 0.95)} ${at(end + 0.6, -r * 0.4)} ${at(end - 0.5, 0)}C${at(end + 0.6, r * 0.4)} ${at(end - 0.6, r * 0.95)} ${at(9.6, r)}C${at(6.2, r * 0.7)} ${at(4, r * 0.3)} ${at(2, 0)}Z`;
});
const STAMENS = [-92, -18, 53, 127, 198].map((deg) => (deg * Math.PI) / 180).map((a) => line([[16 + 5 * Math.cos(a), 16 + 5 * Math.sin(a)], [16 + 7.6 * Math.cos(a), 16 + 7.6 * Math.sin(a)]])).join("");

/** A ribbon tied in a bow, full loops and two tails cut in a notch. */
const TAILS = "M14.6 14.6C13 19 10.4 23.4 6.4 27.2L10.4 27L11.6 30.6C14.6 26.4 16.2 20.6 16.6 15.4Z" + "M17.4 14.6C18.8 19.2 21.4 23.6 25.4 27L21.6 27.2L20.6 30.8C17.4 26.6 15.8 20.8 15.4 15.4Z";
const LOOPS = "M14.4 11.4C11 7.4 6.6 4.6 3 5.2C1 6 1.2 9.4 1.4 12C1.6 14.8 2.2 17.6 4.2 18.2C7.8 18.6 11.6 16.4 14.4 14.4Z" + "M17.6 11.4C21 7.2 25.4 4.4 29 5C31 5.8 30.8 9.2 30.6 11.8C30.4 14.6 29.8 17.4 27.8 18C24.2 18.6 20.4 16.4 17.6 14.4Z";
const KNOT = "M14.2 10.8C15.4 10.2 16.8 10.2 17.9 10.8C18.5 12.2 18.4 13.8 17.8 15.2C16.6 15.8 15.4 15.8 14.2 15.2C13.6 13.8 13.6 12.2 14.2 10.8Z";

export const STRAWBERRY_STICKERS = [
  { id: "strawberry", name: "Berry", paths: [BODY, SEEDS, LEAVES, LEAVES], solid: [0], piped: [1], paper: [2] },
  { id: "berry-half", name: "Cut berry", paths: [HALF, CORE, VEINS], solid: [0], paper: [1], piped: [2] },
  { id: "whipped-cream", name: "Cream", paths: [CREAM, CREAM, ROPES], paper: [0] },
  { id: "sponge", name: "Sponge", paths: [SPONGE, CRUMBS], across: 0.1, solid: [0], paper: [1] },
  { id: "cream-top", name: "Cream top", paths: [poly([[0, 0], [32, 0], ...[...TOP].reverse()]), line(TOP.filter(([x]) => x >= 0.2 && x <= 31.8))], across: 0.11, paper: [0] },
  { id: "piping", name: "Piping", paths: [PIPING.map((s) => s.body).join(""), PIPING.map((s) => s.body).join(""), PIPING.map((s) => s.folds).join("")], across: 0.13, paper: [0] },
  { id: "berry-blossom", name: "Berry bloom", paths: [...PETALS, PETALS.join(""), STAMENS, oval(16, 16, 2.4, 2.3)], paper: [0, 1, 2, 3, 4], solid: [7] },
  { id: "ribbon-bow", name: "Ribbon", paths: [TAILS, LOOPS, "M12.8 12.4C10 10.8 7.6 9.8 5.2 9.6M12.8 13.8C10.4 14.4 8 14.8 5.8 14.4M19.2 12.4C22 10.8 24.4 9.8 26.8 9.6M19.2 13.8C21.6 14.4 24 14.8 26.2 14.4", KNOT, KNOT], solid: [0, 1, 3], piped: [2, 4] },
  { id: "cake-card", name: "Card", paths: ["M2.6 8.4L28.4 5.2L30 23L4 26.4Z", "M2.6 8.4L28.4 5.2L30 23L4 26.4Z", "M16.6 20.4C13.6 18.4 11.4 16.6 11.2 14.2C11 12.4 12.2 11 13.7 10.9C14.9 10.8 15.7 11.4 16.3 12.4C16.7 11.2 17.5 10.5 18.6 10.4C20.2 10.3 21.4 11.5 21.5 13.2C21.6 15.8 19.4 18.2 16.6 20.4Z"], paper: [0], solid: [2] },
] as const;
