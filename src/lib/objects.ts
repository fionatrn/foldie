// Objects in a custom net: cartons still worked out from their size and ends (see `Carton`). Each is a piece of its own; a
// change lays all of it out again, its pages keeping their ids, and puts it back where it stood.

import { boxesOf, type Box, type BoxEnd, type EndEdge } from "./boxes";
import { cartonPage, FRONT, LARGEST, layCarton, newCarton, smallest, wallPage, type BottomKind, type Carton, type CartonStyle, type TopKind } from "./cartons";
import { closureOn, type EndRef } from "./closures";
import { apply, classifyEdges, foldTree, IDENTITY, mul, netBounds, translation, type Mat, type NetTemplate, type Vec2, type Vec3 } from "./net";
import { netPieces, pieceNet, posed, type Piece } from "./pieces";
import { customToTemplate, newId, removePages, type CustomNet, type Part } from "./templates";

/** A side of an object that can be pulled; the one across stays, and its bottom always does. */
export type CartonSide = "left" | "right" | "front" | "back" | "top";
/** Which of an object's measures a side pulled changes: width, depth or height. */
export const axisOf = (side: CartonSide) => (side === "top" ? 2 : side === "left" || side === "right" ? 0 : 1);

/** Room (mm) between pieces on the flat net. */
const BESIDE = 20;

const objectById = (net: CustomNet, id: string) => net.objects?.find((o) => o.id === id) ?? null;

/** The object page `page` belongs to, if it is still worked out. */
export const objectOf = (net: CustomNet, page: string): Carton | null => net.objects?.find((o) => page.startsWith(cartonPage(o.id, ""))) ?? null;

const pagesOf = (net: CustomNet, id: string) => Object.keys(net.pages).filter((k) => k.startsWith(cartonPage(id, "")));

/** Where an object stands, from its front wall at `m`: the front's bottom left corner, and the ways right, up and in from there. */
function standing(net: NetTemplate, m: Mat, id: string): { at: Vec3; right: Vec3; up: Vec3; into: Vec3 } {
  const p = net.faces.find((f) => f.id === wallPage(id, FRONT))!.points;
  const [tl, , br, bl] = p.map((q) => apply(m, [q[0], q[1], 0]));
  const way = (to: Vec3): Vec3 => {
    const v = to.map((x, i) => x - bl[i]);
    const l = Math.hypot(...v);
    return v.map((x) => x / l) as Vec3;
  };
  return { at: bl, right: way(br), up: way(tl), into: [-m[2], -m[6], -m[10]] };
}

/** An object's eight corners' frame in space, for the handles on its sides: `transforms` says where each page is. */
export function objectFrame(net: NetTemplate, transforms: Map<string, Mat>, id: string) {
  return standing(net, transforms.get(wallPage(id, FRONT))!, id);
}

/** All of `part`, a net of its own, moved `by` mm on the flat net. */
function shifted(part: CustomNet, by: Vec2): CustomNet {
  const move = ([x, y]: Vec2): Vec2 => [Math.round((x + by[0]) * 1000) / 1000, Math.round((y + by[1]) * 1000) / 1000];
  const each = <T, U>(all: Record<string, T>, f: (v: T) => U) => Object.fromEntries(Object.entries(all).map(([k, v]) => [k, f(v)]));
  return {
    ...part,
    points: each(part.points, move),
    ...(part.holes && { holes: part.holes.map((w) => ({ ...w, x: w.x + by[0], y: w.y + by[1] })) }),
    ...(part.lines && { lines: part.lines.map((l) => ({ ...l, a: move(l.a), b: move(l.b) })) }),
    ...(part.stands && { stands: each(part.stands, ([a, b]): [Vec2, Vec2] => [move(a), move(b)]) }),
  };
}

type Bounds = ReturnType<typeof netBounds>;
const boxOf = (t: NetTemplate, root: string): Bounds => netBounds(pieceNet(t, root));
const meet = (a: Bounds, b: Bounds) => a.minX < b.maxX + 1 && b.minX < a.maxX + 1 && a.minY < b.maxY + 1 && b.minY < a.maxY + 1;

