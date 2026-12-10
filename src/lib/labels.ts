// Text stickers: label shapes with words inside. Drawn for any width and height rather than
// stretched from a fixed drawing, so corners stay round, scallops stay round and the line
// keeps one width however the label is pulled. Every shape is centred on the origin.

type Box = { x: number; y: number; w: number; h: number };

export type LabelId = "tag" | "scallop" | "oval" | "banner" | "bubble" | "ticket";

type Label = {
  id: LabelId;
  name: string;
  /** Height as a share of width when it is first put on a page. */
  aspect: number;
  /** The outline, for a label w × h mm. */
  path: (w: number, h: number) => string;
  /** Where the words go inside it: a box, its middle off the label's middle by (x, y). */
  inner: (w: number, h: number) => Box;
};

const n = (v: number) => Math.round(v * 1000) / 1000;
/** A path from numbers and commands, rounded so it stays short. */
const d = (parts: (string | number)[]) => parts.map((p) => (typeof p === "number" ? n(p) : p)).join(" ");
const round = (w: number, h: number) => Math.min(w, h) * 0.16;

export const LABELS: readonly Label[] = [
  {
    id: "tag",
    name: "Tag",
    aspect: 0.45,
    path: (w, h) => {
      const [a, b] = [w / 2, h / 2];
      const p = Math.min(h * 0.45, w * 0.3);
      const r = round(w, h);
      const hole = Math.min(w, h) * 0.08;
      const hx = -a + p * 0.8;
      return d([
        "M", -a + p, -b, "H", a - r, "Q", a, -b, a, -b + r, "V", b - r, "Q", a, b, a - r, b, "H", -a + p, "L", -a, 0, "Z",
        "M", hx - hole, 0, "A", hole, hole, 0, 1, 0, hx + hole, 0, "A", hole, hole, 0, 1, 0, hx - hole, 0, "Z",
      ]);
    },
    inner: (w, h) => {
      const p = Math.min(h * 0.45, w * 0.3);
      const left = -w / 2 + p * 1.15;
      const right = w / 2 - round(w, h) * 0.6;
      return { x: (left + right) / 2, y: 0, w: right - left, h: h * 0.62 };
    },
  },
  {
    id: "scallop",
    name: "Scallop",
    aspect: 0.55,
    path: (w, h) => {
      const bump = Math.min(w, h) * 0.12;
      // The scallops' tips reach the box's edge.
      const [a, b] = [w / 2 - bump, h / 2 - bump];
      const across = Math.max(3, Math.round((2 * a) / (bump * 2.2)));
      const down = Math.max(2, Math.round((2 * b) / (bump * 2.2)));
      const parts: (string | number)[] = ["M", -a, -b];
      const side = (count: number, from: [number, number], to: [number, number], out: [number, number]) => {
        for (let i = 1; i <= count; i++) {
          const t0 = (i - 1) / count;
          const t1 = i / count;
          const mid = (t0 + t1) / 2;
          const cx = from[0] + (to[0] - from[0]) * mid + out[0] * bump * 2;
          const cy = from[1] + (to[1] - from[1]) * mid + out[1] * bump * 2;
          parts.push("Q", cx, cy, from[0] + (to[0] - from[0]) * t1, from[1] + (to[1] - from[1]) * t1);
        }
      };
      side(across, [-a, -b], [a, -b], [0, -1]);
      side(down, [a, -b], [a, b], [1, 0]);
      side(across, [a, b], [-a, b], [0, 1]);
      side(down, [-a, b], [-a, -b], [-1, 0]);
      parts.push("Z");
      return d(parts);
    },
    inner: (w, h) => ({ x: 0, y: 0, w: w * 0.78, h: h * 0.66 }),
  },
  {
    id: "oval",
    name: "Oval",
    aspect: 0.6,
    path: (w, h) => d(["M", -w / 2, 0, "A", w / 2, h / 2, 0, 1, 0, w / 2, 0, "A", w / 2, h / 2, 0, 1, 0, -w / 2, 0, "Z"]),
    inner: (w, h) => ({ x: 0, y: 0, w: w * 0.68, h: h * 0.58 }),
  },
  {
    id: "banner",
    name: "Banner",
    aspect: 0.36,
    path: (w, h) => {
      const [a, b] = [w / 2, h / 2];
      const f = Math.min(h * 0.4, w * 0.16);
      return d(["M", -a, -b, "H", a, "L", a - f, 0, "L", a, b, "H", -a, "L", -a + f, 0, "Z"]);
    },
    inner: (w, h) => {
      const f = Math.min(h * 0.4, w * 0.16);
      return { x: 0, y: 0, w: w - f * 2.6, h: h * 0.64 };
    },
  },
  {
    id: "bubble",
    name: "Bubble",
    aspect: 0.62,
    path: (w, h) => {
      const [a, b] = [w / 2, h / 2];
      const t = h * 0.2;
      const r = round(w, h - t);
      const y1 = b - t;
      return d([
        "M", -a + r, -b, "H", a - r, "Q", a, -b, a, -b + r, "V", y1 - r, "Q", a, y1, a - r, y1,
        "H", -a * 0.2, "L", -a * 0.6, b, "L", -a * 0.5, y1,
        "H", -a + r, "Q", -a, y1, -a, y1 - r, "V", -b + r, "Q", -a, -b, -a + r, -b, "Z",
      ]);
    },
    inner: (w, h) => {
      const t = h * 0.2;
      return { x: 0, y: -t / 2, w: w * 0.84, h: (h - t) * 0.68 };
    },
  },
  {
    id: "ticket",
    name: "Ticket",
    aspect: 0.45,
    path: (w, h) => {
      const [a, b] = [w / 2, h / 2];
      const k = Math.min(h * 0.18, w * 0.12);
      return d(["M", -a, -b, "H", a, "V", -k, "A", k, k, 0, 0, 0, a, k, "V", b, "H", -a, "V", k, "A", k, k, 0, 0, 0, -a, -k, "Z"]);
    },
    inner: (w, h) => {
      const k = Math.min(h * 0.18, w * 0.12);
      return { x: 0, y: 0, w: w - k * 2.8, h: h * 0.68 };
    },
  },
];

/** The label by its id; unknown ids read as the first. */
export const labelOf = (id: string) => LABELS.find((l) => l.id === id) ?? LABELS[0];

export const isLabel = (id: unknown): id is LabelId => LABELS.some((l) => l.id === id);
