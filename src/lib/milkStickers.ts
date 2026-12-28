// Stickers for the milk carton: a cow, chocolate and a cocoa bean, a bottle, a little carton, a splash, a drop and a wave of
// milk, a barcode. Each is one whole little picture in one ink: `paper` parts filled white, `solid` parts in the ink, lines as fine as
// the other stickers'.

import { box, oval, poly, type Pt } from "./boothStickers";

const num = (v: number) => String(Math.round(v * 100) / 100);

/** The top of the milk, `x` from 0 to 1 across the page: one slow swell with a lower one after it, as high and as steep at either end. */
const swell = (x: number) => 6.4 - 4 * Math.sin(2 * Math.PI * x + 2.5) - 1.1 * Math.sin(4 * Math.PI * x + 1.2);
const WAVE_STEPS = 48;
const WAVE = poly([...Array.from({ length: WAVE_STEPS + 1 }, (_, i): Pt => [(i / WAVE_STEPS) * 32, swell(i / WAVE_STEPS)]), [32, 32], [0, 32]]);

/** A cow's head from the front: a long face, wider at the brow, its muzzle a soft oval over its chin. */
const HEAD = "M10.2 8.4C11.8 6.6 13.8 5.9 16 5.9C18.3 5.9 20.4 6.7 21.9 8.5C23.4 10.5 23.2 13.4 22.7 16.2C22.4 17.9 22.4 18.8 22.4 20L9.7 20C9.7 18.7 9.6 17.6 9.3 16.1C8.8 13.3 8.7 10.4 10.2 8.4Z";
const MUZZLE = "M16.1 18.6C20.6 18.5 24.4 20.4 24.5 23.8C24.6 27.4 20.8 29.6 16 29.6C11.2 29.6 7.5 27.3 7.6 23.7C7.7 20.4 11.6 18.7 16.1 18.6Z";
const EARS = "M9.4 10.4C6.6 8.2 3.4 8.3 1.6 10.2C2.6 13.2 6 14.4 9 13.2Z" + "M22.8 10.4C25.5 8.1 28.7 8.1 30.5 9.9C29.6 13 26.2 14.4 23.2 13.2Z";
const HORNS = "M11.4 7.2C9.6 6.2 8.9 4.2 9.6 2.2C10.6 3.8 12.2 4.6 13.9 6.1" + "M20.7 7.2C22.5 6.1 23.2 4.1 22.4 2.1C21.5 3.8 19.9 4.6 18.2 6.1";
/** The patch over one eye, running up to the brow and out to the ear. */
const PATCH = "M17.6 6C19.9 6.2 21.6 7.4 22.4 9.2C23.4 11.4 23.1 14 22.6 16.6C20.6 18 17.9 16.8 17.4 14.2C17 11.8 19 10.2 17.6 6Z";

/** A seam between two drops of a fan: it sets off from the fan's spot at `from` degrees (0 up, 90 right) and bends on by `bend`° every 10 long. */
type Seam = [from: number, bend: number];
/** A place on a curve, and which way (degrees) it is going there. */
type Going = { at: Pt; way: number };

const RAD = Math.PI / 180;
const go = ([x, y]: Pt, way: number, far: number): Pt => [x + Math.sin(way * RAD) * far, y - Math.cos(way * RAD) * far];
const apart = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const between = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** The place `far` along a seam from `spot`, `off` to its right. */
function onSeam(spot: Pt, [from, bend]: Seam, far: number, off = 0): Going {
  const turn = (bend * far) / 10;
  const half = (turn / 2) * RAD;
  const way = from + turn;
  return { at: go(go(spot, from + turn / 2, half ? (far * Math.sin(half)) / half : far), way + 90, off), way };
}

/** Of the steps `from`…`to` in twentieths, the one where `f` is least, and how much it is there. */
function least(from: number, to: number, f: (s: number) => number) {
  let best = { s: from, d: Infinity };
  for (let s = from; s <= to; s += 0.05) {
    const d = f(s);
    if (d < best.d) best = { s, d };
  }
  return best;
}