/** What `part` is glued by once piece `piece` lies `by` mm further right on the flat net: its own points where it is that piece (`own`), and the point it is glued at where that is on it. */
function shiftPart(part: Part, own: boolean, piece: Piece, by: number): Part {
  const move = ([x, y]: Vec2): Vec2 => [x + by, y];
  const { on, bent, outline } = part;
  return {
    ...part,
    ...(on && { on: { ...on, ...(own && on.from && { from: move(on.from) }), ...(piece.faces.includes(on.face) && { at: move(on.at) }) } }),
    ...(own && bent && { bent: bent.map((f) => ({ ...f, points: f.points.map(move) })) }),
    ...(own && outline && { outline: outline.map(move) }),
  };
}

/** `net` with piece `piece` laid `by` mm further right on the flat net; on the table it stays put. */
export function shiftPiece(net: CustomNet, piece: Piece, by: number): CustomNet {
  const corners = new Set(piece.faces.flatMap((f) => net.pages[f].corners));
  const pick = <T,>(all: Record<string, T>, keep: (k: string) => boolean) => Object.fromEntries(Object.entries(all).filter(([k]) => keep(k)));
  const mine = (w: { face: string }) => piece.faces.includes(w.face);
  const moved = shifted(
    {
      ...net,
      points: pick(net.points, (k) => corners.has(k)),
      ...(net.holes && { holes: net.holes.filter(mine) }),
      ...(net.lines && { lines: net.lines.filter(mine) }),
      ...(net.stands && { stands: pick(net.stands, (k) => k === piece.root) }),
    },
    [by, 0],
  );
  return {
    ...net,
    points: { ...net.points, ...moved.points },
    ...(net.holes && { holes: [...net.holes.filter((w) => !mine(w)), ...moved.holes!] }),
    ...(net.lines && { lines: [...net.lines.filter((l) => !mine(l)), ...moved.lines!] }),
    ...(net.stands && { stands: { ...net.stands, ...moved.stands } }),
    ...(net.parts && { parts: Object.fromEntries(Object.entries(net.parts).map(([root, p]) => [root, shiftPart(p, root === piece.root, piece, by)])) }),
    poses: { ...net.poses, [piece.root]: mul(net.poses?.[piece.root] ?? IDENTITY, translation([-by, 0, 0])) },
  };
}

/** `net` with those of its other pieces that lie, flaps and all, where object `id` now does laid out again to the right of it all; on the table they stay put. */
function makeRoom(net: CustomNet, id: string): CustomNet {
  const t = customToTemplate(net);
  const pieces = netPieces(t);
  const mine = pieces.find((p) => p.faces.includes(wallPage(id, FRONT)))!;
  const own = boxOf(t, mine.root);
  let right = Math.max(...pieces.map((p) => boxOf(t, p.root).maxX));
  let out = net;
  for (const piece of pieces) {
    const b = boxOf(t, piece.root);
    if (piece === mine || !meet(own, b)) continue;
    const by = Math.ceil(right + BESIDE - b.minX);
    right = b.maxX + by;
    out = shiftPiece(out, piece, by);
  }
  return out;
}

/** `net` with `part`, an object laid out as a net of its own, in it as well; `pose` where it stands: it folds round its root. */
function joined(net: CustomNet, part: CustomNet, pose: Mat): CustomNet {
  const list = <T,>(a?: T[], b?: T[]) => [...(a ?? []), ...(b ?? [])];
  const [closures, flaps, holes] = [list(net.closures, part.closures), list(net.flaps, part.flaps), list(net.holes, part.holes)];
  return {
    ...net,
    points: { ...net.points, ...part.points },
    pages: { ...net.pages, ...part.pages },
    ...((net.rounds || part.rounds) && { rounds: { ...net.rounds, ...part.rounds } }),
    ...((net.closures || closures.length) && { closures }),
    ...((net.flaps || flaps.length) && { flaps }),
    ...((net.holes || holes.length) && { holes }),
    ...((net.stands || part.stands) && { stands: { ...net.stands, ...part.stands } }),
    poses: { ...net.poses, [part.root]: pose },
    objects: list(net.objects, part.objects),
  };
}

