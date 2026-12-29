// Boxes: four walls in a ring round a rectangular opening, found from the folded shape. Each of a box's ends can be closed
// by flaps worked out from the opening. Where the walls slant or bend further on, only the end they stand square round counts.

import { overlap } from "./depthOrder";
import type { EdgeShape } from "./edges";
import { apply, classifyEdges, flapDepth, flapPolygon, foldTransforms, foldTree, IDENTITY, mul, type Mat, type NetTemplate, type Tab, type Vec2, type Vec3 } from "./net";
import { SNAP_SMALLEST } from "./snapLock";

/** A wall's edge along an end of its box, a→b as its page has it, on the flat net and folded. */
export type EndEdge = { face: string; edge: number; a: Vec2; b: Vec2; from: Vec3; to: Vec3 };
/** An end of a box: its walls' edges in ring order, each beside the next, and the page that closes it, if one does. */
export type BoxEnd = { edges: [EndEdge, EndEdge, EndEdge, EndEdge]; cover: string | null };
/** `joints[i]`: the edges at which wall i and the next one meet, folded together or glued. Two ends, across from each other, where all walls are rectangles. */
export type Box = { walls: string[]; ends: BoxEnd[]; joints: { edge: number; next: number }[] };

/** How near (mm) two corners are to be in one place once folded. */
const NEAR = 0.05;
/** How far off square (as a cosine) an angle may be. */
const SQUARE = 1e-3;

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const same = (a: Vec3, b: Vec3) => Math.hypot(...sub(a, b)) < NEAR;
const normal = (m: Mat): Vec3 => [m[2], m[6], m[10]];

type Side = { id: string; points: Vec2[]; world: Vec3[]; normal: Vec3 };

const isRect = (p: Vec2[]) =>
  p.length === 4 &&
  p.every((q, i) => {
    const [u, v] = [p[(i + 3) % 4], p[(i + 1) % 4]].map((r) => [r[0] - q[0], r[1] - q[1]]);
    const l = Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1]);
    return l > 0 && Math.abs(u[0] * v[0] + u[1] * v[1]) / l < SQUARE;
  });

