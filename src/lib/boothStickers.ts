// Stickers for the photo booth, the ticket dispenser and the ATM: in the hand of the other stickers, fine ink lines on the 32 grid.
// Some are whole little pictures, one sticker each, not shapes stacked on one another: their `paper` parts
// (by path) are filled white and their `solid` parts in the ink, in the drawing's order, under its lines.

export type Pt = [number, number];

const num = (v: number) => String(Math.round(v * 100) / 100);
export const poly = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${num(x)} ${num(y)}`).join("") + "Z";
export const box = (x0: number, y0: number, x1: number, y1: number) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

/** An ellipse about (cx, cy), as four curves. */
export function oval(cx: number, cy: number, rx: number, ry: number) {
  const k = 0.5523;
  const [a, b] = [rx * k, ry * k];
  const p = (x: number, y: number) => `${num(x)} ${num(y)}`;
  return (
    `M${p(cx, cy - ry)}C${p(cx + a, cy - ry)} ${p(cx + rx, cy - b)} ${p(cx + rx, cy)}` +
    `C${p(cx + rx, cy + b)} ${p(cx + a, cy + ry)} ${p(cx, cy + ry)}` +
    `C${p(cx - a, cy + ry)} ${p(cx - rx, cy + b)} ${p(cx - rx, cy)}` +
    `C${p(cx - rx, cy - b)} ${p(cx - a, cy - ry)} ${p(cx, cy - ry)}Z`
  );
}

/** A box with round corners of radius r; `rx` across, where the drawing is made for a page place that is not square. */
function card(x0: number, y0: number, x1: number, y1: number, r: number, rx = r) {
  const [k, kx] = [r * 0.45, rx * 0.45];
  const p = (x: number, y: number) => `${num(x)} ${num(y)}`;
  return (
    `M${p(x0 + rx, y0)}L${p(x1 - rx, y0)}C${p(x1 - kx, y0)} ${p(x1, y0 + k)} ${p(x1, y0 + r)}` +
    `L${p(x1, y1 - r)}C${p(x1, y1 - k)} ${p(x1 - kx, y1)} ${p(x1 - rx, y1)}` +
    `L${p(x0 + rx, y1)}C${p(x0 + kx, y1)} ${p(x0, y1 - k)} ${p(x0, y1 - r)}` +
    `L${p(x0, y0 + r)}C${p(x0, y0 + k)} ${p(x0 + kx, y0)} ${p(x0 + rx, y0)}Z`
  );
}

/** The part of a disc between two parallel lines x + y = a and x + y = b: a stripe of shine across a mirror. */
function stripe(cx: number, cy: number, r: number, a: number, b: number) {
  const ring: Pt[] = Array.from({ length: 64 }, (_, i) => [cx + r * Math.cos((i / 64) * 2 * Math.PI), cy + r * Math.sin((i / 64) * 2 * Math.PI)]);
  // Keep the side of each line where f ≥ 0 (Sutherland–Hodgman, one line at a time).
  const keep = (pts: Pt[], f: (p: Pt) => number) =>
    pts.flatMap((p, i): Pt[] => {
      const q = pts[(i + 1) % pts.length];
      const [fp, fq] = [f(p), f(q)];
      const cut: Pt[] = fp >= 0 !== fq >= 0 ? [[p[0] + ((q[0] - p[0]) * fp) / (fp - fq), p[1] + ((q[1] - p[1]) * fp) / (fp - fq)]] : [];
      return fp >= 0 ? [p, ...cut] : cut;
    });
  return poly(keep(keep(ring, (p) => p[0] + p[1] - a), (p) => b - p[0] - p[1]));
}

/** A dollar sign about (cx, cy), drawn as thick as its line with round ends: its S, a band along two arcs, and its bar, showing above and below. */
function dollar(cx: number, cy: number): [s: string, bar: string] {
  const [rx, ry, half] = [4.8, 3.6, 1.4];
  const STEPS = 24;
  /** Along the S, from its upper end: over the top and round the left to the middle, then round the right to its lower end. */
  const arc = (y: number, from: number, to: number) =>
    Array.from({ length: STEPS + 1 }, (_, i): { at: Pt; out: Pt } => {
      const a = ((from + ((to - from) * i) / STEPS) * Math.PI) / 180;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const l = Math.hypot(c / rx, s / ry);
      const side = to > from ? half : -half;
      return { at: [cx + rx * c, y + ry * s], out: [(c / rx / l) * side, (s / ry / l) * side] };
    });
  const line = [...arc(cy - ry, -25, -270), ...arc(cy + ry, -90, 155).slice(1)];
  const edge = (k: number) => line.map(({ at, out }): Pt => [at[0] + k * out[0], at[1] + k * out[1]]);
  /** Half round the line's end `e`, from its outer edge (`dir` 1) or its inner one to the other. */
  const cap = ({ at, out }: { at: Pt; out: Pt }, dir: number) =>
    Array.from({ length: 7 }, (_, i): Pt => {
      const a = ((i + 1) / 8) * Math.PI;
      const [c, s] = [Math.cos(a) * dir, Math.sin(a) * dir];
      return [at[0] + out[0] * c - out[1] * s, at[1] + out[1] * c + out[0] * s];
    });
  const end = 2 * ry;
  const stub = (y0: number, y1: number) => card(cx - half * 0.8, y0, cx + half * 0.8, y1, half * 0.8);
  return [
    poly([...edge(1), ...cap(line[line.length - 1], 1), ...edge(-1).reverse(), ...cap(line[0], -1)]),
    stub(cy - end - half - 2.2, cy - end) + stub(cy + end, cy + end + half + 2.2),
  ];
}

const KEYS = [0, 1, 2, 3].flatMap((r) => [0, 1, 2].map((c) => card(5 + c * 8, 5 + r * 6, 11 + c * 8, 9.6 + r * 6, 0.8))).join("");

export const BOOTH_STICKERS = [
  {
    id: "photo-strip",
    name: "Photo strip",
    paths: [
      "M5.5 2L26.5 2C27.3 2 28 2.7 28 3.5L28 28.5C28 29.3 27.3 30 26.5 30L5.5 30C4.7 30 4 29.3 4 28.5L4 3.5C4 2.7 4.7 2 5.5 2Z",
      "M8 5L24 5L24 12L8 12ZM8 14.5L24 14.5L24 21.5L8 21.5ZM8 24L24 24L24 27L8 27Z",
    ],
  },
  {
    id: "mirror",
    name: "Mirror",
    paths: [
      "M16 3C22.6 3 27 8.8 27 16C27 23.2 22.6 29 16 29C9.4 29 5 23.2 5 16C5 8.8 9.4 3 16 3Z",
      "M8.6 18.8L18.4 6.6M10.8 24.4L23.4 9.4M17.6 26.4L25.4 17.2",
    ],
  },
  {
    id: "drape",
    name: "Curtain",
    paths: ["M8 1.5C6.2 9.5 9.6 19.5 6.8 30.5M16 1.5C17.8 10.5 14.4 20.5 16.6 30.5M24 1.5C22.2 9.5 25.8 18.5 23.4 30.5"],
  },
  {
    id: "camera",
    name: "Camera",
    paths: [
      "M6 10.5L10.5 10.5L12.5 7.5L19.5 7.5L21.5 10.5L26 10.5C27.1 10.5 28 11.4 28 12.5L28 23C28 24.1 27.1 25 26 25L6 25C4.9 25 4 24.1 4 23L4 12.5C4 11.4 4.9 10.5 6 10.5Z",
      "M21 17.5C21 20.3 18.8 22.5 16 22.5C13.2 22.5 11 20.3 11 17.5C11 14.7 13.2 12.5 16 12.5C18.8 12.5 21 14.7 21 17.5Z",
      "M24.4 13.8L24.5 13.9M7 8.5L9.5 8.5",
    ],
  },
  {
    id: "notes",
    name: "Instructions",
    paths: [
      "M7 3.5L25 3.5C25.8 3.5 26.5 4.2 26.5 5L26.5 27C26.5 27.8 25.8 28.5 25 28.5L7 28.5C6.2 28.5 5.5 27.8 5.5 27L5.5 5C5.5 4.2 6.2 3.5 7 3.5Z",
      "M9 8L20.5 8",
      "M9 12L12.5 12L12.5 15.5L9 15.5ZM9 17.5L12.5 17.5L12.5 21L9 21ZM9 23L12.5 23L12.5 26.5L9 26.5Z",
      "M15 13.8L23.5 13.8M15 19.3L23.5 19.3M15 24.8L21 24.8",
    ],
  },
  {
    id: "coin-slot",
    name: "Coin slot",
    paths: [
      "M10 3.5L22 3.5C23.1 3.5 24 4.4 24 5.5L24 26.5C24 27.6 23.1 28.5 22 28.5L10 28.5C8.9 28.5 8 27.6 8 26.5L8 5.5C8 4.4 8.9 3.5 10 3.5Z",
      "M16 7.5L16 14.5",
      "M12 19.5L20 19.5L20 24.5L12 24.5Z",
    ],
  },
  {
    id: "smile",
    name: "Smile",
    paths: [
      "M16 4C22.6 4 28 9.4 28 16C28 22.6 22.6 28 16 28C9.4 28 4 22.6 4 16C4 9.4 9.4 4 16 4Z",
      "M11.5 12.5L11.6 12.6M20.4 12.5L20.5 12.6",
      "M10.5 18.5C12 21.5 14 22.5 16 22.5C18 22.5 20 21.5 21.5 18.5",
    ],
  },
  {
    id: "sample-strip",
    name: "Sample strip",
    paths: [card(0, 0, 32, 32, 1.2), [1.5, 10.5, 19.5].map((y) => box(4, y, 28, y + 7.5)).join("")],
    paper: [0],
    solid: [1],
  },
  {
    id: "instructions",
    name: "Instructions",
    paths: [
      card(0, 0, 32, 32, 2),
      // Its header and the step numbers' squares, in the ink.
      "M0 7L0 2C0 0.9 0.9 0 2 0L30 0C31.1 0 32 0.9 32 2L32 7Z" + [11.5, 18.5, 25.5].map((y) => card(5, y, 9.5, y + 3.6, 0.6)).join(""),
      "M12.5 13.3L27 13.3M12.5 20.3L27 20.3M12.5 27.3L23 27.3",
    ],
    paper: [0],
    solid: [1],
  },
  {
    id: "mirror-shine",
    name: "Mirror",
    paths: [oval(16, 16, 16, 16), stripe(16, 16, 16, 6, 13) + stripe(16, 16, 16, 17, 20.5) + stripe(16, 16, 16, 36, 41)],
    solid: [0],
    paper: [1],
  },
  {
    id: "latch",
    name: "Latch",
    paths: [card(0, 0, 32, 32, 3), card(11, 4, 21, 22, 4), oval(16, 26.5, 1.6, 1.2)],
    paper: [0],
    solid: [1],
  },
  {
    // Drawn for a tall strip, about 1 : 5, so its rings are round on it.
    id: "lights",
    name: "Lights",
    paths: [card(0, 0, 32, 32, 2), [-2, -1, 0, 1, 2].map((k) => oval(16, 16 + k * 6.4, 11, 2.1)).join("")],
    paper: [0],
  },
  {
    // An ATM's buttons beside its screen. Drawn for a tall strip, about 1 : 4.
    id: "buttons",
    name: "Buttons",
    paths: [[0, 1, 2, 3].map((k) => card(0, k * 9, 32, k * 9 + 5, 2, 8)).join("")],
    solid: [0],
  },
  {
    id: "coin",
    name: "Coin",
    paths: [oval(16, 16, 16, 16), ...dollar(16, 16)],
    solid: [0],
    paper: [1, 2],
  },
  {
    id: "card-slot",
    name: "Card slot",
    paths: [card(0, 0, 32, 32, 2), box(0, 3, 32, 10) + card(4, 16, 28, 22, 3)],
    paper: [0],
    solid: [1],
  },
  {
    id: "keypad",
    name: "Keypad",
    paths: [card(0, 0, 32, 32, 2.5), KEYS],
    paper: [0],
    solid: [1],
  },
  {
    id: "handle",
    name: "Handle",
    paths: ["M12 4L20 4L20 28L12 28Z", "M16 9L16 17M14 13L18 13", "M14.5 22.5L17.5 22.5"],
  },
  {
    id: "browser",
    name: "Window",
    paths: [
      "M5 4L27 4C28.1 4 29 4.9 29 6L29 26C29 27.1 28.1 28 27 28L5 28C3.9 28 3 27.1 3 26L3 6C3 4.9 3.9 4 5 4Z",
      "M3 9.5L29 9.5",
      "M6 6.8L6.1 6.9M8.6 6.8L8.7 6.9M11.2 6.8L11.3 6.9",
      "M14 6.8L26 6.8",
    ],
  },
] as const;
