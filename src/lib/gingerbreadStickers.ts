// Stickers for the gingerbread house: a gingerbread man, sweets, icing, a window and a door, in the hand of the other
// stickers. Each is one whole little picture in one ink: its `paper` parts are the white icing, its `solid` parts the ink.

import { box, oval, poly, type Pt } from "./boothStickers";

/** A point on the cubic curve a-b-c-d. */
const cubic = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]) as Pt;
};

/** The gingerbread man's right side, from the top of his head to between his feet: curves, three points at a time. */
const MAN: Pt[] = [
  [16, 1.2],
  [20.2, 1.2], [23, 4], [23, 7.6],
  [23, 9.6], [22.2, 11], [21, 12],
  [23, 12.2], [25, 11.4], [27, 11.1],
  [29.4, 10.8], [31, 12.4], [30.9, 14.4],
  [30.8, 16.5], [29.2, 17.6], [27, 17.7],
  [24.8, 17.8], [22.8, 18.2], [22, 18.8],
  [21.6, 20.6], [23, 22.6], [24.3, 24.5],
  [25.9, 27], [25.4, 29.4], [23.5, 30.4],
  [21.4, 31.3], [19.5, 30.4], [18.5, 28.4],
  [17.8, 26.9], [17, 25.8], [16, 25.8],
];

/** The gingerbread man's outline, brought in by `by`. */
function man(by: number) {
  const half: Pt[] = [];
  for (let i = 0; i + 3 < MAN.length; i += 3) for (let k = 0; k < 6; k++) half.push(cubic(MAN[i], MAN[i + 1], MAN[i + 2], MAN[i + 3], k / 6));
  const ring = [...half, MAN[MAN.length - 1], ...half.slice(1).reverse().map(([x, y]): Pt => [32 - x, y])];
  return poly(
    ring.map(([x, y], i): Pt => {
      const [p, q] = [ring[(i + ring.length - 1) % ring.length], ring[(i + 1) % ring.length]];
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return [x - ((q[1] - p[1]) / len) * by, y + ((q[0] - p[0]) / len) * by];
    }),
  );
}

/** A thin wave of icing across a limb, from a to b. */
function cuff(a: Pt, b: Pt, line = 0.45) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  const at = (t: number, side: number): Pt => {
    const off = 0.55 * Math.sin(t * 4 * Math.PI) + side * line;
    return [a[0] + dx * t - (dy / len) * off, a[1] + dy * t + (dx / len) * off];
  };
  const ts = Array.from({ length: 17 }, (_, i) => i / 16);
  return poly([...ts.map((t) => at(t, 1)), ...ts.reverse().map((t) => at(t, -1))]);
}

/** A candy cane's middle line by the length along it: up the stem, over the bend to the left, down its hook. */
const CANE = { x: 21, foot: 27.6, bend: 11.2, r: 6.6, hook: 3, half: 3.1 };
const CANE_ARC = CANE.foot - CANE.bend;
const CANE_HOOK = CANE_ARC + Math.PI * CANE.r;
const CANE_END = CANE_HOOK + CANE.hook;
/** The point `side` (−1 the cane's inside to 1 its outside) off that line, `s` along it. */
function caneAt(s: number, side: number): Pt {
  const off = side * CANE.half;
  if (s <= CANE_ARC) return [CANE.x + off, CANE.foot - s];
  const cx = CANE.x - CANE.r;
  if (s >= CANE_HOOK) return [cx - CANE.r - off, CANE.bend + s - CANE_HOOK];
  const t = (s - CANE_ARC) / CANE.r;
  return [cx + (CANE.r + off) * Math.cos(t), CANE.bend - (CANE.r + off) * Math.sin(t)];
}
const steps = (from: number, to: number, count: number) => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
const caneOutline = () => {
  // Round ends: half a circle past either end of the line.
  const cap = (s: number, way: 1 | -1): Pt[] =>
    steps(0, Math.PI, 8).map((t) => {
      const [x, y] = caneAt(s, way * Math.cos(t));
      return [x, y + CANE.half * Math.sin(t)];
    });
  return poly([...steps(0, CANE_END, 40).map((s) => caneAt(s, 1)), ...cap(CANE_END, 1), ...steps(CANE_END, 0, 40).map((s) => caneAt(s, -1)), ...cap(0, -1)]);
};
/** A slanted stripe round the cane, `from` to `to` along its middle. */
const caneStripe = (from: number, to: number) => {
  const edge = (s: number) => steps(-1, 1, 6).map((side) => caneAt(Math.min(Math.max(s + side * 1.7, 0), CANE_END), side));
  return poly([...edge(from), ...edge(to).reverse()]);
};

