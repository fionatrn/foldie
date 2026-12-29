// Geometry for folding nets (dielines).
// A net is a set of flat polygon faces in millimetres. Faces that share an
// edge are joined by a fold; every other edge is cut, or carries a glue tab.
// Each face folds about the edge it shares with its parent by `fold` degrees,
// which is enough to compute the finished 3D object from the flat net.

import type { EdgeShape } from "./edges";
import type { InnerLine } from "./lines";
import type { HalfMoon } from "./moons";
import { snapOutline, type SnapPart } from "./snapLock";
import type { Window } from "./windows";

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
  /** The radius (mm) each corner is cut with, by corner as in `points`; 0 sharp. Left out, every corner is sharp. */
  round?: number[];
  /** Where a face that shares no whole edge with another hangs off one: its parent and the line it folds about. */
  hinge?: { parent: string; a: Vec2; b: Vec2 };
  /** Folded, how many layers out it lies among sides in one plane with it (see `liftLayers`). */
  layer?: number;
  /** It shows beside the closed shape (a lid left open, a card on the table), and doesn't count for the shape's size. */
  aside?: true;
  /** On the folded shape only: the page this side is a stretch of (see `PieceInfo.bent`). That page's art shows on it, cut to its outline. */
  page?: Face;
};

/**
 * What an outer edge carries: a glue tab, a tuck flap (a tongue that tucks into the box), a dust flap (under a tuck flap)
 * or a lock tab (a small tab in the middle of the edge that goes through a slot in another page). A half-moon lock ("moon")
 * is no flap at all: its edge stays cut, a slit just inside it (see `halfMoonLock`). A snap-lock flap ("snap") is one of the
 * four that close an end of a box together (see `closureTabs`).
 */
export type FlapKind = "glue" | "tuck" | "dust" | "lock" | "wall" | "moon" | "snap";

/** `part`: which of a snap-lock's four flaps it is, `across` mm the opening's size away from its edge. */
/** A flap on an outer edge of a page: a glue tab unless `kind` says otherwise, `depth` mm deep where not its own size. */
/** `lock`: a double wall's far edge carries lock nubs. */
/** `shape`: a tuck or dust flap cut square (an ear, as wide as its edge all the way out) or tapered (both sides slanting in alike). */
export type Tab = { face: string; edge: number; kind?: FlapKind; depth?: number; mirror?: boolean; lock?: boolean; shape?: FlapShape; part?: SnapPart; /** Of a tapered flap: how far (mm) its sides come in by its tip, at its edge's start and end; left out, both alike. */ taper?: [number, number]; /** Of a half-moon lock: the widest (mm) its half-moon may be. */ across?: number; /** Of a tuck or dust flap that is shown open: how far (degrees) it folds; left out, all the way in. */ fold?: number };

/** Shapes a tuck or dust flap can be cut in besides its own. */
export type FlapShape = "square" | "taper";

/** A cut inside a page, from a to b on the flat net, where another page passes through it once folded. */
export type Slot = { face: string; a: Vec2; b: Vec2; /** Cut as a narrow rectangle this wide (mm), not a single line: a lock tab's slot. */ width?: number };

/**
 * Where a piece of its own is glued once folded: its point `from` (flat net, mm; left out, the middle of its root page) put on
 * point `at` of page `face`, turned `turn`° in that page's plane. `stand`: it stands on the page (a box glued down by its base),
 * else it lies on it (a card glued flat). `tilt`: it leans out of the page that far, about the line across it through `from`.
 * `lift`: how far (mm) it is off the page's printed side; below 0, behind it. Left out, a hair.
 */
export type Mount = { face: string; at: Vec2; from?: Vec2; turn?: number; stand?: boolean; tilt?: number; lift?: number };

