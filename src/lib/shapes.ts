// Shapes: plain geometry for a page, filled, outlined or both. Drawn for any width and height
// rather than scaled from a fixed drawing, so an outline keeps the width it was given however the
// shape is pulled. Every outline is centred on the origin, made of M, L, C and Z alone so the 3D
// view can lay it in perspective, as it does the stickers' lines.

/** A new shape's outline, in mm: as fine as the stickers' lines at their finest. */
export const SHAPE_LINE = 0.7;

/** The finest and the boldest outline a shape can have, in mm. */
export const SHAPE_LINE_MIN = 0.1;
export const SHAPE_LINE_MAX = 5;

/** An outline width as asked for, kept between the finest and the boldest, to a tenth of a mm. */
export const clampLine = (mm: number) => Math.round(Math.min(SHAPE_LINE_MAX, Math.max(SHAPE_LINE_MIN, mm)) * 100) / 100;

type Shape = {
  id: string;
  name: string;
  /** Height as a share of width when it is first put on a page. */
  aspect: number;
  /** The outline, for a shape w × h mm. */
  path: (w: number, h: number) => string;
};

const n = (v: number) => Math.round(v * 1000) / 1000;
/** A path from numbers and commands, rounded so it stays short. */
const d = (parts: (string | number)[]) => parts.map((p) => (typeof p === "number" ? n(p) : p)).join(" ");
/** A ring of points, closed. */
const ring = (points: [number, number][]) => d(points.flatMap(([x, y], i) => [i ? "L" : "M", x, y]).concat("Z"));
/** How far a quarter circle's handles reach, as a share of its radius. */
const K = 0.5523;

/**
 * Points drawn on any frame, stretched so their bounding box is w × h about the origin: shapes
 * whose drawing is not symmetric top to bottom (a star, a heart) still fill the box they are given.
 */
function fitted(points: [number, number][], w: number, h: number): [number, number][] {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return points.map(([x, y]) => [((x - x0) / (x1 - x0) - 0.5) * w, ((y - y0) / (y1 - y0) - 0.5) * h]);
}

/** A heart on a 2 × 1.85 frame: the start, then three cubic curves at a time. */
const HEART: [number, number][] = [
  [0, 0.9],
  [-0.35, 0.62], [-1, 0.2], [-1, -0.32],
  [-1, -0.72], [-0.66, -0.95], [-0.36, -0.95],
  [-0.16, -0.95], [-0.04, -0.84], [0, -0.68],
  [0.04, -0.84], [0.16, -0.95], [0.36, -0.95],
  [0.66, -0.95], [1, -0.72], [1, -0.32],
  [1, 0.2], [0.35, 0.62], [0, 0.9],
];

export const SHAPES = [
  {
    id: "square",
    name: "Square",
    aspect: 1,
    path: (w, h) => ring([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]),
  },
  {
    id: "rounded",
    name: "Rounded",
    aspect: 1,
    path: (w, h) => {
      const [a, b] = [w / 2, h / 2];
      const r = Math.min(w, h) * 0.2;
      const c = r * (1 - K);
      return d([
        "M", -a + r, -b, "L", a - r, -b, "C", a - c, -b, a, -b + c, a, -b + r,
        "L", a, b - r, "C", a, b - c, a - c, b, a - r, b,
        "L", -a + r, b, "C", -a + c, b, -a, b - c, -a, b - r,
        "L", -a, -b + r, "C", -a, -b + c, -a + c, -b, -a + r, -b, "Z",
      ]);
    },
  },
  {
    id: "circle",
    name: "Circle",
    aspect: 1,
    path: (w, h) => {
      const [a, b] = [w / 2, h / 2];
      return d([
        "M", 0, -b, "C", a * K, -b, a, -b * K, a, 0,
        "C", a, b * K, a * K, b, 0, b,
        "C", -a * K, b, -a, b * K, -a, 0,
        "C", -a, -b * K, -a * K, -b, 0, -b, "Z",
      ]);
    },
  },
  {
    id: "triangle",
    name: "Triangle",
    aspect: 0.87,
    path: (w, h) => ring([[0, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]),
  },
  {
    id: "diamond",
    name: "Diamond",
    aspect: 1.25,
    path: (w, h) => ring([[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]]),
  },
  {
    id: "hexagon",
    name: "Hexagon",
    aspect: 0.87,
    path: (w, h) => ring([[-w / 2, 0], [-w / 4, -h / 2], [w / 4, -h / 2], [w / 2, 0], [w / 4, h / 2], [-w / 4, h / 2]]),
  },
  {
    id: "star",
    name: "Star",
    aspect: 0.95,
    path: (w, h) => {
      const points = Array.from({ length: 10 }, (_, i): [number, number] => {
        const r = i % 2 ? 0.42 : 1;
        const t = (i * Math.PI) / 5;
        return [r * Math.sin(t), -r * Math.cos(t)];
      });
      return ring(fitted(points, w, h));
    },
  },
  {
    id: "heart",
    name: "Heart",
    aspect: 0.92,
    path: (w, h) => {
      const [start, ...curves] = fitted(HEART, w, h);
      const parts: (string | number)[] = ["M", ...start];
      for (let i = 0; i < curves.length; i += 3) parts.push("C", ...curves[i], ...curves[i + 1], ...curves[i + 2]);
      return d([...parts, "Z"]);
    },
  },
] as const satisfies readonly Shape[];

export type ShapeId = (typeof SHAPES)[number]["id"];

/** A shape by its id; unknown ids read as the first. */
export const shapeOf = (id: string): Shape => SHAPES.find((s) => s.id === id) ?? SHAPES[0];

export const isShape = (id: unknown): id is ShapeId => SHAPES.some((s) => s.id === id);
