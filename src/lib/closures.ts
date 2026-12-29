// Closing the ends of a custom net's boxes: a snap-lock, or a page with a tuck flap or a mailer's ears, or a gable. What closed the end before gives way,
// and the walls stay where they are.

import { boxesOf, endWith, flapsOf, type BoxEnd, type Closure, type ClosureKind } from "./boxes";
import { apply, classifyEdges, type NetTemplate, type Vec2 } from "./net";
import { hangGable } from "./gable";
import { keepFolds, netPieces, posed } from "./pieces";
import { SNAP_SMALLEST } from "./snapLock";
import { customToTemplate, fillHole, newId, overlap, removePages, type CustomNet } from "./templates";

/** An edge of a wall along an end: it names that end. */
export type EndRef = { page: string; edge: number };

const NO_ROOM = "It would lie over another page on the flat net";

/** The end that edge is on, its edges from that one on; null where it is on none. */
export const endAt = (net: CustomNet, at: EndRef): BoxEnd | null => endWith(customToTemplate(net), at.page, at.edge);

const on = (end: BoxEnd) => (c: Closure) => end.edges.some((e) => e.face === c.page && e.edge === c.edge);

/** The closure on the end that edge is on, if it fits. */
export function closureOn(net: CustomNet, at: EndRef): Closure | null {
  if (!net.closures?.length) return null;
  const t = customToTemplate(net);
  const end = endWith(t, at.page, at.edge);
  return (end && net.closures.find((c) => on(end)(c) && flapsOf(t, c))) ?? null;
}

/** What the end that edge is on is closed with, a plain page or nothing being null. */
export const closureAt = (net: CustomNet, at: EndRef): ClosureKind | null => closureOn(net, at)?.kind ?? null;

/** `net` without the closures that no longer fit its walls. */
export function settleClosures(net: CustomNet): CustomNet {
  if (!net.closures?.length) return net;
  const t = customToTemplate(net);
  const closures = net.closures.filter((c) => flapsOf(t, c));
  return closures.length === net.closures.length ? net : { ...net, closures };
}

/**
 * The net without what closes `end`, its pages and flaps, every other page staying where it is; or why that can't be. With
 * `whole`, what hangs on those pages goes with them, as the rims on a lid do.
 */
function cleared(net: CustomNet, end: BoxEnd, whole = false): CustomNet | string {
  const walls = new Set(end.edges.map((e) => e.face));
  const edges = new Set(end.edges.map((e) => `${e.face}:${e.edge}`));
  const t = customToTemplate(net);
  const gone = new Set(end.cover ? [end.cover] : []);
  for (const e of classifyEdges(t)) {
    if (e.kind !== "fold" || !e.other) continue;
    if (edges.has(`${e.face}:${e.edge}`)) gone.add(e.other.face);
    if (edges.has(`${e.other.face}:${e.other.edge}`)) gone.add(e.face);
  }
  if (whole) {
    const folds = classifyEdges(t).flatMap((e) => (e.kind === "fold" && e.other ? [[e.face, e.other.face], [e.other.face, e.face]] : []));
    /** All that hangs together with page `id` but for the walls and what goes anyway. */
    const beyond = (id: string) => {
      const found = [id];
      for (const at of found) for (const [a, b] of folds) if (a === at && !gone.has(b) && !found.includes(b)) found.push(b);
      return found;
    };
    const next = folds.filter(([a, b]) => gone.has(a) && !gone.has(b) && !walls.has(b)).map(([, b]) => beyond(b));
    for (const ids of next) if (!ids.some((id) => walls.has(id))) ids.forEach((id) => gone.add(id));
  }
  const open = { ...net, closures: net.closures?.filter((c) => !on(end)(c)) };
  if (!gone.size) return open;
  const world = posed(t);
  const { walls: ring, joints } = boxesOf(t).find((b) => b.ends.some((x) => x.edges.every((e) => edges.has(`${e.face}:${e.edge}`))))!;
  const seams = ring.map((page, i) => [{ page, edge: joints[i].edge }, { page: ring[(i + 1) % 4], edge: joints[i].next }] as const);
  const mine = netPieces(t).find((p) => p.faces.includes(end.edges[0].face))!;
  let next = removePages(open, [...gone]);

  // Walls that hung on what is gone hang on the wall beside them instead, where the two are glued.
  const loose = () => netPieces(customToTemplate(next)).filter((p) => p.faces.some((id) => mine.faces.includes(id)));
  for (let parts = loose(); parts.length > 1; parts = loose()) {
    if (parts.some((p) => !p.faces.some((id) => walls.has(id)))) return "That would cut the net in two";
    const hung = hang(next, parts.map((p) => p.faces), end.edges[0].face, seams);
    if (!hung) return NO_ROOM;
    next = hung;
  }
  // Folded round one of its walls from now on, unless the page it folded round is still there.
  if (!next.pages[mine.root]) {
    const root = end.edges[0].face;
    const poses = Object.fromEntries(Object.entries(next.poses ?? {}).filter(([id]) => id !== mine.root));
    next = { ...next, ...(net.root === mine.root && { root }), poses: { ...poses, [root]: world.get(root)! } };
  }
  // Each page's fold is from the page it now hangs on: the angle the two stand at.
  return keepFolds(net, next);
}