/** A piece cut out on its own: named by its root page (the one the rest of it folds around), and where it is glued, if anywhere. */
export type PieceInfo = {
  root: string;
  name?: string;
  on?: Mount;
  /** Where it was put in the editor when not glued anywhere: its root page's transform from the flat net; left out, where it lies. */
  pose?: Mat;
  /** It has no base: folded, its root page stands up from this line on the flat net, as if one folded there. */
  stands?: [Vec2, Vec2];
  /** Shown only while the net lies flat (and printed): folded, it would just lie loose about the shape. */
  flatOnly?: boolean;
  /**
   * How a piece of one page shows once the net folds, where it bends without being creased, or is partly out of sight: the
   * stretches of that page to see, each on from the one before. The first is glued on as the piece is (`on`).
   */
  bent?: Omit<Face, "page">[];
};

/** How far (degrees) a folded shape is turned when first shown, so its front and a side are seen. */
export const REST_YAW = -32;
/** And how far (degrees) from above it is seen. */
export const REST_PITCH = 24;

export type NetTemplate = {
  slug: string;
  name: string;
  blurb: string;
  /** The face that stays put while the rest folds around it (usually the bottom). */
  root: string;
  /** How far (degrees) the folded shape is turned when first shown; left out, `REST_YAW`. */
  yaw?: number;
  /** How far (degrees) it is seen from above then; left out, `REST_PITCH`. */
  pitch?: number;
  /** Made to be a size of its own, as playing cards are: it prints at that at first, not as large as it goes on the paper. */
  trueSize?: true;
  faces: Face[];
  tabs: Tab[];
  /** Cuts inside pages, drawn dashed: where pages pass through each other once folded. */
  slots?: Slot[];
  /** Shapes cut out of pages, so the inside shows once folded. */
  windows?: Window[];
  /** Lines inside pages: slits, perforations and half cuts. */
  lines?: InnerLine[];
  /** Cut edges given a shape: rounded corners, notches, thumb notches, waves. */
  profiles?: EdgeShape[];
  /** Slots cut for lock tabs, where each comes to rest once folded: cut solid, as slits are. */
  locks?: Slot[];
  /** Half-moons cut for half-moon locks, each on the page beneath; the slits they go through are among `locks`. */
  moons?: HalfMoon[];
  /** Pieces cut out on their own, beside the one with the root: their names, and where each is glued once folded. */
  pieces?: PieceInfo[];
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
  // A half-moon lock's edge carries no flap: it stays cut.
  const tabSet = new Set(net.tabs.filter((t) => t.kind !== "moon").map((t) => `${t.face}:${t.edge}`));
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
  if (rot % 90 !== 0 && face.points.length !== 3) {
    // Turned at a slant: measured along its own turned sides, its middle the middle of those.
    const t = (rot * Math.PI) / 180;
    const [ux, uy, vx, vy] = [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t)];
    const s = face.points.map(([x, y]) => x * ux + y * uy);
    const r = face.points.map(([x, y]) => x * vx + y * vy);
    const [s0, s1, r0, r1] = [Math.min(...s), Math.max(...s), Math.min(...r), Math.max(...r)];
    const [ms, mr] = [(s0 + s1) / 2, (r0 + r1) / 2];
    return { cx: ms * ux + mr * vx, cy: ms * uy + mr * vy, rot, w: s1 - s0, h: r1 - r0 };
  }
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

/** How far (mm) a tuck flap's shoulders step in, just off its fold. */
export const SHOULDER = 1.5;

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** How deep (mm) a flap of its kind stands off an edge `len` mm long, where it is not given a depth of its own. */
export function flapDepth(tab: Tab, len: number, height?: number): number {
  if (tab.depth) return tab.depth;
  if (tab.kind === "wall") return height ?? len * 0.6;
  if (tab.kind === "tuck") return clamp(len * 0.3, 8, 20);
  if (tab.kind === "dust") return clamp(len * 0.7, 6, 60);
  if (tab.kind === "lock") return clamp(len * 0.05, 2, 4);
  return Math.min(8, len * 0.35);
}

/** How far (mm) a double wall is drawn in at each end of its far edge. */
export const WALL_INSET = 1;

