// Geometry for folding nets (dielines).
// A net is a set of flat polygon faces in millimetres. Faces that share an
// edge are joined by a fold; every other edge is cut, or carries a glue tab.
// Each face folds about the edge it shares with its parent by `fold` degrees,
// which is enough to compute the finished 3D object from the flat net.

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export type Face = {
  id: string;
  name: string;
  /** Polygon corners in mm, clockwise on screen. Edge i runs points[i] → points[i+1]. */
  points: Vec2[];
  /** Degrees to turn the artwork so it stands upright once folded. */
  upright?: number;
  /** Degrees this face folds away from its parent. Default 90. */
  fold?: number;
};

export type Tab = { face: string; edge: number };

export type NetTemplate = {
  slug: string;
  name: string;
  blurb: string;
  /** The face that stays put while the rest folds around it (usually the bottom). */
  root: string;
  faces: Face[];
  tabs: Tab[];
};

export type EdgeRef = { face: string; edge: number; a: Vec2; b: Vec2 };
export type EdgeInfo = EdgeRef & { kind: "cut" | "fold" | "tab"; other?: EdgeRef };

const key = (p: Vec2) => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;
const edgeKey = (a: Vec2, b: Vec2) => [key(a), key(b)].sort().join("|");

export function faceEdges(face: Face): EdgeRef[] {
  return face.points.map((a, i) => ({
    face: face.id,
    edge: i,
    a,
    b: face.points[(i + 1) % face.points.length],
  }));
}

/** Classify every edge of the net as fold, cut or glue tab. Shared edges are listed once. */
export function classifyEdges(net: Pick<NetTemplate, "faces" | "tabs">): EdgeInfo[] {
  const byKey = new Map<string, EdgeRef[]>();
  for (const f of net.faces) {
    for (const e of faceEdges(f)) {
      const k = edgeKey(e.a, e.b);
      byKey.set(k, [...(byKey.get(k) ?? []), e]);
    }
  }
  const tabSet = new Set(net.tabs.map((t) => `${t.face}:${t.edge}`));
  const out: EdgeInfo[] = [];
  for (const refs of byKey.values()) {
    if (refs.length >= 2) out.push({ ...refs[0], kind: "fold", other: refs[1] });
    else {
      const e = refs[0];
      out.push({ ...e, kind: tabSet.has(`${e.face}:${e.edge}`) ? "tab" : "cut" });
    }
  }
  return out;
}

export function centroid(points: Vec2[]): Vec2 {
  let x = 0;
  let y = 0;
  for (const p of points) {
    x += p[0];
    y += p[1];
  }
  return [x / points.length, y / points.length];
}

export function bounds(points: Vec2[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

/**
 * The upright frame a face's artwork is drawn in: origin at the face's middle,
 * turned by `face.upright`, so "up" is up once the net is folded.
 * `w` × `h` is the face's size in that frame (mm).
 */
export function artFrame(face: Face) {
  const b = bounds(face.points);
  const [cx, cy] = face.points.length === 3 ? centroid(face.points) : [b.minX + b.w / 2, b.minY + b.h / 2];
  const rot = face.upright ?? 0;
  const sideways = Math.abs(rot % 180) === 90;
  return { cx, cy, rot, w: sideways ? b.h : b.w, h: sideways ? b.w : b.h };
}

/** Trapezoid glue tab that sits outside `face` along edge a→b. */
export function tabPolygon(face: Face, a: Vec2, b: Vec2, depth = 8): Vec2[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const e: Vec2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  let n: Vec2 = [-e[1], e[0]];
  const c = centroid(face.points);
  const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if ((c[0] - mid[0]) * n[0] + (c[1] - mid[1]) * n[1] > 0) n = [-n[0], -n[1]];
  const d = Math.min(depth, len * 0.35);
  const inset = Math.min(d, len * 0.25);
  return [
    a,
    b,
    [b[0] + n[0] * d - e[0] * inset, b[1] + n[1] * d - e[1] * inset],
    [a[0] + n[0] * d + e[0] * inset, a[1] + n[1] * d + e[1] * inset],
  ];
}

/**
 * A tab's outline without its base: the base is the fold line, drawn dashed on
 * its own, and a solid stroke under the dashes would make that fold look heavier.
 */
export function tabSides(tab: Vec2[]): Vec2[] {
  const [a, b, ...rest] = tab;
  return [b, ...rest, a];
}

export function netBounds(net: Pick<NetTemplate, "faces" | "tabs">) {
  const pts: Vec2[] = [];
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  for (const f of net.faces) pts.push(...f.points);
  for (const e of classifyEdges(net)) {
    if (e.kind === "tab") pts.push(...tabPolygon(faces.get(e.face)!, e.a, e.b));
  }
  return bounds(pts);
}

// ---------------------------------------------------------------------------
// Folding. Matrices are 3×4 row-major affine transforms.

export type Mat = number[];
const IDENTITY: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

export function mul(a: Mat, b: Mat): Mat {
  const r = new Array<number>(12);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 4; j++) {
      r[i * 4 + j] =
        a[i * 4] * b[j] + a[i * 4 + 1] * b[4 + j] + a[i * 4 + 2] * b[8 + j] + (j === 3 ? a[i * 4 + 3] : 0);
    }
  }
  return r;
}

