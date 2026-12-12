import type { Vec2, Vec3 } from "./net";

/**
 * A side, or a part of one where another side goes through it, ready to draw. `edges[i]` says
 * whether the edge from corner i to the next is the side's own edge (drawn) or a cut (not drawn).
 * `clip` is what it paints, on screen: null for all of its side, else its own part and the parts drawn
 * after it, so the cut never shows as a seam. Pieces come far first.
 */
export type Piece = { side: number; pts: Vec3[]; screen: Vec2[]; edges: boolean[]; clip: Vec2[][] | null };

/** Where two sides go through each other, on screen, drawn with the piece at `layer`. */
export type Crossing = { a: Vec2; b: Vec2; layer: number };

type Plane = { n: Vec3; d: number };
type Hit = { t: number; p: Vec3 };

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** The plane a flat polygon lies in, its normal by Newell's sum (sound for any shape), unit length or zero. */
function planeOf(pts: Vec3[]): Plane {
  const n: Vec3 = [0, 0, 0];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length];
    n[0] += (p[1] - q[1]) * (p[2] + q[2]);
    n[1] += (p[2] - q[2]) * (p[0] + q[0]);
    n[2] += (p[0] - q[0]) * (p[1] + q[1]);
  });
  const l = Math.hypot(...n);
  const u: Vec3 = l > 0 ? [n[0] / l, n[1] / l, n[2] / l] : [0, 0, 0];
  return { n: u, d: dot(u, pts[0]) };
}

/**
 * Splits every side that another goes through along the other's plane, and orders the pieces so
 * that each is drawn after everything behind it, as seen from `eye` (camera space). Gives the
 * pieces far first and the lines where sides cross.
 */