/** Every box of `net`: a ring of rectangular walls, each square to the next; and in a piece without any, every opening that four walls stand square round. */
export function boxesOf(net: NetTemplate): Box[] {
  const t = foldTransforms(net, 1);
  const sides: Side[] = net.faces.map((f) => ({ id: f.id, points: f.points, world: f.points.map((p) => apply(t.get(f.id)!, [p[0], p[1], 0])), normal: normal(t.get(f.id)!) }));
  const rects = sides.filter((s) => isRect(s.points));
  const rootOf = roots(net);

  /** The wall standing square on edge `edge` of `s`, and its edge there. */
  const beyond = (s: Side, edge: number): { side: Side; edge: number } | null => {
    const [a, b] = [s.world[edge], s.world[(edge + 1) % 4]];
    for (const side of rects) {
      if (side === s || rootOf(side.id) !== rootOf(s.id) || Math.abs(dot(side.normal, s.normal)) > SQUARE) continue;
      const at = side.world.findIndex((p, i) => {
        const q = side.world[(i + 1) % 4];
        return (same(p, a) && same(q, b)) || (same(p, b) && same(q, a));
      });
      if (at >= 0) return { side, edge: at };
    }
    return null;
  };

  const found = new Map<string, Box>();
  for (const first of rects)
    for (const start of [0, 1]) {
      // Round the ring: out over one edge, on over the one across from where it came in, back at the first wall after four.
      const ring: { side: Side; out: number }[] = [];
      let at = { side: first, edge: start + 2 };
      for (let i = 0; i < 4; i++) {
        const out = (at.edge + 2) % 4;
        ring.push({ side: at.side, out });
        const next = beyond(at.side, out);
        if (!next) break;
        at = next;
        if (i === 3 && at.side === first && at.edge === start + 2) add(ring);
      }
    }
  const whole = new Set([...found.values()].map((b) => rootOf(b.walls[0])));
  return [...found.values(), ...openings(sides.filter((s) => !whole.has(rootOf(s.id))), rootOf)];

  function add(ring: { side: Side; out: number }[]) {
    if (new Set(ring.map((r) => r.side)).size < 4) return;
    const key = ring.map((r) => r.side.id).sort().join("|");
    if (found.has(key)) return;
    const edgeOf = ({ side }: { side: Side }, edge: number): EndEdge => ({
      face: side.id,
      edge,
      a: side.points[edge],
      b: side.points[(edge + 1) % 4],
      from: side.world[edge],
      to: side.world[(edge + 1) % 4],
    });
    // The first wall's two edges beside the ones it is joined at; round the ring, each next edge touches the one before.
    const ends = [1, 3].map((k) => {
      const edges = [edgeOf(ring[0], (ring[0].out + k) % 4)];
      for (const r of ring.slice(1)) {
        const before = edges.at(-1)!;
        const own = [1, 3].map((j) => edgeOf(r, (r.out + j) % 4));
        edges.push(own.find((e) => [e.from, e.to].some((p) => same(p, before.from) || same(p, before.to)))!);
      }
      const corners = edges.flatMap((e) => [e.from, e.to]);
      const cover = sides.find((s) => !ring.some((r) => r.side === s) && s.world.length === 4 && s.world.every((p) => corners.some((c) => same(c, p))));
      return { edges, cover: cover?.id ?? null } as BoxEnd;
    });
    const joints = ring.map((r, i) => ({ edge: r.out, next: (ring[(i + 1) % 4].out + 2) % 4 }));
    found.set(key, { walls: ring.map((r) => r.side.id), ends, joints });
  }
}

/** The rectangular openings four of `sides` stand square round, whatever shape they take further on: each a box with that one end. */
function openings(sides: Side[], rootOf: (id: string) => string): Box[] {
  const found = new Map<string, Box>();
  const way = (a: Vec3, b: Vec3) => {
    const v = sub(b, a);
    const l = Math.hypot(...v) || 1;
    return v.map((x) => x / l) as Vec3;
  };
  /** Edge `edge` of `s` with the edges beside it, at its start and at its end; null where they don't stand square on it. */
  const rim = (s: Side, edge: number) => {
    const n = s.world.length;
    const at = (i: number) => s.world[(i + n) % n];
    const [from, to] = [at(edge), at(edge + 1)];
    const beside = [
      { edge: (edge + n - 1) % n, corner: from, far: at(edge - 1) },
      { edge: (edge + 1) % n, corner: to, far: at(edge + 2) },
    ];
    const square = beside.every((b) => Math.abs(dot(way(b.corner, b.far), way(from, to))) < SQUARE);
    return square ? { side: s, edge, from, to, beside } : null;
  };
  type Rim = NonNullable<ReturnType<typeof rim>>;
  const rims = sides.flatMap((s) => s.world.flatMap((_, i) => rim(s, i) ?? []));
  /** The wall standing square on `r` at its corner `k`, on the same rim: the two meet all along the edge there. */
  const next = (r: Rim, k: number) => {
    const { corner, far } = r.beside[k];
    for (const o of rims) {
      if (o.side === r.side || rootOf(o.side.id) !== rootOf(r.side.id) || Math.abs(dot(way(o.from, o.to), way(r.from, r.to))) > SQUARE) continue;
      const j = o.beside.findIndex((b) => same(b.corner, corner) && same(b.far, far));
      if (j >= 0) return { rim: o, came: j };
    }
    return null;
  };
  for (const first of rims) {
    const ring = [first];
    const joints: Box["joints"] = [];
    let out = 1;
    for (let r = first; joints.length < 4; r = ring.at(-1)!) {
      const on = next(r, out);
      if (!on || (joints.length === 3 && on.rim !== first)) break;
      joints.push({ edge: r.beside[out].edge, next: on.rim.beside[on.came].edge });
      out = 1 - on.came;
      if (joints.length < 4) ring.push(on.rim);
    }
    if (joints.length < 4 || new Set(ring.map((r) => r.side)).size < 4) continue;
    const key = ring.map((r) => `${r.side.id}:${r.edge}`).sort().join("|");
    if (found.has(key)) continue;
    const edges = ring.map((r): EndEdge => ({ face: r.side.id, edge: r.edge, a: r.side.points[r.edge], b: r.side.points[(r.edge + 1) % r.side.points.length], from: r.from, to: r.to }));
    const cover = sides.find((s) => !ring.some((r) => r.side === s) && s.world.length === 4 && s.world.every((p) => edges.some((e) => same(e.from, p) || same(e.to, p))));
    found.set(key, { walls: ring.map((r) => r.side.id), ends: [{ edges: edges as BoxEnd["edges"], cover: cover?.id ?? null }], joints });
  }
  return [...found.values()];
}

