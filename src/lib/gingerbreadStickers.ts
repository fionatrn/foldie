// Stickers for the gingerbread house: a gingerbread man, sweets, icing, a window and a door, in the hand of the other
// stickers. Each is one whole little picture in one ink: flat areas of it (`solid`), with
// white icing for its `paper` parts and its `piped` lines, all lines as fine as the other stickers'.

import { box, oval, poly, type Pt } from "./boothStickers";

/** A point on the cubic curve a-b-c-d. */
const cubic = (a: Pt, b: Pt, c: Pt, d: Pt, t: number): Pt => {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]) as Pt;
};

/** The gingerbread man, cut out by hand: one short arm up, one down, no two limbs alike. */
const MAN =
  "M16.4 1.6C20.6 1.5 23.6 4.4 23.4 8.2C23.3 10.4 22.3 12 20.8 13C22.4 13.8 24.2 14 25.8 14.2C28.2 14.5 29.3 16.3 28.8 18C28.3 19.8 26.4 20.4 24.4 19.9" +
  "C23.4 19.7 22.6 19.6 21.9 19.7C21.9 21.4 22.6 23.2 23.6 24.9C25 27.3 24.4 29.6 22.4 30.4C20.3 31 18.4 30 17.6 28C17.2 27 16.7 26.2 15.9 26.2" +
  "C15 26.3 14.7 27.2 14.2 28.2C13.2 30.3 11.2 30.9 9.4 29.8C7.5 28.6 7.5 26.3 8.8 24.2C9.8 22.6 10.3 21 10.3 19.2C9.4 19 8.2 18.9 7 18.6" +
  "C4.6 18.1 3.2 16.3 3.8 14.3C4.4 12.3 6.5 11.6 8.5 12.3C9.7 12.7 10.8 13 11.8 12.9C10 11.9 8.9 10.2 8.9 8C9 4.3 12.2 1.7 16.4 1.6Z";