/** An arc from a to b, `long` long, as one cubic curve. */
function arc(a: Going, b: Going, long: number) {
  const t = Math.abs(b.way - a.way) * RAD;
  const handle = t < 1e-4 ? long / 3 : (((4 / 3) * Math.tan(t / 4)) / t) * long;
  const p = (q: Pt) => `${num(q[0])} ${num(q[1])}`;
  return `C${p(go(a.at, a.way, handle))} ${p(go(b.at, b.way, -handle))} ${p(b.at)}`;
}

/** The drop filling the room between two seams, `clear` off either, out to a round head about `reach` from the spot they start at. */
function drop(spot: Pt, left: Seam, right: Seam, reach: number, clear: number) {
  // Its point: where its two sides meet.
  const { s: from } = least(0.2, 12, (s) => apart(onSeam(spot, left, s, clear).at, onSeam(spot, right, s, -clear).at));
  const [l0, r0] = [onSeam(spot, left, from, clear), onSeam(spot, right, from, -clear)];
  const tip = between(l0.at, r0.at, 0.5);
  // Its head: the circle that just touches both sides.
  const nearest = (seam: Seam, c: Pt) => least(0, 34, (s) => apart(onSeam(spot, seam, s).at, c));
  let [lo, hi] = [0, 1];
  let mid = tip;
  for (let i = 0; i < 20; i++) {
    const m = (lo + hi) / 2;
    mid = between(onSeam(spot, left, reach).at, onSeam(spot, right, reach).at, m);
    if (nearest(left, mid).d < nearest(right, mid).d) lo = m;
    else hi = m;
  }
  const [nl, nr] = [nearest(left, mid), nearest(right, mid)];
  const r = (nl.d + nr.d) / 2 - clear;
  const [l1, r1] = [onSeam(spot, left, nl.s, clear), onSeam(spot, right, nr.s, -clear)];
  const back = ({ at, way }: Going): Going => ({ at, way: way + 180 });
  const turn = r1.way + 180 - l1.way;
  const top = { at: go(mid, l1.way + turn / 2 - 90, r), way: l1.way + turn / 2 };
  const round = (r * turn * RAD) / 2;
  return `M${num(tip[0])} ${num(tip[1])}${arc({ ...l0, at: tip }, l1, nl.s - from)}${arc(l1, top, round)}${arc(top, back(r1), round)}${arc(back(r1), { at: tip, way: r0.way + 180 }, nr.s - from)}Z`;
}

/** The splash: the seams between its drops from the left, how far out each drop goes, and the gap along every seam. */
const FAN: { spot: Pt; seams: Seam[]; reach: number[]; gap: number } = {
  spot: [15.3, 27.4],
  seams: [[-51, -44], [-20, -33], [6, -17], [20, 23], [43, 33], [76, 42]],
  reach: [12.5, 20, 15, 17, 10.5],
  gap: 1.2,
};
const SPLASH = FAN.reach.map((far, i) => drop(FAN.spot, FAN.seams[i], FAN.seams[i + 1], far, FAN.gap / 2)).join("");

/** A bar of chocolate, three squares by four, lying aslant, a bite out of its top corner. */
const TILT = (-16 * Math.PI) / 180;
const onBar = ([x, y]: Pt): Pt => [16 + x * Math.cos(TILT) - y * Math.sin(TILT), 16 + x * Math.sin(TILT) + y * Math.cos(TILT)];
const [BAR_W, BAR_H] = [18, 24];
/** The bite: three round tooth marks between the bar's top and its right side. */
const BITE: Pt[] = [[1.6, -12], [2, -9.6], [3.2, -8.4], [5, -8.6], [4.6, -6.6], [5.6, -5], [7.2, -4.9], [7.2, -3.4], [9, -2.4]];
const BAR = poly(([[-BAR_W / 2, -BAR_H / 2], ...BITE, [BAR_W / 2, BAR_H / 2], [-BAR_W / 2, BAR_H / 2]] as Pt[]).map(onBar));
/** A line of light along the top and the left of each whole square. */
const SQUARES = [0, 1, 2, 3]
  .flatMap((row) => [0, 1, 2].map((col): [number, number] => [col, row]))
  .filter(([col, row]) => row > 1 || col < 1 || (row === 1 && col < 2))
  .map(([col, row]) => {
    const [x, y] = [-BAR_W / 2 + col * 6 + 1.3, -BAR_H / 2 + row * 6 + 1.3];
    // There and back again, as an open corner.
    return poly(([[x, y + 3.4], [x, y], [x + 3.4, y], [x, y]] as Pt[]).map(onBar));
  })
  .join("");

