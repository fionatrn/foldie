// Stickers for the gingerbread house: a gingerbread man, sweets, icing, a window and a door, in the hand of the other
// stickers. Each is one whole little picture in one ink: flat areas of it (`solid`), with
// white icing for its `paper` parts and its `piped` lines, all lines as fine as the other stickers'.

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

const num = (v: number) => String(Math.round(v * 100) / 100);
/** An open line through points. */
const line = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${num(x)} ${num(y)}`).join("");

/** A wave of icing across a limb, from a to b. */
function cuff(a: Pt, b: Pt) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  return line(
    Array.from({ length: 17 }, (_, i): Pt => {
      const off = 0.7 * Math.sin((i / 16) * 4 * Math.PI);
      return [a[0] + (dx * i) / 16 - (dy / len) * off, a[1] + (dy * i) / 16 + (dx / len) * off];
    }),
  );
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

/** The lower edge of icing: drips of no two the same length and width, `turns` its lowest and highest points from left to right. */
function hem(turns: Pt[]): Pt[] {
  const pts = turns.slice(1).flatMap((b, i) => {
    const a = turns[i];
    const reach = (b[0] - a[0]) * 0.55;
    return Array.from({ length: 10 }, (_, k) => cubic(a, [a[0] + reach, a[1]], [b[0] - reach, b[1]], b, k / 10));
  });
  return [...pts, turns[turns.length - 1]];
}
/** The part of a line clear of the grid's sides, where its width would be cut off. */
const clear = (pts: Pt[]) => pts.filter(([x]) => x >= 1 && x <= 31);

const ICING_HEM = hem([[0, 17], [2.6, 26], [5.4, 13], [8.2, 19], [10.8, 12], [14, 30], [17.2, 13], [19.8, 21], [22.4, 12], [25.6, 27], [28.6, 14], [32, 20]]);

/** The roof icing is drawn for a gable: this wide, its slopes this tall, in a box that much taller for the drips at its eaves. */
export const ROOF_ICING = { w: 56, slope: 26, h: 35 };
/** Its drips along both slopes, hanging straight down: how far (mm) below the roof's edge, across the gable. */
const ROOF_HEM = hem([[0, 9.2], [6, 4.8], [11, 10.6], [14.6, 4.8], [18.4, 8.2], [22, 4.8], [28, 9.4], [33, 4.8], [37, 10], [41, 4.8], [45, 8], [50.4, 4.8], [56, 9.6]]).map(([x, y]): Pt => {
  const { w, slope, h } = ROOF_ICING;
  // Rounded at the top, where the slopes meet.
  const out = Math.hypot(x - w / 2, 3) - 3;
  return [(x / w) * 32, (((out * slope) / (w / 2) + y) / h) * 32];
});

/** A teardrop of icing: its point at `from`, its round end `long` away at `deg`. */
function drop([x, y]: Pt, deg: number, long: number, wide: number) {
  const a = (deg * Math.PI) / 180;
  const at = (u: number, v: number) => `${num(x + u * Math.cos(a) - v * Math.sin(a))} ${num(y + u * Math.sin(a) + v * Math.cos(a))}`;
  return `M${at(0, 0)}C${at(long * 0.45, -wide * 0.35)} ${at(long * 0.98, -wide)} ${at(long, 0)}C${at(long * 0.98, wide)} ${at(long * 0.45, wide * 0.35)} ${at(0, 0)}Z`;
}

/** A holly leaf from `from` out at `deg`: its edge in scoops between its points. */
function hollyLeaf([x, y]: Pt, deg: number) {
  const a = (deg * Math.PI) / 180;
  const at = ([u, v]: Pt) => `${num(x + u * Math.cos(a) - v * Math.sin(a))} ${num(y + u * Math.sin(a) + v * Math.cos(a))}`;
  const tips: Pt[] = [[0, 0], [3.4, -4.6], [8.4, -5], [14.6, 0], [8.4, 5], [3.4, 4.6], [0, 0]];
  const scoop = (p: Pt, q: Pt) => {
    const mid: Pt = [(p[0] + q[0]) / 2, ((p[1] + q[1]) / 2) * 0.55];
    return `C${at(mid)} ${at(mid)} ${at(q)}`;
  };
  return { edge: `M${at(tips[0])}${tips.slice(1).map((q, i) => scoop(tips[i], q)).join("")}Z`, vein: `M${at([2.6, 0])}L${at([11, 0])}` };
}
const LEAVES = [hollyLeaf([15, 18.6], 205), hollyLeaf([17, 18.6], -62)];

/** A lollipop's swirl, out from its middle. */
const SPIRAL = line(
  Array.from({ length: 61 }, (_, i): Pt => {
    const t = i / 60;
    return [16 + 7.6 * t * Math.cos(t * 5 * Math.PI), 11 + 7.6 * t * Math.sin(t * 5 * Math.PI)];
  }),
);

/** Icing piped in loops, one after another. */
const LOOPS = line(
  Array.from({ length: 145 }, (_, i): Pt => {
    const t = (i / 144) * 18 * Math.PI;
    return [2.4 + (27.2 * i) / 144 - 1.35 * Math.sin(t), 16 + 12.5 * Math.cos(t)];
  }),
);

/** An arched opening: straight sides from the foot up to `spring`, a round top above it. */
function arch(x0: number, x1: number, top: number, spring: number, foot: number) {
  const [mid, rx, ry] = [(x0 + x1) / 2, (x1 - x0) / 2, spring - top];
  const [a, b] = [rx * 0.5523, ry * 0.5523];
  return `M${x0} ${foot}L${x0} ${spring}C${x0} ${spring - b} ${mid - a} ${top} ${mid} ${top}C${mid + a} ${top} ${x1} ${spring - b} ${x1} ${spring}L${x1} ${foot}Z`;
}
/** A point `d` out from the middle at `deg`. */
const ray = (deg: number, d: number): Pt => [16 + d * Math.cos((deg * Math.PI) / 180), 16 + d * Math.sin((deg * Math.PI) / 180)];

export const GINGERBREAD_STICKERS = [
  {
    id: "gingerbread",
    name: "Ginger man",
    paths: [
      // The man in the ink; his face, cuffs, buttons and edge piped on in icing.
      man(0),
      oval(13.2, 6.9, 0.9, 1.1) + oval(18.8, 6.9, 0.9, 1.1) + oval(16, 16, 1.1, 1.1) + oval(16, 20, 1.1, 1.1),
      "M12.6 9.6C13.8 11.6 18.2 11.6 19.4 9.6" + cuff([26, 11.6], [26.4, 17.4]) + cuff([6, 11.6], [5.6, 17.4]) + cuff([18.6, 27.6], [24.6, 25.4]) + cuff([7.4, 25.4], [13.4, 27.6]),
      man(0),
    ],
    solid: [0],
    paper: [1],
    piped: [2, 3],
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
    paths: [
      [0, 90, 180, 270].map((a) => line([[16, 16], ray(a, 11)])).join("") + [45, 135, 225, 315].map((a) => line([[16, 16], ray(a, 8)])).join(""),
      [0, 90, 180, 270].map((a) => oval(...ray(a, 12.6), 1.9, 1.9)).join("") + [45, 135, 225, 315].map((a) => oval(...ray(a, 9.4), 1.5, 1.5)).join(""),
    ],
    solid: [1],
  },
  {
    // Runs along the top of a wall.
    id: "icing",
    name: "Icing",
    paths: [poly([[0, 0], [32, 0], ...[...ICING_HEM].reverse()]), line([[1, 1.5], ...clear(ICING_HEM), [31, 1.5]]) + "Z"],
    across: 0.21,
    paper: [0],
  },
  {
    // Runs over a whole gable: see ROOF_ICING.
    id: "roof-icing",
    name: "Roof icing",
    paths: [poly([[16, 0], [32, (ROOF_ICING.slope / ROOF_ICING.h) * 32], ...[...ROOF_HEM].reverse(), [0, (ROOF_ICING.slope / ROOF_ICING.h) * 32]]), line([[1, 23], ...clear(ROOF_HEM), [31, 23], [16, 1]]) + "Z"],
    across: ROOF_ICING.h / ROOF_ICING.w,
    paper: [0],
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
    paths: [arch(6, 26, 2, 12, 27), arch(6, 26, 2, 12, 27) + "M16 2L16 27M6 12L26 12M6 19.5L26 19.5M3.5 30L28.5 30"],
    solid: [0],
    piped: [1],
  },
  {
    id: "sweet-door",
    name: "Door",
    paths: [
      arch(6, 26, 1.5, 11.5, 32),
      // Open at its foot, which stands on the page's edge.
      arch(6, 26, 1.5, 11.5, 31).slice(0, -1) + "M16 15.6C13.2 13.6 11.4 11.8 11.4 9.8C11.4 8.4 12.4 7.4 13.6 7.4C14.7 7.4 15.5 8 16 9C16.5 8 17.3 7.4 18.4 7.4C19.6 7.4 20.6 8.4 20.6 9.8C20.6 11.8 18.8 13.6 16 15.6Z",
      oval(22, 20.6, 1.1, 0.9),
    ],
    solid: [0],
    piped: [1],
    paper: [2],
  },
  {
    id: "lollipop",
    name: "Lolly",
    paths: [oval(16, 11, 9.8, 9.8), SPIRAL, "M16 20.8L16 30.9"],
    solid: [0],
    piped: [1],
  },
  {
    id: "holly",
    name: "Holly",
    paths: [LEAVES.map((l) => l.edge).join(""), LEAVES.map((l) => l.vein).join(""), oval(14.4, 21.6, 2.7, 2.7), oval(14.4, 21.6, 2.7, 2.7), oval(19.8, 22.4, 2.7, 2.7), oval(19.8, 22.4, 2.7, 2.7)],
    solid: [0],
    piped: [1],
    paper: [2, 4],
  },
  {
    // A spray of icing, as piped over a door or under a window.
    id: "flourish",
    name: "Flourish",
    paths: [[-90, -48, -132, -10, -170].map((a, i) => drop([16, 23], a, [16, 14.4, 14.4, 13.4, 13.4][i], 4.2)).join("") + oval(16, 27, 1.5, 1.5)],
    solid: [0],
  },
  {
    // Runs along a wall, a row of loops.
    id: "piping",
    name: "Piping",
    paths: [LOOPS],
    across: 0.13,
  },
] as const;
