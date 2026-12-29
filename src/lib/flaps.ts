// Flaps on outer edges: glue tabs, tuck flaps, dust flaps, lock tabs and double walls.
// A glue tab is glued down and stays flat on the net; tuck and dust flaps fold into the box like pages.

import { apply, centroid, classifyEdges, flapDepth, flapPolygon, flapPolygons, foldTransforms, lockSpans, mul, pageHeight, translation, type Face, type Mat, type NetTemplate, type Slot, type Tab, type Vec2, type Vec3 } from "./net";

import { halfMoonLock } from "./moons";
import { WALL_GAP, withWallGaps } from "./walls";

export { flapDepth, flapPolygon, flapPolygons, SHOULDER } from "./net";

/** How far (degrees) a tuck or dust flap folds: just past square, so it lies inside the box rather than in its wall. */
export const FLAP_FOLD = 92;
/** How far a dust flap `depth` mm deep folds in a box with double walls: its tip halfway into the gap between the two, not through the inner one. */
const betweenWalls = (depth: number) => 90 + (Math.asin(Math.min(1, WALL_GAP / 2 / depth)) * 180) / Math.PI;
/** A lock tab does not fold: it goes on straight from its page, through the slot its edge comes to rest on. */
const LOCK_FOLD = 0;
/** A double wall folds right back, down the inside of its page. */
const WALL_FOLD = 180;
/** The flaps that fold into the box as pages of their own; glue tabs stay tabs. */
const FOLDING = new Set(["tuck", "dust", "lock", "wall", "snap"]);
/** A snap-lock's flaps fold flat over the opening, lying on each other from inside out in this order. */
const SNAP_FOLD = 90;
const SNAP_LAYER = { side: 0, tongue: 3, notch: 2 };
const TONGUE_LAYER = 1;
/** How far (mm) sides that lie on each other are drawn apart: enough to tell which is on top, too little to see. */
const LIFT = 0.02;

/** The id a flap goes by as a page of its own: its page and edge. */
export const flapId = (face: string, edge: number) => `${face}~${edge}`;

/** Whether `id` names a flap added by `withFlaps`, not a page of the net. */
export const isFlap = (id: string) => id.includes("~");

/**
 * The net with each flap that folds into the box as a page of its own, hanging off its edge, so it folds into the box with the
 * rest. Glue tabs stay tabs.
 */
export function withFlaps(net: NetTemplate): NetTemplate {
  const folding = net.tabs.filter((t) => FOLDING.has(t.kind ?? "glue"));
  if (!folding.length) return net;
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const edges = classifyEdges(net);
  const doubled = folding.some((t) => t.kind === "wall");
  const foldOf = (t: Tab, [a, b, ...rest]: Vec2[]) => {
    if (t.kind === "lock") return LOCK_FOLD;
    if (t.kind === "wall") return WALL_FOLD;
    if (t.fold !== undefined) return t.fold;
    if (t.kind !== "dust" || !doubled) return FLAP_FOLD;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return betweenWalls(Math.max(...rest.map((p) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / len)));
  };
  const added = folding.flatMap((t) => {
    const face = faces.get(t.face);
    const e = edges.find((x) => x.kind === "tab" && x.face === t.face && x.edge === t.edge);
    if (!face || !e) return [];
    if (t.kind === "snap") return snapPages(face, t, e.a, e.b);
    // A lock tab is a page for each of its nubs.
    return flapPolygons(face, t, e.a, e.b).map((points, i) => ({
      id: i ? `${flapId(t.face, t.edge)}~${i}` : flapId(t.face, t.edge),
      name: `${face.name} flap`,
      points,
      upright: face.upright,
      fold: foldOf(t, points),
      // Folded back on its page, it lies inside it.
      ...(t.kind === "wall" && { layer: 1 }),
      // It folds about its own base: the whole edge for a tuck or dust flap, a nub's base for a lock tab.
      hinge: { parent: t.face, a: points[0], b: points[1] },
    }));
  });
  return { ...net, faces: [...net.faces, ...added], tabs: net.tabs.filter((t) => !folding.includes(t)) };
}