/** How high `face` stands off its edge a→b: the farthest any corner of it lies from that edge. */
export function pageHeight(face: Face, a: Vec2, b: Vec2): number {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return Math.max(...face.points.map((p) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / len));
}

/**
 * Where along an edge `len` mm long a lock tab's nubs sit, each from–to: two, at three and seven tenths of the edge, as on
 * the heart tray box; one in the middle of an edge shorter than 40 mm.
 */
export function lockSpans(len: number): [number, number][] {
  const w = Math.min(len * 0.22, 20);
  return (len >= 40 ? [0.3, 0.7] : [0.5]).map((k) => [len * k - w / 2, len * k + w / 2]);
}

/** An edge `len` mm long carrying `tab`, as cut and folded stretches from–to: a lock tab's edge folds along its nubs only. */
export function edgeParts(tab: Tab, len: number): { from: number; to: number; fold: boolean }[] {
  if (tab.kind !== "lock") return [{ from: 0, to: len, fold: true }];
  const out: { from: number; to: number; fold: boolean }[] = [];
  let at = 0;
  for (const [from, to] of lockSpans(len)) {
    out.push({ from: at, to: from, fold: false }, { from, to, fold: true });
    at = to;
  }
  out.push({ from: at, to: len, fold: false });
  return out;
}

/** The corners at `at` of `poly` rounded off with radius `r`, each as a curve. */
export function roundCorners(poly: Vec2[], at: number[], r: number): Vec2[] {
  const n = poly.length;
  const STEPS = 8;
  return poly.flatMap((p, i) => {
    if (!at.includes(i)) return [p];
    const [prev, next] = [poly[(i - 1 + n) % n], poly[(i + 1) % n]];
    const toward = (q: Vec2): Vec2 => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const k = Math.min(r, l / 2) / l;
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const [p0, p2] = [toward(prev), toward(next)];
    return Array.from({ length: STEPS + 1 }, (_, s) => {
      const t = s / STEPS;
      const [u, v, w] = [(1 - t) * (1 - t), 2 * (1 - t) * t, t * t];
      return [u * p0[0] + v * p[0] + w * p2[0], u * p0[1] + v * p[1] + w * p2[1]] as Vec2;
    });
  });
}

/**
 * The flap `tab` along edge a→b of `face`, outside the page, its base the edge: a glue tab's trapezoid; a tuck flap's
 * tongue, as wide as the edge, its tip's corners well rounded; or a dust flap, narrowing towards its rounded tip.
 */