/**
 * The net with one of `parts` hung on the one with page `main`, where a wall of each meets the other's once folded (`seams`);
 * null where there is no room for any.
 */
function hang(net: CustomNet, parts: string[][], main: string, seams: (readonly [EndRef, EndRef])[]): CustomNet | null {
  const still = parts.find((p) => p.includes(main))!;
  for (const [stay, off] of seams.flatMap(([p, q]) => [[p, q], [q, p]])) {
    const move = parts.find((p) => p.includes(off.page))!;
    if (!still.includes(stay.page) || move === still) continue;
    const ends = (e: EndRef) => {
      const { corners } = net.pages[e.page];
      return [corners[e.edge], corners[(e.edge + 1) % corners.length]];
    };
    // Two pages, both printed side up, run along the edge they share opposite ways.
    const [[a, b], [d, c]] = [ends(stay), ends(off)];
    const [A, B, C, D] = [a, b, c, d].map((p) => net.points[p]);
    const turn = Math.atan2(B[1] - A[1], B[0] - A[0]) - Math.atan2(D[1] - C[1], D[0] - C[0]);
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const round = (v: number) => Math.round(v * 100) / 100;
    const to = ([x, y]: Vec2): Vec2 => [round(A[0] + (x - C[0]) * cos - (y - C[1]) * sin), round(A[1] + (x - C[0]) * sin + (y - C[1]) * cos)];
    // Corners of their own: one that other pages share stays with them.
    const ids = new Map([[c, a], [d, b]]);
    const points = { ...net.points };
    const rounds = { ...net.rounds };
    const pages = { ...net.pages };
    for (const id of move)
      pages[id] = {
        ...net.pages[id],
        corners: net.pages[id].corners.map((k) => {
          if (!ids.has(k)) {
            const made = newId("p");
            ids.set(k, made);
            points[made] = to(net.points[k]);
            if (rounds[k]) rounds[made] = rounds[k];
          }
          return ids.get(k)!;
        }),
      };
    const outline = (id: string) => pages[id].corners.map((k) => points[k]);
    if (move.some((id) => Object.keys(pages).some((o) => !move.includes(o) && overlap(outline(id), outline(o))))) continue;
    const used = new Set(Object.values(pages).flatMap((p) => p.corners));
    const kept = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([k]) => used.has(k)));
    return { ...net, points: kept(points), pages, ...(net.rounds && { rounds: kept(rounds) }) };
  }
  return null;
}

/**
 * The net with the end that edge is on closed by `kind`, or by nothing; or why it can't be. The closure hangs from the wall
 * asked for where it can: a snap-lock's recess goes on a long wall, and a tuck flap keeps the page already closing the end
 * from one wall unless `move` asks for another. A second tuck flap hangs across from the first. A mailer's lid goes on likewise.
 */