/** One of a peppermint's swirls: a wedge from its middle to its rim, both sides bent the same way. */
function swirl(turn: number, r: number) {
  const at = (deg: number, d: number) => {
    const a = ((turn + deg) * Math.PI) / 180;
    return `${Math.round((16 + d * Math.cos(a)) * 100) / 100} ${Math.round((16 + d * Math.sin(a)) * 100) / 100}`;
  };
  const rim = Array.from({ length: 7 }, (_, i) => `L${at(i * 5, r)}`).join("");
  return `M16 16C${at(-46, r * 0.35)} ${at(-26, r * 0.75)} ${at(0, r)}${rim}C${at(4, r * 0.75)} ${at(-16, r * 0.35)} 16 16Z`;
}

/** Icing from an edge at the top, hanging in drips `deep` below `y`, one after another across the grid. */
function drips(y: number, deep: number[], drop: number) {
  const w = 32 / deep.length;
  const n = (v: number) => Math.round(v * 100) / 100;
  const hem = deep.map((_, i) => {
    const k = deep.length - 1 - i;
    const low = n(y + drop + deep[k] * 1.33);
    return `C${n((k + 1) * w)} ${low} ${n(k * w)} ${low} ${n(k * w)} ${n(y + drop)}`;
  });
  return `M0 0L32 0L32 ${n(y + drop)}${hem.join("")}Z`;
}
const DRIPS = [13, 17, 12, 16, 17.8, 13];

/** The roof icing is drawn for a gable: this wide, its slopes this tall, in a box that much taller for the drips at its eaves. */
export const ROOF_ICING = { w: 56, slope: 26, h: 35 };
/** Icing along both slopes of a gable, `drop` mm lower: an upside-down V, its inner side in drips square to the slope. */
function roofIcing(drop: number) {
  const { w, slope, h } = ROOF_ICING;
  const at = ([x, y]: Pt) => `${Math.round((x / w) * 3200) / 100} ${Math.round(((y + drop) / h) * 3200) / 100}`;
  const thick = 3.2;
  const len = Math.hypot(w / 2, slope);
  // Down the left slope from its top: the drips meet on a line `thick` below it, and hang in from it.
  const down: Pt = [slope / len, w / 2 / len];
  const on = (t: number): Pt => [(w / 2) * (1 - t), slope * t + thick];
  const left: { a: Pt; b: Pt; deep: number }[] = [];
  const meets = [0.13, 0.35, 0.57, 0.78, 1];
  [3.6, 4.4, 3.4, 4.2].forEach((deep, i) => left.push({ a: on(meets[i]), b: on(meets[i + 1]), deep: deep * 1.33 }));
  const foot = on(1);
  const top = on(meets[0]);
  const flip = ([x, y]: Pt): Pt => [w - x, y];
  // Beside the top the drips start straight down, clear of the one in the middle.
  const hang = ([x, y]: Pt, d: number): Pt => (x === top[0] ? [x, y + d] : [x + down[0] * d, y + down[1] * d]);
  const up = [...left].reverse().map(({ a, b, deep }) => `C${at(hang(b, deep))} ${at(hang(a, deep))} ${at(a)}`);
  const over = `C${at([top[0], top[1] + 6])} ${at([w - top[0], top[1] + 6])} ${at(flip(top))}`;
  const back = left.map(({ a, b, deep }) => `C${at(flip(hang(a, deep)))} ${at(flip(hang(b, deep)))} ${at(flip(b))}`);
  return `M${at([w / 2, -drop])}L${at([0, slope - drop])}L${at(foot)}${up.join("")}${over}${back.join("")}L${at([w, slope - drop])}Z`;
}

/** An arched opening: straight sides from the foot up to `spring`, a round top above it. */
function arch(x0: number, x1: number, top: number, spring: number, foot: number) {
  const [mid, rx, ry] = [(x0 + x1) / 2, (x1 - x0) / 2, spring - top];
  const [a, b] = [rx * 0.5523, ry * 0.5523];
  return `M${x0} ${foot}L${x0} ${spring}C${x0} ${spring - b} ${mid - a} ${top} ${mid} ${top}C${mid + a} ${top} ${x1} ${spring - b} ${x1} ${spring}L${x1} ${foot}Z`;
}
/** A quarter of an arched pane's top, left (−1) or right (1) of the bar down its middle. */
function quarter(side: 1 | -1, half: number, gap: number, top: number, foot: number) {
  const [x0, x1] = [16 + side * gap, 16 + side * half];
  const k = 0.5523;
  return `M${x0} ${foot}L${x1} ${foot}C${x1} ${foot - (foot - top) * k} ${x0 + (x1 - x0) * k} ${top} ${x0} ${top}Z`;
}