export function flapPolygon(face: Face, tab: Tab, a: Vec2, b: Vec2): Vec2[] {
  const kind = tab.kind ?? "glue";
  if (kind === "glue") return tabPolygon(face, a, b, tab.depth ?? 8);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const e: Vec2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  let n: Vec2 = [-e[1], e[0]];
  const c = centroid(face.points);
  const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if ((c[0] - mid[0]) * n[0] + (c[1] - mid[1]) * n[1] > 0) n = [-n[0], -n[1]];
  const d = flapDepth(tab, len, pageHeight(face, a, b));
  const at = (s: number, h: number): Vec2 => [a[0] + e[0] * s + n[0] * h, a[1] + e[1] * s + n[1] * h];
  if (kind === "lock") return flapPolygons(face, tab, a, b)[0];
  if (kind === "wall") {
    // Folded back down the inside of its page: drawn in at the far end, clear of the walls beside it; lock nubs past its far edge.
    const inset = Math.min(WALL_INSET, len * 0.05);
    const h = clamp(len * 0.05, 2, 4);
    const nubs = tab.lock
      ? lockSpans(len)
          .reverse()
          .flatMap(([from, to]) => {
            const k = Math.min(h, (to - from) / 3);
            return [at(to, d), at(to - k, d + k), at(from + k, d + k), at(from, d)];
          })
      : [];
    return [a, b, at(len - inset, d), ...nubs, at(inset, d)];
  }
  if (kind === "snap") return [a, b, ...snapOutline(tab.part ?? "side", len, tab.across ?? len, tab.mirror).slice(1, -1).map(([s, h]) => at(s, h))];
  if (tab.shape === "square") return roundCorners([a, b, at(len, d), at(0, d)], [2, 3], Math.min(d * 0.15, len * 0.1, 2));
  if (tab.shape === "taper") {
    const even = Math.min(d * 0.6, len * 0.2);
    const [from, to] = tab.taper ?? [even, even];
    return roundCorners([a, b, at(len - to, d), at(from, d)], [2, 3], Math.min(d * 0.3, (len - from - to) * 0.3));
  }
  if (kind === "tuck") {
    // Shoulders: just off the fold the tongue steps in a little each side, and catches once tucked in.
    const sh = Math.min(SHOULDER, len * 0.05, d * 0.2);
    const tongue: Vec2[] = [a, b, at(len, sh), at(len - sh, sh), at(len - sh, d), at(sh, d), at(sh, sh), at(0, sh)];
    return roundCorners(tongue, [4, 5], Math.min(d * 0.6, (len - sh * 2) * 0.3));
  }
  // A dust flap as on a carton: square to the edge at its end b, slanting in from its end a (mirrored, the other way), its tip rounded.
  const r = Math.min(d * 0.2, len * 0.1, 4);
  if (tab.mirror) return roundCorners([a, b, at(len, d * 0.2), at(len * 0.65, d), at(0, d)], [3, 4], r);
  return roundCorners([a, b, at(len, d), at(len * 0.35, d), at(0, d * 0.2)], [2, 3], r);
}

/**
 * Every piece of the flap `tab` along edge a→b of `face`: its one polygon (see `flapPolygon`), or a lock tab's nubs, each
 * a trapezoid off the edge, its shoulders slanting in at 45° to a narrower tip, as on the heart tray box.
 */