export function depthOrder(sides: Vec3[][], eye: Vec3, toScreen: (p: Vec3) => Vec2): { pieces: Piece[]; crossings: Crossing[] } {
  const all = sides.flat();
  const size = Math.max(1e-9, ...[0, 1, 2].map((i) => Math.max(...all.map((p) => p[i])) - Math.min(...all.map((p) => p[i]))));
  const eps = size * 1e-6;
  const planes = sides.map(planeOf);

  const dist = (pl: Plane, p: Vec3) => {
    const s = dot(pl.n, p) - pl.d;
    return Math.abs(s) < eps ? 0 : s;
  };
  const straddles = (pts: Vec3[], pl: Plane) => pts.some((p) => dist(pl, p) > 0) && pts.some((p) => dist(pl, p) < 0);

  /** The stretches of a polygon on the line along `dir` where it meets plane `pl`. */
  const stretches = (pts: Vec3[], pl: Plane, dir: Vec3): [Hit, Hit][] => {
    const s = pts.map((p) => dist(pl, p));
    const hits: Hit[] = [];
    pts.forEach((p, i) => {
      const j = (i + 1) % pts.length;
      if (s[i] >= 0 !== s[j] >= 0) {
        const x = lerp(p, pts[j], s[i] / (s[i] - s[j]));
        hits.push({ t: dot(x, dir), p: x });
      }
    });
    hits.sort((a, b) => a.t - b.t);
    const out: [Hit, Hit][] = [];
    for (let i = 0; i + 1 < hits.length; i += 2) out.push([hits[i], hits[i + 1]]);
    return out;
  };

  /** Where polygon a (on plane pa) goes through polygon b (on plane pb): the stretches they share. */
  const meet = (a: Vec3[], pa: Plane, b: Vec3[], pb: Plane): [Vec3, Vec3][] => {
    if (!straddles(a, pb) || !straddles(b, pa)) return [];
    const c = cross(pa.n, pb.n);
    const l = Math.hypot(...c);
    if (l < 1e-9) return [];
    const dir: Vec3 = [c[0] / l, c[1] / l, c[2] / l];
    const out: [Vec3, Vec3][] = [];
    for (const [a0, a1] of stretches(a, pb, dir))
      for (const [b0, b1] of stretches(b, pa, dir)) {
        const lo = a0.t > b0.t ? a0 : b0;
        const hi = a1.t < b1.t ? a1 : b1;
        if (hi.t - lo.t > eps) out.push([lo.p, hi.p]);
      }
    return out;
  };

  /** The part of a piece on one side of a plane (`sign` 1: where the normal points). */
  const cut = (pts: Vec3[], edges: boolean[], pl: Plane, sign: number) => {
    const s = pts.map((p) => dist(pl, p) * sign);
    const out: Vec3[] = [];
    const own: boolean[] = [];
    pts.forEach((a, i) => {
      const j = (i + 1) % pts.length;
      const x = () => lerp(a, pts[j], s[i] / (s[i] - s[j]));
      if (s[i] >= 0) {
        if (s[j] >= 0) {
          out.push(a);
          own.push(edges[i]);
        } else if (s[i] > 0) {
          out.push(a, x());
          own.push(edges[i], false);
        } else {
          out.push(a);
          own.push(false);
        }
      } else if (s[j] > 0) {
        out.push(x());
        own.push(edges[i]);
      }
    });
    return out.length >= 3 ? { pts: out, edges: own } : null;
  };

  // Split where sides go through each other, keeping the line they cross along.
  let parts = sides.map((pts, side) => ({ side, pts, edges: pts.map(() => true) }));
  const lines: { a: Vec3; b: Vec3; sides: [number, number] }[] = [];
  for (let i = 0; i < sides.length; i++)
    for (let j = i + 1; j < sides.length; j++) {
      const segs = meet(sides[i], planes[i], sides[j], planes[j]);
      if (!segs.length) continue;
      for (const [a, b] of segs) lines.push({ a, b, sides: [i, j] });
      parts = parts.flatMap((p) => {
        const other = p.side === i ? j : p.side === j ? i : -1;
        if (other < 0 || !meet(p.pts, planes[p.side], sides[other], planes[other]).length) return [p];
        return [1, -1].flatMap((sign) => {
          const half = cut(p.pts, p.edges, planes[other], sign);
          return half ? [{ side: p.side, ...half }] : [];
        });
      });
    }

  const drawn = parts.map((p) => ({ ...p, screen: p.pts.map(toScreen), depth: p.pts.reduce((s, q) => s + q[2], 0) / p.pts.length }));
  const flat = drawn.flatMap((d) => d.screen);
  const span = Math.max(1e-9, ...[0, 1].map((i) => Math.max(...flat.map((p) => p[i])) - Math.min(...flat.map((p) => p[i]))));
  const near = span * 1e-4;

  /** -1, 0 or 1: all of the polygon behind the plane, both sides, all in front; null if it lies in it. */
  const sideOf = (pts: Vec3[], pl: Plane) => {
    const s = pts.map((p) => dist(pl, p));
    if (s.every((v) => v === 0)) return null;
    if (s.every((v) => v >= 0)) return 1;
    if (s.every((v) => v <= 0)) return -1;
    return 0;
  };
  const eyeSide = planes.map((pl) => Math.sign(dist(pl, eye)));
  /** 1 if q shows in front of p, -1 if behind, 0 if it cannot be told. */
  const inFront = (p: (typeof drawn)[number], q: (typeof drawn)[number]) => {
    const [ep, eq] = [eyeSide[p.side], eyeSide[q.side]];
    const sq = sideOf(q.pts, planes[p.side]);
    const sp = sideOf(p.pts, planes[q.side]);
    if (sq === null || sp === null) return 0;
    const ahead = (ep !== 0 && sq === ep) || (eq !== 0 && sp === -eq);
    const behind = (ep !== 0 && sq === -ep) || (eq !== 0 && sp === eq);
    return ahead === behind ? 0 : ahead ? 1 : -1;
  };

  // Each piece after the ones it covers; the farthest first where nothing says, and to break a ring.
  const after = drawn.map(() => [] as number[]);
  const waiting = drawn.map(() => 0);
  for (let i = 0; i < drawn.length; i++)
    for (let j = i + 1; j < drawn.length; j++) {
      if (drawn[i].side === drawn[j].side || !overlap(drawn[i].screen, drawn[j].screen, near)) continue;
      const f = inFront(drawn[i], drawn[j]);
      if (!f) continue;
      const [first, then] = f > 0 ? [i, j] : [j, i];
      after[first].push(then);
      waiting[then]++;
    }
  const order: number[] = [];
  const placed = drawn.map(() => false);
  while (order.length < drawn.length) {
    let pick = -1;
    for (const free of [true, false]) {
      for (let i = 0; i < drawn.length; i++)
        if (!placed[i] && (!free || waiting[i] === 0) && (pick < 0 || drawn[i].depth < drawn[pick].depth)) pick = i;
      if (pick >= 0) break;
    }
    placed[pick] = true;
    order.push(pick);
    for (const k of after[pick]) waiting[k]--;
  }

  const sorted = order.map((i) => drawn[i]);
  const pieces: Piece[] = sorted.map((d, k) => {
    const mine = sorted.map((e, i) => ({ e, i })).filter(({ e }) => e.side === d.side);
    const clip = mine[0].i === k ? null : mine.filter(({ i }) => i >= k).map(({ e }) => e.screen);
    return { side: d.side, pts: d.pts, screen: d.screen, edges: d.edges, clip };
  });

  const crossings = lines.map(({ a, b, sides: pair }) => {
    const mid = toScreen(lerp(a, b, 0.5));
    const ofPair = pieces.map((p, i) => ({ p, i })).filter(({ p }) => pair.includes(p.side));
    const holding = ofPair.filter(({ p }) => inside(mid, p.screen) || edgeDistance(mid, p.screen) < near * 10);
    const layer = Math.max(...(holding.length ? holding : ofPair).map(({ i }) => i));
    return { a: toScreen(a), b: toScreen(b), layer };
  });

  return { pieces, crossings };
}

/** Whether a point is inside a polygon (even-odd). */
function inside([x, y]: Vec2, poly: Vec2[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** How far a point is from a polygon's outline. */
function edgeDistance(p: Vec2, poly: Vec2[]) {
  let best = Infinity;
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const l2 = dx * dx + dy * dy;
    const k = l2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k));
  });
  return best;
}

/** Whether two polygons on screen cover some of the same ground, more than touching along an edge. */
export function overlap(a: Vec2[], b: Vec2[], near: number) {
  const side = (p: Vec2, q: Vec2, r: Vec2) => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const s = ((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])) / l;
    return Math.abs(s) < near ? 0 : Math.sign(s);
  };
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) {
      const [p, q] = [a[i], a[(i + 1) % a.length]];
      const [r, s] = [b[j], b[(j + 1) % b.length]];
      if (side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0) return true;
    }
  const within = (p: Vec2, poly: Vec2[]) => inside(p, poly) && edgeDistance(p, poly) > near;
  const mid = (poly: Vec2[]): Vec2 => [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
  return a.some((p) => within(p, b)) || b.some((p) => within(p, a)) || within(mid(a), b) || within(mid(b), a);
}
