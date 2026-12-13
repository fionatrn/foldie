// Flaps on outer edges: glue tabs, tuck flaps and dust flaps.
// A glue tab is glued down and stays flat on the net; tuck and dust flaps fold into the box like pages.

import { apply, classifyEdges, flapPolygon, foldTransforms, lockSpan, type Mat, type NetTemplate, type Slot, type Vec2, type Vec3 } from "./net";

export { flapDepth, flapPolygon, SHOULDER } from "./net";

/** How far (degrees) a tuck or dust flap folds: just past square, so it lies inside the box rather than in its wall. */
export const FLAP_FOLD = 92;
/** A lock tab does not fold: it goes on straight from its page, through the slot its edge comes to rest on. */
const LOCK_FOLD = 0;

/** The id a flap goes by as a page of its own: its page and edge. */
export const flapId = (face: string, edge: number) => `${face}~${edge}`;

/** Whether `id` names a flap added by `withFlaps`, not a page of the net. */
export const isFlap = (id: string) => id.includes("~");

/**
 * The net with each tuck and dust flap as a page of its own, hanging off its edge, so it folds into the box with the
 * rest. Glue tabs stay tabs.
 */
export function withFlaps(net: NetTemplate): NetTemplate {
  const folding = net.tabs.filter((t) => t.kind === "tuck" || t.kind === "dust" || t.kind === "lock");
  if (!folding.length) return net;
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const edges = classifyEdges(net);
  const added = folding.flatMap((t) => {
    const face = faces.get(t.face);
    const e = edges.find((x) => x.kind === "tab" && x.face === t.face && x.edge === t.edge);
    if (!face || !e) return [];
    const points = flapPolygon(face, t, e.a, e.b);
    return [
      {
        id: flapId(t.face, t.edge),
        name: `${face.name} flap`,
        points,
        upright: face.upright,
        fold: t.kind === "lock" ? LOCK_FOLD : FLAP_FOLD,
        // It folds about its own base: the whole edge for a tuck or dust flap, the middle of it for a lock tab.
        hinge: { parent: t.face, a: points[0], b: points[1] },
      },
    ];
  });
  return { ...net, faces: [...net.faces, ...added], tabs: net.tabs.filter((t) => !folding.includes(t)) };
}

/** How near (mm) a lock tab's edge must come to a page, once folded, to rest on it; and how much longer its slot is each side. */
const REST = 0.5;
const SLOT_PLAY = 0.5;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A point in space, back on the flat page whose fold is `m`. */
const local = (m: Mat, w: Vec3): Vec2 => {
  const d: Vec3 = [w[0] - m[3], w[1] - m[7], w[2] - m[11]];
  return [m[0] * d[0] + m[4] * d[1] + m[8] * d[2], m[1] * d[0] + m[5] * d[1] + m[9] * d[2]];
};
const toSegment = ([x, y]: Vec2, [ax, ay]: Vec2, [bx, by]: Vec2) => {
  const [dx, dy] = [bx - ax, by - ay];
  const l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)) : 0;
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
const within = (p: Vec2, poly: Vec2[]) => {
  let into = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [[xi, yi], [xj, yj]] = [poly[i], poly[j]];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) into = !into;
  }
  return into || poly.some((a, i) => toSegment(p, a, poly[(i + 1) % poly.length]) < REST);
};

/**
 * The slots the lock tabs of `net` go through: for each, where its edge comes to rest on another page once folded,
 * the tab pointing into that page rather than lying along it. The slot is as wide as the tab and a little more, on that
 * page; a tab whose edge rests on no page gets none.
 */
export function lockSlots(net: NetTemplate): Slot[] {
  const locks = net.tabs.filter((t) => t.kind === "lock");
  if (!locks.length) return [];
  const t = foldTransforms(net, 1);
  const edges = classifyEdges(net);
  return locks.flatMap((tab) => {
    const e = edges.find((x) => x.kind === "tab" && x.face === tab.face && x.edge === tab.edge);
    const m = t.get(tab.face);
    if (!e || !m) return [];
    const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
    const u: Vec2 = [(e.b[0] - e.a[0]) / len, (e.b[1] - e.a[1]) / len];
    const [from, to] = lockSpan(len);
    const at = (s: number): Vec3 => apply(m, [e.a[0] + u[0] * s, e.a[1] + u[1] * s, 0]);
    const [p, q] = [at(from - SLOT_PLAY), at(to + SLOT_PLAY)];
    // The way the tab points, in space: on from the page, square to its edge, in the page's plane.
    const out = sub(apply(m, [e.a[0] - u[1], e.a[1] + u[0], 0]), apply(m, [e.a[0], e.a[1], 0]));
    const c = net.faces.find((f) => f.id === tab.face)!.points;
    const mid: Vec2 = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
    const centre: Vec2 = [c.reduce((s, x) => s + x[0], 0) / c.length, c.reduce((s, x) => s + x[1], 0) / c.length];
    if ((centre[0] - mid[0]) * -u[1] + (centre[1] - mid[1]) * u[0] > 0) out.forEach((v, i) => (out[i] = -v));
    for (const g of net.faces) {
      const k = t.get(g.id);
      if (g.id === tab.face || !k) continue;
      const n: Vec3 = [k[2], k[6], k[10]];
      const o: Vec3 = [k[3], k[7], k[11]];
      if (Math.abs(dot(n, sub(p, o))) > REST || Math.abs(dot(n, sub(q, o))) > REST) continue;
      // Lying along the page, the tab only rests on it.
      if (Math.abs(dot(n, out)) < 0.5) continue;
      const [a, b] = [local(k, p), local(k, q)];
      if (within(a, g.points) && within(b, g.points)) return [{ face: g.id, a, b }];
    }
    return [];
  });
}