/** `net` without anything of object `id`; its root may be gone. */
function without(net: CustomNet, id: string): CustomNet {
  const mine = (page: string) => page.startsWith(cartonPage(id, ""));
  const rest = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([k]) => !mine(k)));
  return {
    ...removePages(net, pagesOf(net, id)),
    ...(net.closures && { closures: net.closures.filter((c) => !mine(c.page)) }),
    ...(net.poses && { poses: rest(net.poses) }),
    ...(net.stands && { stands: rest(net.stands) }),
    objects: net.objects?.filter((o) => o.id !== id),
  };
}

/** A custom net with a carton of `style` standing to the right of everything, and its id. */
export function addObject(net: CustomNet, style: CartonStyle): { net: CustomNet; id: string } {
  const id = newId("o");
  const part = layCarton(newCarton(style, id));
  const [all, own] = [netBounds(customToTemplate(net)), netBounds(customToTemplate(part))];
  return { net: joined(net, shifted(part, [Math.ceil(all.maxX + BESIDE - own.minX), Math.round(all.minY - own.minY)]), IDENTITY), id };
}

/** `net` with an object worked out again as `next`, where it stood, but for its front's bottom left corner moved `by` mm right and in. */
function relaid(net: CustomNet, next: Carton, by: Vec2 = [0, 0]): CustomNet {
  const t = customToTemplate(net);
  const front = wallPage(next.id, FRONT);
  const was = standing(t, posed(t).get(front)!, next.id);
  const old = boxOf(t, netPieces(t).find((p) => p.faces.includes(front))!.root);
  const rest = without(net, next.id);
  const all = laidIn(rest, next, was, old, by);
  // Its pages and corners in the order they were, new ones last: numbers stay on the pages they were on.
  const kept = Object.keys(net.pages).filter((k) => all.pages[k]);
  const pages = Object.fromEntries([...kept, ...Object.keys(all.pages).filter((k) => !net.pages[k])].map((k) => [k, all.pages[k]]));
  const objects = net.objects!.map((o) => (o.id === next.id ? next : o));
  return makeRoom({ ...all, pages, objects }, next.id);
}

/**
 * `rest`, a net without object `next`, with it in: its front's bottom left corner `by` mm right and in from where `was` says,
 * standing the same way, and on the flat net where the box `old` was.
 */
function laidIn(rest: CustomNet, next: Carton, was: ReturnType<typeof standing>, old: Bounds, by: Vec2 = [0, 0]): CustomNet {
  const laid = layCarton(next);
  const own = netBounds(customToTemplate(laid));
  const part = shifted(laid, [Math.round(old.minX - own.minX), Math.round(old.minY - own.minY)]);
  const pt = customToTemplate(part);
  const now = standing(pt, posed(pt).get(wallPage(next.id, FRONT))!, next.id);
  // The turn that takes the ways right, up and in as laid out to those it stood at, then the corner to its place.
  const turn = [0, 1, 2].map((i) => [0, 1, 2].map((j) => was.right[i] * now.right[j] + was.up[i] * now.up[j] + was.into[i] * now.into[j]));
  const pose = [0, 1, 2].flatMap((i) => {
    const to = was.at[i] + was.right[i] * by[0] + was.into[i] * by[1];
    return [...turn[i], to - turn[i].reduce((sum, v, j) => sum + v * now.at[j], 0)];
  });
  const all = joined(rest, part, pose);
  return { ...all, root: rest.pages[rest.root] ? rest.root : part.root };
}

/**
 * The net with the box that edge `at` is on the end of made an object with a gable and its handle on that end, which no
 * closure is worked out for; or why it can't be.
 * Its size and what closes its other end are read off it, and its walls stay where they stand.
 */