const num = (v: number) => String(Math.round(v * 100) / 100);
/** An open line through points. */
const line = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${num(x)} ${num(y)}`).join("");

/** A wave of icing across a limb, from a to b, in `waves` waves `high` tall. */
function cuff(a: Pt, b: Pt, waves: number, high: number) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len = Math.hypot(dx, dy);
  return line(
    Array.from({ length: 17 }, (_, i): Pt => {
      const off = high * Math.sin((i / 16) * waves * 2 * Math.PI);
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

/** A sweet in its wrapper: the round sweet, and the paper twisted off either side of it, no two folds alike. */
const SWEET = oval(16, 16, 8, 8);
const TWISTS =
  "M8.4 15.9C6.6 14 4.6 11.6 2.4 9.4C2.3 11.2 1.6 12.4 1.5 13.8C2.4 14.8 2.6 15.4 2.4 16.6C1.5 17.8 1.3 19 1.8 20.4C2.2 21.4 2.3 22.2 2.6 23C4.8 20.8 6.8 18.4 8.4 15.9Z" +
  "M23.6 16.1C25.4 13.8 27.2 11.4 29.7 9.2C29.7 10.8 30.4 12 30.5 13.4C29.7 14.6 29.4 15.4 29.6 16.4C30.5 17.6 30.6 18.8 30.2 20.2C29.8 21.2 29.8 22 29.5 22.8C27.2 21 25.2 18.6 23.6 16.1Z";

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

/** A lollipop's sweet: the height of its middle and its radius. */
const LOLLY = { y: 9.6, r: 8 };
/** A lollipop's swirl: out from its middle to its edge, then once round it, closing on its own line at the stick. */
const SPIRAL = line(
  Array.from({ length: 131 }, (_, i): Pt => {
    const turns = i / 40;
    const r = LOLLY.r * Math.min(turns / 2.25, 1);
    return [16 + r * Math.cos(turns * 2 * Math.PI), LOLLY.y + r * Math.sin(turns * 2 * Math.PI)];
  }),
);

/** Beads of icing round an arch, to go about a door: big and small by turns. */
const BEADS = (() => {
  const [half, spring, top] = [10, 13, 2.6];
  const side = [28.4, 24.6, 20.8, 17];
  const over = Array.from({ length: 9 }, (_, i) => Math.PI - (i / 8) * Math.PI).map((t): Pt => [16 + half * Math.cos(t), spring - (spring - top) * Math.sin(t)]);
  const at: Pt[] = [...side.map((y): Pt => [16 - half, y]), ...over, ...[...side].reverse().map((y): Pt => [16 + half, y])];
  return at.map(([x, y], i) => (i % 2 ? oval(x, y, 0.75, 0.75) : oval(x, y, 1.2, 1.2))).join("");
})();

/** An arched opening: straight sides from the foot up to `spring`, a round top above it. */
function arch(x0: number, x1: number, top: number, spring: number, foot: number) {
  const [mid, rx, ry] = [(x0 + x1) / 2, (x1 - x0) / 2, spring - top];
  const [a, b] = [rx * 0.5523, ry * 0.5523];
  return `M${x0} ${foot}L${x0} ${spring}C${x0} ${spring - b} ${mid - a} ${top} ${mid} ${top}C${mid + a} ${top} ${x1} ${spring - b} ${x1} ${spring}L${x1} ${foot}Z`;
}
/** One of a snowflake's arms, out from its middle at `deg`: two pairs of twigs, the inner ones longer. */
function flakeArm(deg: number) {
  const a = (deg * Math.PI) / 180;
  const at = (out: number, off: number): Pt => [16 + out * Math.cos(a) - off * Math.sin(a), 16 + out * Math.sin(a) + off * Math.cos(a)];
  return line([[16, 16], at(13.8, 0)]) + line([at(9.6, 3.9), at(5.8, 0), at(9.6, -3.9)]) + line([at(13, 2.7), at(10.2, 0), at(13, -2.7)]);
}

export const GINGERBREAD_STICKERS = [
  {
    id: "gingerbread",
    name: "Ginger man",
    paths: [
      // The man in the ink; his face, cuffs, buttons and edge piped on in icing.
      MAN,
      oval(13.4, 7.3, 0.9, 1.1) + oval(18.9, 6.7, 0.95, 1.05) + oval(16.3, 16.4, 1.15, 1.05) + oval(15.9, 20.6, 1, 1.1),
      "M14.9 10.1C15.1 12.1 18 11.6 17.7 9.4" + cuff([26.4, 14.4], [25.4, 20], 1.5, 0.7) + cuff([6.9, 12], [6, 18.3], 2, 0.6) + cuff([17.8, 28], [24.2, 25.9], 2, 0.75) + cuff([8.3, 25.2], [14.3, 28.1], 1.5, 0.65),
      MAN,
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
    name: "Sweet",
    // Its stripes are piped lines, as fine as every other sticker's.
    paths: [TWISTS, TWISTS, SWEET, SWEET + "M12.9 8.9C10.6 12.6 15 17.6 12.2 22.9M18.2 8.5C15.6 12.8 20.4 18 17.6 23.6"],
    solid: [0, 2],
    piped: [1, 3],
  },
  {
    id: "snowflake",
    name: "Snow",
    paths: [[-90, -30, 30, 90, 150, 210].map(flakeArm).join("")],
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
    // The stick first: its round end lies under the icing round the sweet.
    paths: [line([[16, LOLLY.y + LOLLY.r + 0.4], [16, 30.9]]), oval(16, LOLLY.y, LOLLY.r, LOLLY.r), SPIRAL],
    solid: [1],
    piped: [2],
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
    // A bud between two curls, as piped over a door or under a window.
    id: "flourish",
    name: "Flourish",
    paths: [
      "M16.1 20.6C12.4 16.6 12.6 10.4 16.3 5C19.7 10.2 19.8 16.4 16.1 20.6Z",
      "M16 28.6C16.1 26 16 23.4 16.1 20.6",
      "M16 27C10.6 26.8 5.2 23.8 4.8 18.4C4.6 14.8 7.8 13 10 14.6C11.8 16 10.8 18.8 8.8 18.3" + "M16 27C21.2 27 26.6 24.2 27.2 19C27.6 15.4 24.6 13.2 22.2 14.7C20.4 15.9 21.2 18.7 23.2 18.4",
    ],
  },
  {
    // Two curls of icing either side of a little heart, the one a little fuller than the other.
    id: "curls",
    name: "Curls",
    paths: [
      "M14.6 24.4C10.6 26.4 4.9 24.4 4.5 19.4C4.2 15.2 7.8 12.6 10.6 14.6C12.8 16.2 11.7 19.5 9.4 19.2C7.9 19 7.7 17.4 8.7 16.8" +
        "M17.4 24.4C21.2 26.1 26.6 24.5 27.3 19.8C27.9 15.8 24.8 13 21.8 14.6C19.4 15.9 20 19.2 22.3 19.3C23.9 19.3 24.3 17.7 23.4 17",
      "M16 15.4C14.2 14 12.6 12.6 12.6 10.7C12.6 9.4 13.5 8.6 14.5 8.6C15.2 8.6 15.7 9 16.1 9.7C16.5 9 17.1 8.5 17.8 8.6C18.8 8.7 19.6 9.6 19.5 10.8C19.4 12.7 17.8 14.1 16 15.4Z",
      "M16 20L16.1 20.1M5.4 10.8L5.5 10.9M26.6 11.2L26.7 11.3",
    ],
  },
  {
    id: "heart-spray",
    name: "Spray",
    paths: [
      "M16 22.4C12.8 20 9.6 17.4 9.6 13.8C9.6 11.6 11.2 10 13.1 10C14.5 10 15.5 10.8 16.1 12.1C16.7 10.8 17.8 9.9 19.1 10C21.1 10.1 22.5 11.7 22.4 13.9C22.2 17.5 19.1 20.1 16 22.4Z",
      "M24.6 16.6C26.8 15.8 28.4 14 28.9 11.6M23.2 20.2C25.6 20.6 28 19.8 29.8 18" + "M7.4 16.4C5.2 15.4 3.8 13.6 3.3 11.2M8.8 20.2C6.4 20.4 4 19.4 2.4 17.6",
      "M16 26.4L16.1 26.5M11.8 25L11.9 25.1M20.2 25.2L20.3 25.3",
    ],
  },
  {
    id: "beads",
    name: "Beads",
    paths: [BEADS],
    solid: [0],
  },
] as const;