export function setClosure(net: CustomNet, at: EndRef, kind: ClosureKind | null, move = false): CustomNet | string {
  const end = endAt(net, at);
  if (!end) return "It needs four walls round it";
  const others = net.closures?.filter((c) => !on(end)(c)) ?? [];
  const now = closureOn(net, at)?.kind;
  const whole = now === "gable";
  if (!kind) return now === "snap" ? { ...net, closures: others } : cleared(net, end, whole);
  const made = (n: CustomNet, page: string, edge: number): CustomNet | null => {
    const c: Closure = { kind, page, edge };
    const next = { ...n, closures: [...others, c] };
    return flapsOf(customToTemplate({ ...n, closures: [] }), c) && settleClosures(next).closures?.length === next.closures.length ? next : null;
  };
  const long = (i: number) => Math.hypot(end.edges[i].b[0] - end.edges[i].a[0], end.edges[i].b[1] - end.edges[i].a[1]);
  if (kind !== "snap" && kind !== "gable" && !move) {
    const kept = end.cover && end.edges.map((e) => made(net, e.face, e.edge)).find(Boolean);
    if (kept) return kept;
  }
  const open = cleared(net, end, whole || kind === "mailer" || kind === "gable");
  if (typeof open === "string") return open;
  if (kind === "snap") {
    if (Math.min(long(0), long(1)) < SNAP_SMALLEST) return "That end is too small for a snap-lock";
    const { face, edge } = end.edges[long(0) >= long(1) - 0.05 ? 0 : 1];
    return made(open, face, edge) ?? NO_ROOM;
  }
  if (kind === "gable") {
    // Its handle runs along the long walls, or on a square either way.
    const from = long(0) >= long(1) - 0.05 ? 0 : 1;
    for (const i of !move && Math.abs(long(0) - long(1)) < 0.05 ? [from, 1 - from] : [from]) {
      const edges = [0, 1, 2, 3].map((k) => end.edges[(i + k) % 4]) as BoxEnd["edges"];
      const hung = hangGable(open, { ...end, edges });
      const next = hung && made(hung, edges[0].face, edges[0].edge);
      if (next) return next;
    }
    return NO_ROOM;
  }
  // The wall asked for first, or the one across from where the other end's tuck flap hangs, then the next ones round, wherever
  // its page has room on the flat net.
  const other = move ? -1 : end.edges.findIndex((e) => others.some((c) => c.kind !== "snap" && c.page === e.face));
  const from = other < 0 ? 0 : other + 2;
  for (const { face, edge } of [0, 1, 2, 3].map((k) => end.edges[(from + k) % 4])) {
    const filled = fillHole(open, face, edge);
    const next = filled && made(filled.net, face, edge);
    if (next) return next;
  }
  return NO_ROOM;
}

/** The net with the closure on the end that edge is on moved round to hang from the next wall it can; or why it can't be. */
export function turnClosure(net: CustomNet, at: EndRef): CustomNet | string {
  const now = closureOn(net, at);
  if (!now) return net;
  const end = endAt(net, now)!;
  // Turned half round, a gable is the same.
  for (const e of now.kind === "gable" ? end.edges.slice(1, 2) : end.edges.slice(1)) {
    const next = setClosure(net, { page: e.face, edge: e.edge }, now.kind, true);
    if (typeof next !== "string" && !next.closures!.some((c) => c.page === now.page && c.edge === now.edge)) return next;
  }
  return NO_ROOM;
}

/** Whether the closure on the end that edge is on can be turned: a gable's handle only runs along the long walls. */
export function turnsClosure(net: CustomNet, at: EndRef): boolean {
  const c = closureOn(net, at);
  if (c?.kind !== "gable") return !!c;
  const [a, b] = endAt(net, c)!.edges.map((e) => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]));
  return Math.abs(a - b) < 0.05;
}

/** Which way `end` faces as the net stands in the editor, up being -z: to the side for a box that lies. */
export function facing(net: NetTemplate, end: BoxEnd): "up" | "down" | "side" {
  const m = posed(net);
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  // Its walls run away from it, each along the edge beside its own.
  const { face, edge } = end.edges[0];
  const pts = faces.get(face)!.points;
  const [to, from] = [1, 2].map((k) => pts[(edge + k) % pts.length]).map((p) => apply(m.get(face)!, [p[0], p[1], 0]));
  const way = to.map((v, i) => v - from[i]);
  const down = way[2] / Math.hypot(...way);
  return down > 0.5 ? "down" : down < -0.5 ? "up" : "side";
}