export function lidOn(net: CustomNet, at: EndRef): { net: CustomNet; id: string } | string {
  const t = customToTemplate(net);
  const is = (e: EndEdge) => e.face === at.page && e.edge === at.edge;
  const box = boxesOf(t).find((b) => b.ends.some((e) => e.edges.some(is)));
  if (!box) return "It needs four walls round it";
  if (box.ends.length < 2) return "Its walls would have to be rectangles";
  const [top, below] = box.ends[0].edges.some(is) ? box.ends : [box.ends[1], box.ends[0]];
  const pages = boxPages(t, box, top, below);
  if (!pages) return "Another page hangs on this box";

  const world = posed(t);
  const point = (face: string, p: Vec2) => apply(world.get(face)!, [p[0], p[1], 0]);
  const middle = (e: EndEdge): Vec3 => {
    const [a, b] = [point(e.face, e.a), point(e.face, e.b)];
    return a.map((v, i) => (v + b[i]) / 2) as Vec3;
  };
  const minus = (a: Vec3, b: Vec3) => a.map((v, i) => v - b[i]) as Vec3;
  const unit = (v: Vec3) => v.map((x) => x / Math.hypot(...v)) as Vec3;
  /** The walls' edges round an end, wall by wall in the ring's order, and the ways out from the box through each wall. */
  const round = (end: BoxEnd) => box.walls.map((id) => end.edges.find((e) => e.face === id)!);
  const [rim, foot] = [round(top), round(below)];
  const across = (i: number) => minus(middle(foot[i]), middle(foot[(i + 2) % 4]));
  // The front is the wall that faces the way an object just added does.
  const front = [0, 1, 2, 3].reduce((x, y) => (unit(across(y))[1] > unit(across(x))[1] + 1e-6 ? y : x));
  const up = unit(minus(middle(rim[front]), middle(foot[front])));
  const out = unit(across(front));
  // To the right as seen from outside; the flat net's y runs down, so out goes before up.
  const right: Vec3 = [out[1] * up[2] - out[2] * up[1], out[2] * up[0] - out[0] * up[2], out[0] * up[1] - out[1] * up[0]];
  const along = (p: Vec3) => p[0] * right[0] + p[1] * right[1] + p[2] * right[2];
  const { face, a, b } = foot[front];
  const corner = [point(face, a), point(face, b)].sort((p, q) => along(p) - along(q))[0];
  const was = { at: corner, right, up, into: out.map((v) => -v) as Vec3 };

  /** Which wall of the object wall `id` becomes: round from the back by the left. */
  const step = along(middle(foot[(front + 1) % 4])) > along(middle(foot[front])) ? 1 : -1;
  const sideOf = (id: string) => (FRONT + step * (box.walls.indexOf(id) - front) + 8) % 4;
  const closed = closureOn(net, { page: foot[0].face, edge: foot[0].edge });
  const tree = foldTree(t);
  const hangs = below.edges.find((e) => tree.get(below.cover ?? "")?.parent === e.face)?.face;
  // No object has a mailer's lid below: a tuck flap comes nearest.
  const bottom: Carton["bottom"] = closed
    ? { kind: closed.kind === "mailer" ? "tuck" : closed.kind, side: sideOf(closed.page) }
    : { kind: below.cover ? "plain" : "open", side: hangs ? sideOf(hangs) : FRONT };

  const mm = (v: Vec3) => Math.round(Math.hypot(...v) * 1000) / 1000;
  const id = newId("o");
  const made: Carton = { ...newCarton("gable", id, [mm(across((front + 1) % 4)), mm(across(front)), mm(minus(middle(rim[front]), middle(foot[front])))]), bottom };
  const least = smallest(made);
  const next = { ...made, size: made.size.map((v, i) => Math.max(v, least[i])) as Carton["size"] };
  const piece = netPieces(t).find((p) => p.faces.includes(face))!;
  const gone = removePages(net, pages);
  const mine = new Set(pages);
  const poses = Object.fromEntries(Object.entries(net.poses ?? {}).filter(([k]) => !mine.has(k)));
  const stands = Object.fromEntries(Object.entries(net.stands ?? {}).filter(([k]) => !mine.has(k)));
  const rest: CustomNet = { ...gone, ...(net.closures && { closures: net.closures.filter((c) => !mine.has(c.page)) }), ...(net.poses && { poses }), ...(net.stands && { stands }) };
  return { net: makeRoom(laidIn(rest, next, was, boxOf(t, piece.root)), id), id };
}