/** The net with its flaps as pages (see `withFlaps`), each double wall a little inside its own wall, a rim between the two; its pages stay as they are. */
export const withStandingWalls = (net: NetTemplate): NetTemplate => withWallGaps(withFlaps(net), undefined, isFlap);

/**
 * A snap-lock's flap on edge a→b of `face` as a page of its own; the one with the tongue as two, since folded its tongue lies
 * inside the flap with the recess and the rest of it outside.
 */
function snapPages(face: Face, tab: Tab, a: Vec2, b: Vec2): Face[] {
  const id = flapId(tab.face, tab.edge);
  const part = tab.part ?? "side";
  const page = { name: `${face.name} flap`, upright: face.upright };
  const whole: Face = { ...page, id, points: flapPolygon(face, tab, a, b), fold: SNAP_FOLD, hinge: { parent: tab.face, a, b }, layer: SNAP_LAYER[part] };
  if (part !== "tongue") return [whole];
  // Its outline: the edge a→b, the neck on b's side, round the tongue's tip, the neck on a's side.
  const [from, to, first, ...rest] = whole.points;
  const last = rest[rest.length - 1];
  return [
    { ...whole, points: [from, to, first, last] },
    { ...page, id: `${id}~tongue`, points: [last, first, ...rest.slice(0, -1)], fold: 0, hinge: { parent: id, a: last, b: first }, layer: TONGUE_LAYER },
  ];
}

/** Where each side goes (see `foldTransforms`), those that lie on each other a hair apart as they close, by their `layer`. */
export function liftLayers(net: NetTemplate, transforms: Map<string, Mat>, progress: number): Map<string, Mat> {
  const lifted = net.faces.filter((f) => f.layer && transforms.has(f.id));
  if (!lifted.length) return transforms;
  const out = new Map(transforms);
  for (const f of lifted) {
    const m = transforms.get(f.id)!;
    out.set(f.id, mul(translation([m[2], m[6], m[10]].map((v) => v * f.layer! * LIFT * progress) as Vec3), m));
  }
  return out;
}

/** How near (mm) a lock tab's edge must come to a page, once folded, to rest on it; and how much longer its slot is each side. */
const REST = 0.5;
const SLOT_PLAY = 0.5;
/** How wide (mm) a lock tab's slot is cut: room for paper, and still a hole to cut out. */
const SLOT_WIDTH = 0.5;
/** How far (mm) the middle of a double wall's slot lies off the fold to its page: its near side is where the double wall comes down. */
const SLOT_GAP = WALL_GAP + SLOT_WIDTH / 2;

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
 * the tab pointing into that page rather than lying along it. Each nub gets a slot as long as the nub is wide and a little
 * more, SLOT_WIDTH wide, on that page; a tab whose edge rests on no page gets none.
 */
export function lockSlots(net: NetTemplate): Slot[] {
  const locks = net.tabs.filter((t) => t.kind === "lock");
  const walls = net.tabs.filter((t) => t.kind === "wall" && t.lock);
  if (!locks.length && !walls.length) return [];
  const edges = classifyEdges(net);
  const own = locks.flatMap((tab) => {
    const e = edges.find((x) => x.kind === "tab" && x.face === tab.face && x.edge === tab.edge);
    return e ? [{ face: tab.face, a: e.a, b: e.b }] : [];
  });
  // A double wall's nubs stand on its far edge; it stands a hair off its page, so its slots come just inside the fold.
  const folded = walls.length ? withWallGaps(withFlaps(net), SLOT_GAP) : net;
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const far = walls.flatMap((tab) => {
    const e = edges.find((x) => x.kind === "tab" && x.face === tab.face && x.edge === tab.edge);
    const face = faces.get(tab.face);
    if (!e || !face) return [];
    const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
    const u: Vec2 = [(e.b[0] - e.a[0]) / len, (e.b[1] - e.a[1]) / len];
    let n: Vec2 = [-u[1], u[0]];
    const c = centroid(face.points);
    if ((c[0] - e.a[0]) * n[0] + (c[1] - e.a[1]) * n[1] > 0) n = [-n[0], -n[1]];
    const d = flapDepth(tab, len, pageHeight(face, e.a, e.b));
    // Where the double wall's page went in `folded`: moved off its page by the gap.
    const id = flapId(tab.face, tab.edge);
    const moved = folded.faces.find((f) => f.id === id)?.points[0];
    if (!moved) return [];
    const [sx, sy] = [moved[0] - e.a[0], moved[1] - e.a[1]];
    const by = (p: Vec2): Vec2 => [p[0] + n[0] * d + sx, p[1] + n[1] * d + sy];
    return [{ face: id, a: by(e.a), b: by(e.b) }];
  });
  return [...slotsFor(net, own), ...slotsFor(folded, far)];
}

