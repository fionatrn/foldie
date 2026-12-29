// Shapes: plain geometry for a page, filled, outlined or both. Drawn for any width and height
// rather than scaled from a fixed drawing, so an outline keeps the width it was given however the
// shape is pulled. Every outline is centred on the origin, made of M, L, C and Z alone so the 3D
// view can lay it in perspective, as it does the stickers' lines.

/** The finest and the boldest outline a shape can have, in mm. */
export const SHAPE_LINE_MIN = 0.1;
export const SHAPE_LINE_MAX = 5;

/** How tall the box around a line is at least, in mm: enough to take hold of it. */
export const LINE_GRAB = 4;

/** The largest corner radius worth offering for a w × h shape, in mm: half its shorter side. */
export const maxRadius = (w: number, h: number) => Math.max(0.5, Math.round(Math.min(w, h) * 5) / 10);


type Shape = {
  id: string;
  name: string;
  /** Height as a share of width when it is first put on a page. */
  aspect: number;
  /** The outline, for a shape w × h mm, its corners rounded by `radius` mm where it has corners. */
  path: (w: number, h: number, radius?: number) => string;
  /** Has corners to round. */
  corners?: true;
  /** A line, not an outline: nothing inside to fill, pulled at its two ends alone. */
  open?: true;
};

const n = (v: number) => Math.round(v * 1000) / 1000;
/** A path from numbers and commands, rounded so it stays short. */
const d = (parts: (string | number)[]) => parts.map((p) => (typeof p === "number" ? n(p) : p)).join(" ");
/** How far a quarter circle's handles reach, as a share of its radius. */
const K = 0.5523;

type Pt = [number, number];

/**
 * A ring of points, closed, its corners rounded by `radius` mm: each corner cut back along both its
 * edges as far as an arc of that radius needs (never past half an edge, so a large radius rounds as
 * far as the corner allows), and the cut bridged by a curve that leaves along each edge.
 */
export function roundedRing(points: Pt[], radius = 0) {
  if (radius <= 0) return d(points.flatMap(([x, y], i) => [i ? "L" : "M", x, y]).concat("Z"));
  const len = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const toward = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const corners = points.map((v, i) => {
    const prev = points[(i + points.length - 1) % points.length];
    const next = points[(i + 1) % points.length];
    const [a, b] = [len(v, prev), len(v, next)];
    // The corner's inside angle, and how far along each edge an arc of `radius` touches it.
    const cos = ((prev[0] - v[0]) * (next[0] - v[0]) + (prev[1] - v[1]) * (next[1] - v[1])) / (a * b);
    const angle = Math.acos(Math.max(-1, Math.min(1, cos)));
    const cut = Math.min(radius / Math.tan(angle / 2), a / 2, b / 2);
    // A circle's handles for the turn the arc makes: K for a right angle, longer for sharper ones.
    const turn = Math.PI - angle;
    const k = ((4 / 3) * Math.tan(turn / 4)) / Math.max(1e-6, Math.tan(turn / 2));
    return { v, from: toward(v, prev, cut / a), to: toward(v, next, cut / b), k };
  });
  const parts: (string | number)[] = ["M", ...corners[0].to];
  for (let i = 1; i <= corners.length; i++) {
    const { v, from, to, k } = corners[i % corners.length];
    parts.push("L", ...from, "C", ...toward(from, v, k), ...toward(to, v, k), ...to);
  }
  return d([...parts, "Z"]);
}

/**
 * Points drawn on any frame, stretched so their bounding box is w × h about the origin: shapes
 * whose drawing is not symmetric top to bottom (a star, a heart) still fill the box they are given.
 */
function fitted(points: Pt[], w: number, h: number): Pt[] {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return points.map(([x, y]) => [((x - x0) / (x1 - x0) - 0.5) * w, ((y - y0) / (y1 - y0) - 0.5) * h]);
}

/** A heart on a 2 × 1.85 frame: the start, then cubic curves, three points each. Its dip is an open V, so a bold outline does not clog it. */
const HEART: Pt[] = [
  [0, 0.9],
  [-0.35, 0.62], [-1, 0.2], [-1, -0.38],
  [-1, -0.7], [-0.78, -0.95], [-0.5, -0.95],
  [-0.27, -0.95], [-0.1, -0.82], [0, -0.6],
  [0.1, -0.82], [0.27, -0.95], [0.5, -0.95],
  [0.78, -0.95], [1, -0.7], [1, -0.38],
  [1, 0.2], [0.35, 0.62], [0, 0.9],
];

export const SHAPES = [
  {
    id: "square",
    name: "Square",
    aspect: 1,
    corners: true,
    path: (w, h, r) => roundedRing([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r),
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
    corners: true,
    path: (w, h, r) => roundedRing([[0, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], r),
  },
  {
    id: "diamond",
    name: "Diamond",
    aspect: 1.25,
    corners: true,
    path: (w, h, r) => roundedRing([[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]], r),
  },
  {
    id: "hexagon",
    name: "Hexagon",
    aspect: 0.87,
    corners: true,
    path: (w, h, r) => roundedRing([[-w / 2, 0], [-w / 4, -h / 2], [w / 4, -h / 2], [w / 2, 0], [w / 4, h / 2], [-w / 4, h / 2]], r),
  },
  {
    id: "star",
    name: "Star",
    aspect: 0.95,
    corners: true,
    path: (w, h, r) => {
      const points = Array.from({ length: 10 }, (_, i): Pt => {
        const radius = i % 2 ? 0.42 : 1;
        const t = (i * Math.PI) / 5;
        return [radius * Math.sin(t), -radius * Math.cos(t)];
      });
      return roundedRing(fitted(points, w, h), r);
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
  {
    id: "line",
    name: "Line",
    aspect: 0,
    open: true,
    path: (w) => d(["M", -w / 2, 0, "L", w / 2, 0]),
  },
] as const satisfies readonly Shape[];

export type ShapeId = (typeof SHAPES)[number]["id"];

/** A shape by its id; unknown ids read as the first. */
export const shapeOf = (id: string): Shape => SHAPES.find((s) => s.id === id) ?? SHAPES[0];

export const isShape = (id: unknown): id is ShapeId => SHAPES.some((s) => s.id === id);