/** A line of a snowflake, out from its middle at `deg`, with two pairs of side arms. */
function flakeArm(deg: number) {
  const at = (d: number, off = 0) => {
    const a = (deg * Math.PI) / 180;
    return `${Math.round((16 + d * Math.cos(a) - off * Math.sin(a)) * 100) / 100} ${Math.round((16 + d * Math.sin(a) + off * Math.cos(a)) * 100) / 100}`;
  };
  return `M16 16L${at(13.4)}M${at(9.8, 2.9)}L${at(7.2)}L${at(9.8, -2.9)}M${at(12.8, 1.9)}L${at(11)}L${at(12.8, -1.9)}`;
}

export const GINGERBREAD_STICKERS = [
  {
    id: "gingerbread",
    name: "Ginger man",
    paths: [
      // The man in the ink on a rim of icing, then his face, cuffs and buttons in icing.
      man(0),
      man(1.3),
      oval(13.4, 6.8, 0.85, 1) + oval(18.6, 6.8, 0.85, 1) + "M12.6 8.9C13.6 12 18.4 12 19.4 8.9C18.2 10.7 13.8 10.7 12.6 8.9Z",
      oval(16, 15.6, 1, 1) + oval(16, 19.2, 1, 1),
      cuff([26, 11.8], [26.3, 17.2]) + cuff([6, 11.8], [5.7, 17.2]) + cuff([18.7, 27.6], [24.4, 25.4]) + cuff([7.6, 25.4], [13.3, 27.6]),
    ],
    paper: [0, 2, 3, 4],
    solid: [1],
  },
  {
    id: "candy-cane",
    name: "Candy cane",
    paths: [caneOutline(), [0, 1, 2, 3, 4, 5, 6].map((i) => caneStripe(1.2 + i * 5.8, 4 + i * 5.8)).join(""), caneOutline()],
    paper: [0],
    solid: [1],
  },
  {
    id: "peppermint",
    name: "Mint",
    paths: [oval(16, 16, 14, 14), [0, 60, 120, 180, 240, 300].map((a) => swirl(a, 14)).join(""), oval(16, 16, 14, 14)],
    paper: [0],
    solid: [1],
  },
  {
    id: "snowflake",
    name: "Snow",
    paths: [[-90, -30, 30, 90, 150, 210].map(flakeArm).join("")],
  },
  {
    // Runs along the top of a wall, its drips over a thin shade of themselves.
    id: "icing",
    name: "Icing",
    paths: [drips(6, DRIPS, 2.2), drips(6, DRIPS, 0)],
    across: 0.21,
    solid: [0],
    paper: [1],
  },
  {
    // Runs over a whole gable: see ROOF_ICING.
    id: "roof-icing",
    name: "Roof icing",
    paths: [roofIcing(0.8), roofIcing(0)],
    across: ROOF_ICING.h / ROOF_ICING.w,
    solid: [0],
    paper: [1],
  },
  {
    // Runs along the foot of a wall.
    id: "candy-stripe",
    name: "Candy stripe",
    paths: [box(0, 0, 32, 32), [0, 1, 2, 3, 4, 5, 6, 7].map((i) => poly([[i * 4 + 2, 0], [i * 4 + 4, 0], [i * 4 + 2, 32], [i * 4, 32]])).join("")],
    across: 0.12,
    paper: [0],
    solid: [1],
  },
  {
    id: "sweet-window",
    name: "Pane",
    paths: [
      arch(4, 28, 1.5, 13, 30.5),
      quarter(-1, 9.4, 0.8, 4.4, 12.6) + quarter(1, 9.4, 0.8, 4.4, 12.6) + [6.6, 16.8].flatMap((x) => [14.2, 21.6].map((y) => box(x, y, x + 8.6, y + 5.8))).join(""),
      arch(4, 28, 1.5, 13, 30.5),
    ],
    paper: [0],
    solid: [1],
  },
  {
    id: "sweet-door",
    name: "Door",
    paths: [
      arch(4, 28, 1.5, 12, 32),
      arch(7, 25, 4.2, 12.6, 32),
      "M16 16.2C13.4 14.3 11.4 12.5 11.4 10.5C11.4 9.1 12.5 8.2 13.7 8.2C14.7 8.2 15.5 8.7 16 9.6C16.5 8.7 17.3 8.2 18.3 8.2C19.5 8.2 20.6 9.1 20.6 10.5C20.6 12.5 18.6 14.3 16 16.2Z" + oval(21.8, 20.6, 1.1, 0.8),
      // Open at its foot, which stands on the page's edge.
      arch(4, 28, 1.5, 12, 31).slice(0, -1),
    ],
    paper: [0, 2],
    solid: [1],
  },
] as const;