/** The page each page's piece folds round. */
function roots(net: NetTemplate) {
  const tree = foldTree(net);
  return (id: string) => {
    let at = id;
    for (let link = tree.get(at); link; link = tree.get(at)) at = link.parent;
    return at;
  };
}

/**
 * The box that page `page` is part of, as a wall or anything hanging on one. A closed box has three rings of walls: the one
 * standing upright on the table counts, so its ends are its top and bottom; else the one with the most walls folded together.
 * Of openings that are no whole box, those facing the same way or opposite count together, as its ends.
 */
export function boxOf(net: NetTemplate, page: string): Box | null {
  const rootOf = roots(net);
  const root = rootOf(page);
  const boxes = boxesOf(net).filter((b) => rootOf(b.walls[0]) === root);
  if (boxes.length < 2) return boxes[0] ?? null;
  const pose = net.pieces?.find((p) => p.root === root)?.pose ?? IDENTITY;
  const t = foldTransforms(net, 1);
  const folds = new Set(classifyEdges(net).flatMap((e) => (e.kind === "fold" ? [`${e.face}|${e.other!.face}`, `${e.other!.face}|${e.face}`] : [])));
  const score = (b: Box) => {
    const upright = b.walls.every((w) => Math.abs(normal(mul(pose, t.get(w)!))[2]) < 0.01);
    return (upright ? 10 : 0) + b.walls.filter((w, i) => folds.has(`${w}|${b.walls[(i + 1) % 4]}`)).length;
  };
  const best = boxes.reduce((x, y) => (score(y) > score(x) ? y : x));
  if (best.ends.length > 1) return best;
  const axis = (b: Box) => {
    const [e, f] = b.ends[0].edges.map((x) => sub(x.to, x.from));
    const n: Vec3 = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    return n.map((v) => v / Math.hypot(...n)) as Vec3;
  };
  const alike = boxes.filter((b) => b !== best && b.ends.length === 1 && Math.abs(dot(axis(b), axis(best))) > 1 - SQUARE);
  return { ...best, walls: [...new Set([best, ...alike].flatMap((b) => b.walls))], ends: [best, ...alike].flatMap((b) => b.ends) };
}

/**
 * What an end of a box can be closed with; a tuck flap with a notch has one in the wall its tongue goes in behind, to pull
 * it out by. A mailer's lid is a page like a tuck flap's, but has its ears on it, not on the walls. A
 * gable is all pages: see `gablePages`.
 */
export type ClosureKind = "snap" | "tuck" | "tuck-notch" | "mailer" | "gable";
/**
 * How an end is closed, kept with the net: the wall's edge it hangs from. A snap-lock's flap with the recess goes there; a
 * tuck flap's or a lid's page hangs there. The flaps themselves are always worked out from the walls (see `closureTabs`).
 */
