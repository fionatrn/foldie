// Half-moon locks: a straight slit just inside the free edge of a page that lies on another once folded, and a half-moon
// cut in the page beneath, its straight side a fold where the slit lands. It pops up through the slit and holds without glue.

import { overlap } from "./depthOrder";
import { shapedPages } from "./edges";
import { apply, classifyEdges, foldTransforms, mul, translation, type Face, type Mat, type NetTemplate, type Vec2, type Vec3 } from "./net";
import { windowOutline } from "./windows";

export type HalfMoon = {
  /** The page on top, and the slit cut in it (flat net, mm). */
  lid: string;
  slit: [Vec2, Vec2];
  /** The page beneath, the half-moon's straight side on it (a fold) and its curve from a to b (cut). */
  face: string;
  a: Vec2;
  b: Vec2;
  curve: Vec2[];
  /** Degrees the half-moon folds to lie on the page on top, as a page's `fold`. */
  fold: number;
};

/** How wide the half-moon is: this share of its edge, up to so many mm; narrower than the least there is none. */
const SHARE = 0.4;
const WIDEST = 40;
const NARROWEST = 6;
/** How deep the half-moon is, as a share of its width. */
const DEEP = 0.25;
/** Paper (mm) left between the half-moon's tip and the edge over it. */
const LIP = 2;
/** How much longer (mm) the slit is than the half-moon, at each end. */
const PLAY = 0.5;
/** How near (mm) the slit or half-moon may come to its page's outline. */
const MARGIN = 1;
/** How far (mm) apart two pages may be and still lie on each other. */
const REST = 0.5;
/** Steps along the curve. */
const STEPS = 24;
/** Not quite flat back, so that it shows on top of the page it comes through. */
const FOLD = 178;

const toSegment = ([x, y]: Vec2, [ax, ay]: Vec2, [bx, by]: Vec2) => {
  const [dx, dy] = [bx - ax, by - ay];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const wellInside = (p: Vec2, poly: Vec2[]) => {
  let into = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [poly[i], poly[j]];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) into = !into;
  }
  return into && poly.every((a, i) => toSegment(p, a, poly[(i + 1) % poly.length]) >= MARGIN - 1e-6);
};
/** Twice the area of `poly`, its sign the way round it goes. */
const turn = (poly: Vec2[]) => poly.reduce((s, p, i) => s + p[0] * poly[(i + 1) % poly.length][1] - poly[(i + 1) % poly.length][0] * p[1], 0);