export function apply(m: Mat, p: Vec3): Vec3 {
  return [
    m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3],
    m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7],
    m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11],
  ];
}

/** Rotation by `th` about the in-plane line through p with unit direction u. */
function hinge(p: Vec2, u: Vec2, th: number): Mat {
  const c = Math.cos(th);
  const s = Math.sin(th);
  const t = 1 - c;
  const [x, y] = u;
  const r = [t * x * x + c, t * x * y, s * y, t * x * y, t * y * y + c, -s * x, -s * y, s * x, c];
  return [
    r[0], r[1], r[2], p[0] - (r[0] * p[0] + r[1] * p[1]),
    r[3], r[4], r[5], p[1] - (r[3] * p[0] + r[4] * p[1]),
    r[6], r[7], r[8], -(r[6] * p[0] + r[7] * p[1]),
  ];
}

export type FoldTree = Map<string, { parent: string; a: Vec2; b: Vec2 } | null>;

/** Breadth-first spanning tree over shared edges, starting at the root face. */
export function foldTree(net: Pick<NetTemplate, "faces" | "tabs" | "root">): FoldTree {
  const folds = classifyEdges(net).filter((e) => e.kind === "fold");
  const tree: FoldTree = new Map();
  if (!net.faces.some((f) => f.id === net.root)) return tree;
  tree.set(net.root, null);
  const queue = [net.root];
  while (queue.length) {
    const id = queue.shift()!;
    for (const e of folds) {
      const other = e.face === id ? e.other! : e.other!.face === id ? e : null;
      if (!other || tree.has(other.face)) continue;
      tree.set(other.face, { parent: id, a: e.a, b: e.b });
      queue.push(other.face);
    }
  }
  return tree;
}

/**
 * World transform of every face with folds at `progress` (0 = flat, 1 = folded).
 * Printed side faces +z when flat; faces fold away from the viewer (−z), so the
 * print ends up outside.
 */
export function foldTransforms(net: NetTemplate, progress: number): Map<string, Mat> {
  const tree = foldTree(net);
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const out = new Map<string, Mat>();
  const visit = (id: string): Mat => {
    const cached = out.get(id);
    if (cached) return cached;
    const link = tree.get(id);
    if (!link) {
      out.set(id, IDENTITY);
      return IDENTITY;
    }
    const parent = visit(link.parent);
    const face = faces.get(id)!;
    const len = Math.hypot(link.b[0] - link.a[0], link.b[1] - link.a[1]);
    const u: Vec2 = [(link.b[0] - link.a[0]) / len, (link.b[1] - link.a[1]) / len];
    const c = centroid(face.points);
    const cross = u[0] * (c[1] - link.a[1]) - u[1] * (c[0] - link.a[0]);
    const sign = cross > 0 ? -1 : 1;
    const th = (sign * (face.fold ?? 90) * progress * Math.PI) / 180;
    const m = mul(parent, hinge(link.a, u, th));
    out.set(id, m);
    return m;
  };
  for (const f of net.faces) visit(f.id);
  return out;
}

/** Camera: root face becomes the floor, then yaw around the vertical and tilt to look down. */
export function camera(yawDeg: number, pitchDeg: number): Mat {
  const f = (yawDeg * Math.PI) / 180;
  const p = (pitchDeg * Math.PI) / 180;
  const cf = Math.cos(f);
  const sf = Math.sin(f);
  const cp = Math.cos(p);
  const sp = Math.sin(p);
  // rows: screen x, screen up, towards viewer
  return [cf, sf, 0, 0, -sp * sf, sp * cf, -cp, 0, cp * sf, -cp * cf, -sp, 0];
}
