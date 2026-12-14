// Nets of more than one piece: each piece is cut out on its own and folded around its own root page.

import { foldTree, type NetTemplate, type Vec2 } from "./net";
import { customToTemplate, newId, type CustomNet } from "./templates";

export type Piece = { root: string; name: string; faces: string[] };

/** The pieces of a net, each the pages joined to its root by folds: the one with the net's root first, then as the net lists them. */
export function netPieces(net: Pick<NetTemplate, "faces" | "tabs" | "root" | "pieces">): Piece[] {
  const tree = foldTree(net);
  const rootOf = (id: string): string => {
    let at = id;
    for (let link = tree.get(at); link; link = tree.get(at)) at = link.parent;
    return at;
  };
  const byRoot = new Map<string, string[]>();
  for (const [id] of tree) byRoot.set(rootOf(id), [...(byRoot.get(rootOf(id)) ?? []), id]);
  const order = new Map(net.faces.map((f, i) => [f.id, i]));
  return [...byRoot].map(([root, faces], i) => ({
    root,
    name: net.pieces?.find((p) => p.root === root)?.name ?? `Piece ${i + 1}`,
    faces: faces.sort((a, b) => order.get(a)! - order.get(b)!),
  }));
}

/** One piece of `net` as a net of its own: its pages, their flaps, windows, lines and slots, folding around `root`. */
export function pieceNet(net: NetTemplate, root: string): NetTemplate {
  const piece = netPieces(net).find((p) => p.root === root);
  const mine = new Set(piece?.faces ?? []);
  const own = <T extends { face: string }>(list?: T[]) => list && list.filter((x) => mine.has(x.face));
  return {
    ...net,
    root,
    faces: net.faces.filter((f) => mine.has(f.id)),
    tabs: own(net.tabs)!,
    slots: own(net.slots),
    windows: own(net.windows),
    lines: own(net.lines),
    profiles: own(net.profiles),
    locks: own(net.locks),
    pieces: undefined,
  };
}

/** What of `net` shows folded `progress` of the way: all of it flat; once folding, all but its flat-only pieces. */
export function inView(net: NetTemplate, progress: number): NetTemplate {
  const flat = new Set(net.pieces?.filter((p) => p.flatOnly).map((p) => p.root));
  if (progress <= 0 || !flat.size) return net;
  const gone = new Set(netPieces(net).flatMap((p) => (flat.has(p.root) ? p.faces : [])));
  const kept = <T extends { face: string }>(list?: T[]) => list && list.filter((x) => !gone.has(x.face));
  return {
    ...net,
    faces: net.faces.filter((f) => !gone.has(f.id)),
    tabs: kept(net.tabs)!,
    slots: kept(net.slots),
    windows: kept(net.windows),
    lines: kept(net.lines),
    profiles: kept(net.profiles),
    locks: kept(net.locks),
    pieces: net.pieces?.filter((p) => !flat.has(p.root)),
  };
}

/** Room (mm) between a custom net and a piece added beside it. */
const BESIDE = 20;

/** A custom net with a new piece: one square page, as big as the net's first page is wide, to the right of everything. */
export function addPiece(net: CustomNet): { net: CustomNet; id: string } {
  const all = Object.values(net.points);
  const right = Math.max(...all.map((p) => p[0]));
  const top = Math.min(...all.map((p) => p[1]));
  const first = Object.values(net.pages)[0]?.corners.map((c) => net.points[c]) ?? [];
  const size = first.length ? Math.round(Math.max(...first.map((p) => p[0])) - Math.min(...first.map((p) => p[0]))) || 50 : 50;
  const x = right + BESIDE;
  const square: Vec2[] = [
    [x, top],
    [x + size, top],
    [x + size, top + size],
    [x, top + size],
  ];
  const points = { ...net.points };
  const corners = square.map((p) => {
    const id = newId("p");
    points[id] = p;
    return id;
  });
  const id = newId("g");
  return { net: { ...net, points, pages: { ...net.pages, [id]: { corners, fold: 90 } } }, id };
}

/** A custom net with the whole piece that page `page` is on moved `by` mm: its corners, and no one else's. */
export function movePiece(net: CustomNet, page: string, by: Vec2): CustomNet {
  const piece = netPieces(customToTemplate(net)).find((p) => p.faces.includes(page));
  const corners = new Set((piece?.faces ?? []).flatMap((f) => net.pages[f]?.corners ?? []));
  const points = { ...net.points };
  for (const c of corners) points[c] = [points[c][0] + by[0], points[c][1] + by[1]];
  return { ...net, points };
}