export type Closure = { kind: ClosureKind; page: string; edge: number };

/** The end that edge `edge` of page `page` is on as a wall's, its edges in ring order from that one on; null where there is none. */
export function endWith(net: NetTemplate, page: string, edge: number): BoxEnd | null {
  for (const box of boxesOf(net))
    for (const end of box.ends) {
      const i = end.edges.findIndex((e) => e.face === page && e.edge === edge);
      if (i >= 0) return { ...end, edges: [0, 1, 2, 3].map((k) => end.edges[(i + k) % 4]) as BoxEnd["edges"] };
    }
  return null;
}

/** The flaps on a mailer's lid `wide` × `deep` mm over walls `high` mm, by how many edges on from its fold: a tongue in behind the wall across, and ears down either side. */
export const mailerFlaps = (wide: number, deep: number, high: number): (Omit<Tab, "face" | "edge" | "kind"> & { kind: "tuck" | "dust"; on: number })[] => [
  { on: 2, kind: "tuck", depth: Math.min(high - 1, 20) },
  ...[1, 3].map((on) => ({ on, kind: "dust" as const, shape: "taper" as const, depth: Math.min(high - 1, deep * 0.35, wide / 2 - 1, 24) })),
];

const length = (e: EndEdge) => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);

/**
 * The pages of a gable hung from edge `edge` of wall `page`: its two roofs, from that wall and the one across, each with its
 * handle, and the flaps over the walls between; null where any is missing.
 */
export function gablePages(net: NetTemplate, page: string, edge: number): { roofs: string[]; handles: string[]; sides: string[] } | null {
  const end = endWith(net, page, edge);
  if (!end) return null;
  const over = new Map(classifyEdges({ faces: net.faces, tabs: [] }).flatMap((e) => (e.kind === "fold" && e.other ? [[`${e.face}:${e.edge}`, e.other], [`${e.other.face}:${e.other.edge}`, e]] as const : [])));
  const [first, left, across, right] = end.edges.map((e) => over.get(`${e.face}:${e.edge}`));
  const handleOn = (roof?: { face: string; edge: number }) => roof && over.get(`${roof.face}:${(roof.edge + 2) % 4}`);
  const handles = [first, across].map(handleOn);
  if (!first || !across || !left || !right || !handles[0] || !handles[1]) return null;
  return { roofs: [first.face, across.face], handles: handles.map((h) => h!.face), sides: [left.face, right.face] };
}