/** The bars of a barcode, from left to right: how wide each is and the gap after it. It stands for no real number. */
const BARS = "2111321112311121132111231211113212112";
const CODE = (() => {
  const total = [...BARS].reduce((sum, c) => sum + Number(c), 0);
  let x = 0;
  return [...BARS].map((c, i) => {
    const from = x;
    x += (Number(c) / total) * 32;
    return i % 2 ? "" : box(from, 0, Math.min(x, 32), 32);
  }).join("");
})();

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
    // All ink but for its label, left empty to write on, and a line of light on its shoulder.
    id: "milk-bottle",
    name: "Milk",
    paths: [
      "M12 1C11.4 1 11 1.4 11 2L11 4.2C11 4.8 11.4 5.2 12 5.2L12.2 5.2C12.2 9 7.4 10.4 7.4 15.4L7.4 28.4C7.4 30.4 8.6 31.4 10.4 31.4L21.6 31.4C23.4 31.4 24.6 30.4 24.6 28.4L24.6 15.4C24.6 10.4 19.8 9 19.8 5.2L20 5.2C20.6 5.2 21 4.8 21 4.2L21 2C21 1.4 20.6 1 20 1Z",
      "M9 17.6C11.6 15.4 14 19 16.6 17.8C19 16.6 20.6 15.6 23 17.4L23 28C23 29.2 22.4 29.8 21.2 29.8L10.8 29.8C9.6 29.8 9 29.2 9 28Z",
      "M19.6 9C20.8 10.4 22 11.8 22.4 13.6",
    ],
    solid: [0],
    paper: [1],
    piped: [2],
  },
  {
    id: "mini-carton",
    name: "Carton",
    paths: [
      "M9 2L23 2L23 5.6L9 5.6Z",
      "M9 7.2L23 7.2L26.4 13L5.6 13Z",
      "M5.6 14.6L26.4 14.6L26.4 28.6C26.4 29.6 25.8 30.2 24.8 30.2L7.2 30.2C6.2 30.2 5.6 29.6 5.6 28.6Z" +
        "M16 27C19 27 21 25 21 22.6C21 20.6 18.6 18.8 16 16.8C13.4 18.8 11 20.6 11 22.6C11 25 13 27 16 27Z",
    ],
    solid: [0, 1, 2],
  },
  {
    id: "chocolate",
    name: "Chocolate",
    paths: [BAR, SQUARES],
    solid: [0],
    piped: [1],
  },
  {
    id: "cocoa-bean",
    name: "Cocoa bean",
    paths: ["M16 2.4C22.6 4.4 26.4 10.2 26 17C25.6 24 21.4 29.4 15.6 29.6C9.6 29.8 5.8 24.4 6 17.4C6.2 10.2 9.8 4.2 16 2.4Z", "M16.4 5.4C12.6 9.8 19.6 14.4 16 18.4C13.4 21.4 13.8 24.2 15.8 26.8"],
    solid: [0],
    piped: [1],
  },
  {
    // Five drops fanning out from one spot, bending outwards, fitted to each other, each its own size.
    id: "splash",
    name: "Splash",
    paths: [SPLASH],
    solid: [0],
  },
  {
    // One of them alone, plump enough to write on.
    id: "milk-drop",
    name: "Drop",
    paths: [drop([7, 31], [-10, 14], [36, 18], 19, 0.6)],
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
  {
    id: "barcode",
    name: "Barcode",
    paths: [CODE],
    solid: [0],
  },
] as const;