const normal = (m: Mat): Vec3 => [m[2], m[6], m[10]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/**
 * The half-moon lock on edge `edge` of page `face`, worked out from the folded shape; null where the edge is not free, or
 * the slit and half-moon do not land whole, on paper, on another page.
 */
export function halfMoonLock(net: NetTemplate, { face, edge, across = WIDEST }: { face: string; edge: number; across?: number }): HalfMoon | null {
  const lid = net.faces.find((f) => f.id === face);
  const e = classifyEdges(net).find((x) => x.kind !== "fold" && x.face === face && x.edge === edge);
  if (!lid || !e) return null;
  const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
  const w = Math.min(len * SHARE, WIDEST, across);
  if (w < NARROWEST) return null;
  const d = w * DEEP;
  const u: Vec2 = [(e.b[0] - e.a[0]) / len, (e.b[1] - e.a[1]) / len];
  // Into the page: to the left of the edge or to its right, by the way round the page's corners go.
  const way = turn(lid.points) > 0 ? 1 : -1;
  const n: Vec2 = [-u[1] * way, u[0] * way];
  /** `s` mm along the edge from its middle, `h` mm into the page. */
  const at = (s: number, h: number): Vec2 => [(e.a[0] + e.b[0]) / 2 + u[0] * s + n[0] * h, (e.a[1] + e.b[1]) / 2 + u[1] * s + n[1] * h];
  const inset = d + LIP;
  // An arc `w` wide and `d` high.
  const r = (w * w) / 4 / (2 * d) + d / 2;
  const half = Math.asin(w / 2 / r);
  /** The half-moon's curve as it lies on this page: before it pops up (`side` -1, towards the edge) or after (1). */
  const curve = (side: 1 | -1) =>
    Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = -half + (2 * half * i) / STEPS;
      return at(r * Math.sin(t), inset + side * (r * Math.cos(t) - (r - d)));
    });
  const slit: [Vec2, Vec2] = [at(-w / 2 - PLAY, inset), at(w / 2 + PLAY, inset)];
  const flat = curve(-1);

  const shaped = shapedPages(net);
  const outlineOf = (id: string) => shaped.get(id)?.outline ?? net.faces.find((f) => f.id === id)!.points;
  const holed = (id: string, moon: Vec2[]) => !!net.windows?.some((x) => x.face === id && overlap(moon, windowOutline(x), 1e-3));
  const lies = (id: string, points: Vec2[]) => points.every((p) => wellInside(p, outlineOf(id)));
  if (!lies(face, [...slit, ...flat, ...curve(1)]) || holed(face, flat)) return null;

  const t = foldTransforms(net, 1);
  const top = t.get(face)!;
  for (const g of net.faces) {
    const m = t.get(g.id);
    if (g.id === face || !m) continue;
    const facing = dot(normal(m), normal(top));
    if (Math.abs(facing) < 0.9999) continue;
    let off = 0;
    /** A point of the page on top, on this page of the flat net. */
    const under = (p: Vec2): Vec2 => {
      const q = apply(top, [p[0], p[1], 0]);
      const v: Vec3 = [q[0] - m[3], q[1] - m[7], q[2] - m[11]];
      off = Math.max(off, Math.abs(dot(v, normal(m))));
      return [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2]];
    };
    const moon = flat.map(under);
    if (off > REST || !lies(g.id, moon) || holed(g.id, moon)) continue;
    // Facing the same way, the page on top lies on this one's printed side, and the half-moon comes out there.
    return { lid: face, slit, face: g.id, a: moon[0], b: moon[moon.length - 1], curve: moon, fold: facing > 0 ? -FOLD : FOLD };
  }
  return null;
}

/** The id half-moon number `i` goes by as a side of its own on the folded shape. */
const moonId = (face: string, i: number) => `${face}~moon${i}`;

/** The net with each half-moon as a side of its own, hanging off its straight side, so it comes up through its slit as the net folds. */
export function withMoons(net: NetTemplate): NetTemplate {
  if (!net.moons?.length) return net;
  const added = net.moons.map((m, i): Face => ({ id: moonId(m.face, i), name: "Half-moon", layer: net.faces.find((f) => f.id === m.lid)?.layer, points: m.curve, fold: m.fold, hinge: { parent: m.face, a: m.a, b: m.b } }));
  return { ...net, faces: [...net.faces, ...added] };
}

/** The sides of `net` (see `withMoons`) that are half-moons, each by its id with the page it is cut in. */
export const moonSides = (net: NetTemplate): Map<string, string> => new Map(net.moons?.map((m, i) => [moonId(m.face, i), m.face]));

/** How far (mm) locked pages are drawn off each other: enough to tell which lies on top, too little to see. */
const LIFT = 0.02;

/** Where each side goes (see `foldTransforms`), the locked ones a hair apart as they close: the page beneath, the one on top, the half-moon. */
export function liftLocked(net: NetTemplate, transforms: Map<string, Mat>, progress: number): Map<string, Mat> {
  if (!net.moons?.length) return transforms;
  const out = new Map(transforms);
  net.moons.forEach((m, i) => {
    const top = transforms.get(m.lid);
    if (!top) return;
    const off = (k: number) => translation(normal(top).map((v) => v * k * LIFT * progress) as Vec3);
    out.set(m.lid, mul(off(1), top));
    const id = moonId(m.face, i);
    if (transforms.has(id)) out.set(id, mul(off(2), transforms.get(id)!));
  });
  return out;
}
