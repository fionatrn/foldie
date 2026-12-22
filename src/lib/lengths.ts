// The lengths of a custom net's edges, in mm: read, set, and what a dragged corner settles on so its edges come out right.

import { centroid, foldTree, IDENTITY, mul, translation, type Vec2 } from "./net";
import { netPieces, type Piece } from "./pieces";
import { cross, customToTemplate, overlap, type CustomNet } from "./templates";

/** Edges settle on whole and half cm. */
const HALF_CM = 5;
/** The shortest an edge can be set to. */
const SHORTEST = 1;
/** Lengths this near (mm) are the same: closer than print or scissors can tell. */
const SAME = 0.05;
/** Room (mm) between a page grown and a loose piece beside it on the flat net. */
const BESIDE = 20;

const sub = (a: Vec2, b: Vec2): Vec2 => [a[0] - b[0], a[1] - b[1]];
const dot = (a: Vec2, b: Vec2) => a[0] * b[0] + a[1] * b[1];
const dist = (a: Vec2, b: Vec2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The corners at either end of edge `edge` of page `page`. */
function ends(net: CustomNet, page: string, edge: number): [string, string] {
  const { corners } = net.pages[page];
  return [corners[edge], corners[(edge + 1) % corners.length]];
}

/** How long edge `edge` of page `page` is, corner to corner, in mm: what it measures printed at 100 %. */
export function edgeLength(net: CustomNet, page: string, edge: number): number {
  const [a, b] = ends(net, page, edge);
  return dist(net.points[a], net.points[b]);
}

/** Which end of an edge stays and which moves: the one farther from the page's fold moves, else the one fewer pages meet at. */
function farEnd(net: CustomNet, page: string, edge: number): { near: string; far: string } {
  const [a, b] = ends(net, page, edge);
  const hinge = foldTree(customToTemplate(net)).get(page);
  const off = (c: string) => {
    if (!hinge) return 0;
    const [d, v] = [sub(hinge.b, hinge.a), sub(net.points[c], hinge.a)];
    return Math.abs(d[0] * v[1] - d[1] * v[0]) / (Math.hypot(...d) || 1);
  };
  const meeting = (c: string) => Object.values(net.pages).filter((pg) => pg.corners.includes(c)).length;
  const by = off(b) - off(a);
  const first = Math.abs(by) > SAME ? by < 0 : meeting(a) < meeting(b);
  return first ? { near: b, far: a } : { near: a, far: b };
}

/**
 * The corners that go along when corner `far` of page `page` moves away from `near`: those square across from it, so right
 * angles stay right and pages in line grow alike (a box stays a box), and every corner of the pages beyond, carried whole.
 */
function follow(net: CustomNet, page: string, near: string, far: string): Set<string> {
  const at = (c: string) => net.points[c];
  const way = sub(at(far), at(near));
  const square = (p: string, q: string) => {
    const d = sub(at(q), at(p));
    return Math.abs(dot(d, way)) < 1e-3 * Math.hypot(...d) * Math.hypot(...way);
  };
  const moved = new Set([far]);
  const carried = new Set<string>();
  const pages = Object.entries(net.pages).map(([id, { corners }]) => ({
    id,
    corners,
    sides: corners.map((c, i) => [c, corners[(i + 1) % corners.length]] as const),
    mid: centroid(corners.map(at)),
  }));
  for (let before = -1; before !== moved.size + carried.size; ) {
    before = moved.size + carried.size;
    for (const { id, corners, sides, mid } of pages) {
      for (const [p, q] of sides) if (moved.has(p) !== moved.has(q) && square(p, q)) [p, q].forEach((c) => c !== near && moved.add(c));
      if (id === page || carried.has(id) || corners.includes(near)) continue;
      const across = sides.filter(([p, q]) => moved.has(p) && moved.has(q) && square(p, q));
      const beyond = across.some(([p]) => dot(sub(mid, at(p)), way) > 0);
      const hanging = !across.length && sides.some(([p, q]) => pages.some((o) => carried.has(o.id) && o.corners.includes(p) && o.corners.includes(q)));
      if (beyond || hanging) {
        carried.add(id);
        corners.forEach((c) => moved.add(c));
      }
    }
  }
  return moved;
}

/** Whether the pages `ids` lie over one another on the flat net, or one of them crosses itself. */
function tangled(net: CustomNet, ids: string[]): boolean {
  const polys = ids.map((id) => net.pages[id].corners.map((c) => net.points[c]));
  return (
    polys.some((a, i) => polys.slice(i + 1).some((b) => overlap(a, b))) ||
    polys.some((p) => p.some((a, i) => p.some((c, j) => j > i && cross(a, p[(i + 1) % p.length], c, p[(j + 1) % p.length]))))
  );
}

/** The net with those of `others`, its loose pieces, that the pages `ids`, just grown, run into on the flat net laid out to its right again; on the table they stay put. */
function makeRoom(net: CustomNet, ids: string[], others: Piece[]): CustomNet {
  const box = (pages: string[], n: CustomNet) => {
    const pts = pages.flatMap((id) => n.pages[id].corners.map((c) => n.points[c]));
    const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  const mine = box(ids, net);
  let out = net;
  for (const piece of others) {
    const b = box(piece.faces, net);
    if (b[0] > mine[2] + 1 || b[2] < mine[0] - 1 || b[1] > mine[3] + 1 || b[3] < mine[1] - 1) continue;
    const by = Math.ceil(Math.max(...Object.values(out.points).map((p) => p[0])) + BESIDE - b[0]);
    const corners = new Set(piece.faces.flatMap((id) => net.pages[id].corners));
    out = {
      ...out,
      points: Object.fromEntries(Object.entries(out.points).map(([c, p]) => [c, corners.has(c) ? [p[0] + by, p[1]] : p])),
      poses: { ...out.poses, [piece.root]: mul(out.poses?.[piece.root] ?? IDENTITY, translation([-by, 0, 0])) },
    };
  }
  return out;
}

/**
 * The net with edge `edge` of page `page` made `mm` long, or why it can't be. The page grows or shrinks from its far end,
 * the end at its fold staying; pages sharing the corners that move follow.
 */
export function setEdgeLength(net: CustomNet, page: string, edge: number, mm: number): CustomNet | string {
  if (!(mm >= SHORTEST)) return "That is too short";
  const was = edgeLength(net, page, edge);
  if (!was || Math.abs(was - mm) < 1e-9) return net;
  const { near, far } = farEnd(net, page, edge);
  const way = sub(net.points[far], net.points[near]);
  const by: Vec2 = [(way[0] / was) * (mm - was), (way[1] / was) * (mm - was)];
  const moved = follow(net, page, near, far);
  const next: CustomNet = {
    ...net,
    points: Object.fromEntries(Object.entries(net.points).map(([c, p]) => [c, moved.has(c) ? [p[0] + by[0], p[1] + by[1]] : p])),
  };
  // As they were before: grown right up to another, two pieces would pass for one.
  const pieces = netPieces(customToTemplate(net));
  const mine = pieces.find((p) => p.faces.includes(page))?.faces ?? [page];
  if (tangled(next, mine) && !tangled(net, mine)) return "It would lie over another page on the flat net";
  return makeRoom(next, mine, pieces.filter((p) => !p.faces.includes(page)));
}

/** An edge of page `page` between two corners of a net, and its length in mm. */
export type Length = { page: string; a: string; b: string; length: number };

/** Every edge of the net, an edge two pages share once. */
export function netLengths(net: CustomNet): Length[] {
  const seen = new Map<string, Length>();
  for (const [id, { corners }] of Object.entries(net.pages))
    corners.forEach((_, i) => {
      const [a, b] = ends(net, id, i);
      seen.set([a, b].sort().join("|"), { page: id, a, b, length: edgeLength(net, id, i) });
    });
  return [...seen.values()];
}

/** The edges at corner `point` that are as long as another edge of the net, and the edges they match. */
export function sameLength(net: CustomNet, point: string): Length[] {
  const all = netLengths(net);
  const mine = all.filter((e) => e.a === point || e.b === point);
  return all.filter((e) => (mine.includes(e) ? all : mine).some((o) => o !== e && Math.abs(o.length - e.length) < SAME));
}

/** A line a corner can run along, on past `a` and `b` unless it is another page's edge. */
type Line = { a: Vec2; b: Vec2; kind?: string };

/** Where the circle of radius `r` round `mid` meets the line through a and b. */
function onLine(mid: Vec2, r: number, { a, b, kind }: Line): Vec2[] {
  const d = sub(b, a);
  const l = Math.hypot(...d);
  if (!l) return [];
  const u: Vec2 = [d[0] / l, d[1] / l];
  const t = dot(sub(mid, a), u);
  const foot: Vec2 = [a[0] + u[0] * t, a[1] + u[1] * t];
  const h2 = r * r - dist(foot, mid) ** 2;
  if (h2 < 0) return [];
  const h = Math.sqrt(h2);
  return [-h, h].filter((k) => kind !== "edge" || (t + k >= 0 && t + k <= l)).map((k) => [foot[0] + u[0] * k, foot[1] + u[1] * k]);
}

/** Where the circles of radius r round p and s round q meet. */
function onBoth(p: Vec2, r: number, q: Vec2, s: number): Vec2[] {
  const d = dist(p, q);
  if (!d) return [];
  const x = (d * d + r * r - s * s) / (2 * d);
  const u: Vec2 = [(q[0] - p[0]) / d, (q[1] - p[1]) / d];
  const foot: Vec2 = [p[0] + u[0] * x, p[1] + u[1] * x];
  return onLine(p, r, { a: foot, b: [foot[0] - u[1], foot[1] + u[0]] });
}

/**
 * Where a corner dragged to `at` settles so that its edges, to the corners `ends`, are whole or half cm long or as long as one
 * of `lengths`: on one of `lines` (the way it runs, a right angle) with a length along it if it can, else with two edges
 * right at once, else with one. Null where nothing is within `reach`, as `off` measures how far a point is from the pointer.
 */
export function snapLengths<L extends Line>({
  at,
  ends,
  lines,
  lengths,
  reach,
  off = (p) => dist(p, at),
}: {
  at: Vec2;
  ends: Vec2[];
  lines: L[];
  lengths: number[];
  reach: number;
  off?: (p: Vec2) => number;
}): { at: Vec2; line?: L } | null {
  /** Each edge's circles: the half cm either side of its length now, and the other edges' lengths. */
  const rings = ends.map((mid) => {
    const now = dist(at, mid);
    const low = Math.floor(now / HALF_CM) * HALF_CM;
    return { mid, now, radii: [...new Set([low, low + HALF_CM, ...lengths])].filter((r) => r >= SHORTEST) };
  });
  const nearest = <T extends { at: Vec2 }>(spots: T[]): T | null =>
    spots
      .map((s) => [s, off(s.at)] as const)
      .filter(([, d]) => d <= reach)
      .sort((u, v) => u[1] - v[1])[0]?.[0] ?? null;
  return (
    nearest(lines.flatMap((line) => rings.flatMap(({ mid, radii }) => radii.flatMap((r) => onLine(mid, r, line).map((p) => ({ at: p, line })))))) ??
    nearest(
      rings.flatMap((p, i) => rings.slice(i + 1).flatMap((q) => p.radii.flatMap((r) => q.radii.flatMap((s) => onBoth(p.mid, r, q.mid, s).map((o) => ({ at: o })))))),
    ) ??
    nearest(
      rings.flatMap(({ mid, now, radii }) =>
        now ? radii.map((r) => ({ at: [mid[0] + ((at[0] - mid[0]) / now) * r, mid[1] + ((at[1] - mid[1]) / now) * r] as Vec2 })) : [],
      ),
    )
  );
}

/** A length (mm) in cm as shown: 35 → "3,5", to a tenth of a mm. */
export const lengthText = (mm: number) => String(Math.round(mm * 10) / 100).replace(".", ",");

/** A length typed in cm, with a comma or a point, in mm; null where it is no number. */
export function readLength(text: string): number | null {
  const t = text.trim().replace(",", ".");
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Math.round(Number(t) * 1000) / 100 : null;
}