export function flapPolygons(face: Face, tab: Tab, a: Vec2, b: Vec2): Vec2[][] {
  if (tab.kind !== "lock") return [flapPolygon(face, tab, a, b)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const e: Vec2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
  let n: Vec2 = [-e[1], e[0]];
  const c = centroid(face.points);
  const mid: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  if ((c[0] - mid[0]) * n[0] + (c[1] - mid[1]) * n[1] > 0) n = [-n[0], -n[1]];
  const at = (s: number, h: number): Vec2 => [a[0] + e[0] * s + n[0] * h, a[1] + e[1] * s + n[1] * h];
  return lockSpans(len).map(([from, to]) => {
    const h = Math.min(flapDepth(tab, len), (to - from) / 3);
    return [at(from, 0), at(to, 0), at(to - h, h), at(from + h, h)];
  });
}

/**
 * A tab's outline without its base: the base is the fold line, drawn dashed on
 * its own, and a solid stroke under the dashes would make that fold look heavier.
 */
export function tabSides(tab: Vec2[]): Vec2[] {
  const [a, b, ...rest] = tab;
  return [b, ...rest, a];
}

/** The tab on edge `e`, as the net lists it. */
export function tabOf(net: Pick<NetTemplate, "tabs">, e: { face: string; edge: number }): Tab {
  return net.tabs.find((t) => t.face === e.face && t.edge === e.edge) ?? { face: e.face, edge: e.edge };
}

export function netBounds(net: Pick<NetTemplate, "faces" | "tabs">) {
  const pts: Vec2[] = [];
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  for (const f of net.faces) pts.push(...f.points);
  for (const e of classifyEdges(net)) {
    if (e.kind === "tab") pts.push(...flapPolygons(faces.get(e.face)!, tabOf(net, e), e.a, e.b).flat());
  }
  return bounds(pts);
}

// ---------------------------------------------------------------------------
// Folding. Matrices are 3×4 row-major affine transforms.

export type Mat = number[];
export const IDENTITY: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

/** A move by `by` mm, without turning. */
export const translation = (by: Vec3): Mat => [1, 0, 0, by[0], 0, 1, 0, by[1], 0, 0, 1, by[2]];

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
export function foldTree(net: Pick<NetTemplate, "faces" | "tabs" | "root" | "pieces">): FoldTree {
  const folds = classifyEdges(net).filter((e) => e.kind === "fold");
  const tree: FoldTree = new Map();
  if (!net.faces.some((f) => f.id === net.root)) return tree;
  // Each piece from its own root: the net's root first, then the roots it names, then the first page of any piece left.
  const roots = [net.root, ...(net.pieces ?? []).map((p) => p.root), ...net.faces.map((f) => f.id)];
  for (const root of roots) {
    if (tree.has(root) || !net.faces.some((f) => f.id === root)) continue;
    tree.set(root, null);
    grow(root);
  }
  return tree;

  function grow(root: string) {
    const queue = [root];
    while (queue.length) {
      const id = queue.shift()!;
      for (const f of net.faces) {
        if (f.hinge?.parent !== id || tree.has(f.id)) continue;
        tree.set(f.id, { parent: id, a: f.hinge.a, b: f.hinge.b });
        queue.push(f.id);
      }
      for (const e of folds) {
        const other = e.face === id ? e.other! : e.other!.face === id ? e : null;
        if (!other || tree.has(other.face)) continue;
        tree.set(other.face, { parent: id, a: e.a, b: e.b });
        queue.push(other.face);
      }
    }
  }
}

/**
 * World transform of every face with folds at `progress` (0 = flat, 1 = folded).
 * Printed side faces +z when flat; faces fold away from the viewer (−z), so the
 * print ends up outside.
 */
export function foldTransforms(net: Pick<NetTemplate, "faces" | "tabs" | "root" | "pieces">, progress: number): Map<string, Mat> {
  const tree = foldTree(net);
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const out = new Map<string, Mat>();
  const visit = (id: string): Mat => {
    const cached = out.get(id);
    if (cached) return cached;
    const link = tree.get(id);
    const stands = !link && net.pieces?.find((p) => p.root === id)?.stands;
    if (!link && !stands) {
      // A piece's root: where it is glued, on the page it is glued to, or where it lies on the flat net.
      const on = net.pieces?.find((p) => p.root === id)?.on;
      const m = on && faces.has(on.face) && on.face !== id ? mul(visit(on.face), mountOf(faces.get(id)!, on)) : IDENTITY;
      out.set(id, m);
      return m;
    }
    const parent = link ? visit(link.parent) : IDENTITY;
    const face = faces.get(id)!;
    const [a, b] = link ? [link.a, link.b] : (stands as [Vec2, Vec2]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const u: Vec2 = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const c = centroid(face.points);
    const cross = u[0] * (c[1] - a[1]) - u[1] * (c[0] - a[0]);
    const sign = cross > 0 ? -1 : 1;
    const th = (sign * (link ? (face.fold ?? 90) : 90) * progress * Math.PI) / 180;
    const m = mul(parent, hinge(a, u, th));
    out.set(id, m);
    return m;
  };
  for (const f of net.faces) visit(f.id);
  return out;
}

/** How far (mm) a glued-on piece stands off its page's printed side, so it shows in front of it. */
export const MOUNT_LIFT = 0.3;

/**
 * A mounted piece's root page, from the flat net into the plane of the page it is glued to (still in flat net terms): its
 * point `from` leant out by `tilt`, turned over if it stands there, turned by `turn` and put on `at`, a hair out from the page.
 */
function mountOf(root: Face, on: Mount): Mat {
  const [fx, fy] = on.from ?? centroid(root.points);
  const rad = (d: number) => (d * Math.PI) / 180;
  const t = rad(on.tilt ?? 0);
  const r = rad(on.turn ?? 0);
  const move = (x: number, y: number, z: number): Mat => [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z];
  // Leaning out about the line across it: what lies further down (+y) comes off the page (+z).
  const tilt: Mat = [1, 0, 0, 0, 0, Math.cos(t), -Math.sin(t), 0, 0, Math.sin(t), Math.cos(t), 0];
  // Standing: turned over about that line, its printed side against the page and its walls rising away from it.
  const over: Mat = on.stand ? [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, -1, 0] : IDENTITY;
  const turn: Mat = [Math.cos(r), -Math.sin(r), 0, 0, Math.sin(r), Math.cos(r), 0, 0, 0, 0, 1, 0];
  return [move(on.at[0], on.at[1], on.lift ?? MOUNT_LIFT), turn, over, tilt, move(-fx, -fy, 0)].reduce(mul);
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

/** Outer size of the folded shape in mm (net units are mm), times `scale`: width, depth, height, its pages where `transforms` has them. A bent piece hanging out of it, or what shows beside it, does not count. */
export function foldedSize(net: NetTemplate, scale = 1, transforms = foldTransforms(net, 1)): [number, number, number] {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const f of net.faces.filter((f) => !f.page && !f.aside))
    for (const [x, y] of f.points) {
      const p = apply(transforms.get(f.id)!, [x, y, 0]);
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], p[i]);
        hi[i] = Math.max(hi[i], p[i]);
      }
    }
  return hi.map((h, i) => Math.round((h - lo[i]) * scale)) as [number, number, number];
}