/** The flaps of closure `c`, worked out from the walls; null where it does not fit them. */
export function flapsOf(net: NetTemplate, c: Closure): Tab[] | null {
  if (c.kind === "gable") return gablePages(net, c.page, c.edge) && [];
  const end = endWith(net, c.page, c.edge);
  if (!end) return null;
  const [first, left, across, right] = end.edges;
  const kindOf = new Map(classifyEdges({ faces: net.faces, tabs: [] }).flatMap((e) => [e, ...(e.other ? [e.other] : [])].map((x) => [`${x.face}:${x.edge}`, e] as const)));
  const at = (e: { face: string; edge: number }) => kindOf.get(`${e.face}:${e.edge}`)!;
  /** Whether edge `e` starts at `beside`: mirrored, a flap there slants from its start. */
  const starts = (e: EndEdge, beside: EndEdge) => same(e.from, beside.from) || same(e.from, beside.to);
  if (c.kind !== "snap") {
    // Its page folds on the first wall alone, its far edge free for the tongue.
    const page = net.faces.find((f) => f.id === end.cover);
    if (!page) return null;
    const hinge = at(first);
    const own = hinge.kind === "fold" ? [hinge, hinge.other!].find((e) => e.face === page.id) : undefined;
    if (!own || [1, 2, 3].some((k) => at({ face: page.id, edge: (own.edge + k) % 4 }).kind === "fold")) return null;
    // No deeper than there is room: the dust flaps as far as each other, the tongue as far as the wall it goes down goes.
    const wall = net.faces.find((f) => f.id === across.face)!.points;
    const [foot, up] = [1, 2].map((k) => wall[(across.edge + k) % wall.length]);
    const high = Math.hypot(up[0] - foot[0], up[1] - foot[1]);
    if (c.kind === "mailer") {
      const tabs = mailerFlaps(length(first), length(left), high).map(({ on, ...flap }): Tab => ({ ...flap, face: page.id, edge: (own.edge + on) % 4 }));
      return clearOf(net, tabs) ? tabs : null;
    }
    const fit = (tab: Tab, len: number, room: number): Tab => (flapDepth(tab, len) > room ? { ...tab, depth: room } : tab);
    const tongue = fit({ face: page.id, edge: (own.edge + 2) % 4, kind: "tuck" }, length(across), high - 1);
    // A wall folded over double has no edge left for a dust flap.
    const single = (e: EndEdge) => !net.tabs.some((t) => t.kind === "wall" && t.face === e.face && t.edge === e.edge);
    return [
      tongue,
      ...[left, right].filter(single).map((e) => fit({ face: e.face, edge: e.edge, kind: "dust", ...(starts(e, first) ? {} : { mirror: true }) }, length(e), length(first) / 2 - 0.5)),
    ];
  }
  const [long, short] = [length(first), length(left)];
  if (short > long + NEAR || short < SNAP_SMALLEST || end.edges.some((e) => at(e).kind !== "cut")) return null;
  const tabs: Tab[] = [
    { face: first.face, edge: first.edge, kind: "snap", part: "notch", across: short },
    ...[left, right].map((e): Tab => ({ face: e.face, edge: e.edge, kind: "snap", part: "side", across: long, ...(starts(e, first) && { mirror: true }) })),
    { face: across.face, edge: across.edge, kind: "snap", part: "tongue", across: short },
  ];
  return clearOf(net, tabs) ? tabs : null;
}

/** Whether there is room for `tabs` on the flat net: none lies over another page. */
function clearOf(net: NetTemplate, tabs: Tab[]) {
  return tabs.every((tab) => {
    const face = net.faces.find((f) => f.id === tab.face)!;
    const flap = flapPolygon(face, tab, face.points[tab.edge], face.points[(tab.edge + 1) % face.points.length]);
    return net.faces.every((f) => f === face || !overlap(flap, f.points, NEAR));
  });
}

/** `net` with its closures' flaps and notches, and no glue tabs where they close it: a closure that does not fit the walls adds none. */
export function withClosures(net: NetTemplate, closures: Closure[] = []): NetTemplate {
  let tabs = net.tabs;
  const notches: EdgeShape[] = [];
  for (const c of closures) {
    const made = flapsOf(net, c);
    if (!made) continue;
    const end = endWith(net, c.page, c.edge)!;
    const free = new Set(end.edges.map((e) => `${e.face}:${e.edge}`));
    // Across from the wall its page hangs on.
    if (c.kind === "tuck-notch") notches.push({ face: end.edges[2].face, edge: end.edges[2].edge, profile: "thumb" });
    // Double walls stay under a lid.
    tabs = [...tabs.filter((t) => t.face !== end.cover && (!free.has(`${t.face}:${t.edge}`) || (c.kind !== "snap" && t.kind === "wall"))), ...made];
  }
  return tabs === net.tabs ? net : { ...net, tabs, ...(notches.length && { profiles: [...(net.profiles ?? []), ...notches] }) };
}

/** The four corners of an end, in order round it, each on the page of a wall that has it. */
export const endCorners = (end: BoxEnd): { face: string; at: Vec2 }[] =>
  end.edges.map((e, i) => {
    const next = end.edges[(i + 1) % 4];
    return { face: e.face, at: same(e.to, next.from) || same(e.to, next.to) ? e.b : e.a };
  });