/** Every page of the piece `box` is: its walls, what closes its ends and all that hangs on `top`; null where anything else hangs on it. */
function boxPages(t: NetTemplate, box: Box, top: BoxEnd, below: BoxEnd): string[] | null {
  const piece = netPieces(t).find((p) => p.faces.includes(box.walls[0]))!;
  const mine = new Set([...box.walls, ...[top, below].flatMap((e) => (e.cover ? [e.cover] : []))]);
  const folds = classifyEdges(t).flatMap((e) => (e.kind === "fold" && e.other ? [[e, e.other], [e.other, e]] : []));
  const over = folds.filter(([e]) => top.edges.some((x) => x.face === e.face && x.edge === e.edge)).map(([, o]) => o.face);
  for (const id of over) {
    mine.add(id);
    // What hangs on that in turn.
    for (const [e, o] of folds) if (e.face === id && !mine.has(o.face)) over.push(o.face);
  }
  return piece.faces.every((id) => mine.has(id)) ? [...mine] : null;
}

/** The net with object `id` pulled at `side` until it measures `mm` that way, as near as it can be made; the side across stays. */
export function resizeObject(net: CustomNet, id: string, side: CartonSide, mm: number): CustomNet {
  const o = objectById(net, id);
  if (!o) return net;
  const k = axisOf(side);
  const size = [...o.size] as Carton["size"];
  size[k] = Math.min(LARGEST, Math.max(smallest(o)[k], mm));
  const grown = size[k] - o.size[k];
  if (!grown) return net;
  return relaid(net, { ...o, size }, [side === "left" ? -grown : 0, side === "front" ? -grown : 0]);
}

/** The net with object `id` closed by `kind` at its top or bottom. */
export function setObjectEnd(net: CustomNet, id: string, end: "top", kind: TopKind): CustomNet;
export function setObjectEnd(net: CustomNet, id: string, end: "bottom", kind: BottomKind): CustomNet;
export function setObjectEnd(net: CustomNet, id: string, end: "top" | "bottom", kind: TopKind | BottomKind): CustomNet {
  const o = objectById(net, id);
  if (!o || o[end].kind === kind) return net;
  const next = { ...o, [end]: { ...o[end], kind } } as Carton;
  const least = smallest(next);
  return relaid(net, { ...next, size: next.size.map((v, i) => Math.max(v, least[i])) as Carton["size"] });
}

/** Whether what closes object `o` at its top or bottom can be turned: a gable's handle only runs along the long walls. */
export function turnsEnd(o: Carton, end: "top" | "bottom"): boolean {
  if (o[end].kind === "gable") return o.size[0] === o.size[1];
  return !["plain", "open", "tray"].includes(o[end].kind);
}

/** The net with what closes object `id` at its top or bottom hung from the next wall it can hang from. */
export function turnObjectEnd(net: CustomNet, id: string, end: "top" | "bottom"): CustomNet {
  const o = objectById(net, id);
  if (!o) return net;
  // A snap-lock's recess is always on a long wall.
  const [w, d] = o.size;
  const step = o[end].kind === "snap" && w !== d ? 2 : 1;
  return relaid(net, { ...o, [end]: { ...o[end], side: (o[end].side + step) % 4 } });
}

/** The net with object `id` as plain pages from now on, their corners and folds free to change. */
export const freeObject = (net: CustomNet, id: string): CustomNet => ({ ...net, objects: net.objects?.filter((o) => o.id !== id) });

/** The net without object `id`. */
export const removeObject = without;