/** Every two cut edges that meet once the net is folded: the seams glued shut. */
function seams(net: Pick<NetTemplate, "faces" | "root">): [EdgeInfo, EdgeInfo][] {
  const plain = { ...net, tabs: [] };
  const tree = foldTree(plain);
  const transforms = foldTransforms(plain, 1);
  const at = (face: string, p: Vec2) => {
    const q = apply(transforms.get(face)!, [p[0], p[1], 0]);
    return q.map((v) => Math.round(v * 10)).join(",");
  };
  const open = new Map<string, EdgeInfo>();
  const pairs: [EdgeInfo, EdgeInfo][] = [];
  for (const e of classifyEdges(plain)) {
    if (e.kind !== "cut" || !tree.has(e.face)) continue;
    const k = [at(e.face, e.a), at(e.face, e.b)].sort().join("|");
    const mate = open.get(k);
    if (mate) {
      open.delete(k);
      pairs.push([mate, e]);
    } else open.set(k, e);
  }
  return pairs;
}

/** The cut edges, as "face:edge", that meet another once folded: no page can grow there. */
export function seamEdges(net: Pick<NetTemplate, "faces" | "root">): Set<string> {
  return new Set(seams(net).flatMap((pair) => pair.map((e) => `${e.face}:${e.edge}`)));
}

/**
 * Glue tabs for a net, worked out from its folded shape: every two cut edges that meet once folded
 * are glued, the tab going on the page farther from the base (the later one when as far).
 * A cut edge that meets none stays open, as the top of a box without a lid. So do two that meet where either is among
 * `taken` ("face:edge"): it has a flap of its own, or is to have none.
 */
export function autoTabs(net: Pick<NetTemplate, "faces" | "root">, taken: Set<string> = new Set()): Tab[] {
  const tree = foldTree({ ...net, tabs: [] });
  const depth = (id: string): number => {
    const link = tree.get(id);
    return link ? 1 + depth(link.parent) : 0;
  };
  const order = new Map(net.faces.map((f, i) => [f.id, i]));
  const later = (x: EdgeInfo) => [depth(x.face), order.get(x.face)!] as const;
  const free = seams(net).filter((pair) => !pair.some((e) => taken.has(`${e.face}:${e.edge}`)));
  return free.map(([mate, e]) => {
    const [dm, om] = later(mate);
    const [de, oe] = later(e);
    const carrier = de > dm || (de === dm && oe > om) ? e : mate;
    return { face: carrier.face, edge: carrier.edge };
  });
}