/**
 * The slots for nubs on each edge a→b of a page of `net`, its nubs pointing on from the page: for each nub, where its base
 * comes to rest on another page once folded, the nub pointing into that page rather than lying along it.
 */
function slotsFor(net: NetTemplate, edges: { face: string; a: Vec2; b: Vec2 }[]): Slot[] {
  if (!edges.length) return [];
  const t = foldTransforms(net, 1);
  return edges.flatMap((e) => {
    const m = t.get(e.face);
    const page = net.faces.find((f) => f.id === e.face);
    if (!m || !page) return [];
    const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
    const u: Vec2 = [(e.b[0] - e.a[0]) / len, (e.b[1] - e.a[1]) / len];
    const at = (s: number): Vec3 => apply(m, [e.a[0] + u[0] * s, e.a[1] + u[1] * s, 0]);
    // The way the nubs point, in space: on from the page, square to its edge, in the page's plane.
    const out = sub(apply(m, [e.a[0] - u[1], e.a[1] + u[0], 0]), apply(m, [e.a[0], e.a[1], 0]));
    const mid: Vec2 = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
    const centre = centroid(page.points);
    if ((centre[0] - mid[0]) * -u[1] + (centre[1] - mid[1]) * u[0] > 0) out.forEach((v, i) => (out[i] = -v));
    // A slot for each nub, on the first page its base comes to rest on.
    return lockSpans(len).flatMap(([from, to]) => {
      const [p, q] = [at(from - SLOT_PLAY), at(to + SLOT_PLAY)];
      for (const g of net.faces) {
        const k = t.get(g.id);
        if (g.id === e.face || !k) continue;
        const n: Vec3 = [k[2], k[6], k[10]];
        const o: Vec3 = [k[3], k[7], k[11]];
        if (Math.abs(dot(n, sub(p, o))) > REST || Math.abs(dot(n, sub(q, o))) > REST) continue;
        // Lying along the page, the nub only rests on it.
        if (Math.abs(dot(n, out)) < 0.5) continue;
        const [a, b] = [local(k, p), local(k, q)];
        if (within(a, g.points) && within(b, g.points)) return [{ face: g.id, a, b, width: SLOT_WIDTH }];
      }
      return [];
    });
  });
}

/**
 * The net with what its locks cut worked out from its folded shape: the lock tabs' slots, and the half-moon locks' slits and
 * half-moons. A half-moon lock that no longer lies on another page is taken off.
 */
export function withLocks<T extends NetTemplate>(net: T): T & Required<Pick<NetTemplate, "locks" | "moons">> {
  const lying = new Map(net.tabs.filter((t) => t.kind === "moon").map((t) => [t, halfMoonLock(net, t)]));
  const moons = [...lying.values()].filter((m) => m !== null);
  const slits = moons.map((m): Slot => ({ face: m.lid, a: m.slit[0], b: m.slit[1] }));
  return { ...net, tabs: net.tabs.filter((t) => lying.get(t) !== null), locks: [...lockSlots(net), ...slits], moons };
}

/** A slot's outline: a rectangle `width` wide about its line where it has a width, else the line itself. */
export function slotOutline(s: Slot): Vec2[] {
  if (!s.width) return [s.a, s.b];
  const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1;
  const [nx, ny] = [(-(s.b[1] - s.a[1]) / len) * (s.width / 2), ((s.b[0] - s.a[0]) / len) * (s.width / 2)];
  return [
    [s.a[0] + nx, s.a[1] + ny],
    [s.b[0] + nx, s.b[1] + ny],
    [s.b[0] - nx, s.b[1] - ny],
    [s.a[0] - nx, s.a[1] - ny],
  ];
}