/** The pages lying in the same plane as page `id` once folded, `id` among them: with the base, what the shape stands on. */
export function samePlane(net: NetTemplate, id: string): Set<string> {
  const t = foldTransforms(net, 1);
  const m = t.get(id);
  if (!m) return new Set();
  const n = [m[2], m[6], m[10]];
  const o = [m[3], m[7], m[11]];
  return new Set(
    net.faces
      .filter((f) => {
        const k = t.get(f.id);
        if (!k) return false;
        const facing = Math.abs(k[2] * n[0] + k[6] * n[1] + k[10] * n[2]) > 0.9999;
        return facing && f.points.every((p) => {
          const w = apply(k, [p[0], p[1], 0]);
          return Math.abs((w[0] - o[0]) * n[0] + (w[1] - o[1]) * n[1] + (w[2] - o[2]) * n[2]) < 0.05;
        });
      })
      .map((f) => f.id),
  );
}

/**
 * The fold angles (0–180°) at which page `id` — with every page hanging off it — brings one of its cut
 * edges exactly onto a cut edge of another page, so the two meet cleanly once folded. Nearest first is
 * left to the caller; each angle is given once.
 */
export function meetingFolds(net: NetTemplate, id: string): number[] {
  const tree = foldTree(net);
  if (!tree.get(id)) return [];
  const under = (f: string) => {
    for (let x: string | undefined = f; x; x = tree.get(x)?.parent) if (x === id) return true;
    return false;
  };
  const cuts = classifyEdges(net).filter((e) => e.kind !== "fold");
  const mine = cuts.filter((e) => under(e.face));
  const others = cuts.filter((e) => !under(e.face));
  if (!mine.length || !others.length) return [];

  const at = (deg: number) => foldTransforms({ ...net, faces: net.faces.map((f) => (f.id === id ? { ...f, fold: deg } : f)) }, 1);
  const ends = (t: Map<string, Mat>, e: EdgeRef): [Vec3, Vec3] => {
    const m = t.get(e.face)!;
    return [apply(m, [e.a[0], e.a[1], 0]), apply(m, [e.b[0], e.b[1], 0])];
  };
  const dist = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  // The other pages stay put whatever this fold does.
  const still = at(0);
  const fixed = others.map((e) => ends(still, e));
  const gap = (deg: number, i: number, j: number) => {
    const [a, b] = ends(at(deg), mine[i]);
    const [c, d] = fixed[j];
    return Math.min(Math.max(dist(a, c), dist(b, d)), Math.max(dist(a, d), dist(b, c)));
  };

  // A coarse sweep for each pair of edges, then each low dip narrowed down to where they truly meet.
  const STEP = 2;
  const sweep: Vec3[][][] = [];
  for (let deg = 0; deg <= 180; deg += STEP) {
    const t = at(deg);
    sweep.push(mine.map((e) => ends(t, e)));
  }
  const found: number[] = [];
  for (let i = 0; i < mine.length; i++)
    for (let j = 0; j < others.length; j++) {
      const [c, d] = fixed[j];
      const len = dist(c, d);
      const g = sweep.map((row) => Math.min(Math.max(dist(row[i][0], c), dist(row[i][1], d)), Math.max(dist(row[i][0], d), dist(row[i][1], c))));
      for (let k = 0; k < g.length; k++) {
        if (g[k] > len * 0.35 || (k > 0 && g[k - 1] < g[k]) || (k < g.length - 1 && g[k + 1] < g[k])) continue;
        let [lo, hi] = [Math.max(0, (k - 1) * STEP), Math.min(180, (k + 1) * STEP)];
        for (let n = 0; n < 60; n++) {
          const m1 = lo + (hi - lo) / 3;
          const m2 = hi - (hi - lo) / 3;
          if (gap(m1, i, j) < gap(m2, i, j)) hi = m2;
          else lo = m1;
        }
        const deg = (lo + hi) / 2;
        if (gap(deg, i, j) < 0.02 && !found.some((f) => Math.abs(f - deg) < 0.05)) found.push(Math.round(deg * 1000) / 1000);
      }
    }
  return found.sort((a, b) => a - b);
}
