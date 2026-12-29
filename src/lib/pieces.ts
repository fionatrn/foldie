// Nets of more than one piece: each piece is cut out on its own and folded around its own root page.

import { apply, centroid, classifyEdges, foldTransforms, foldTree, IDENTITY, mul, netBounds, translation, type Mat, type NetTemplate, type Vec2, type Vec3 } from "./net";
import { quatFromMat, quatSlerp, quatToMat } from "./orbit";
import { customToTemplate, newId, type CustomNet, type Part } from "./templates";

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
    moons: own(net.moons),
    pieces: undefined,
  };
}

/** What of `net` shows folded `progress` of the way: all of it flat; once folding, all but its flat-only pieces, the bent ones as they bend. */
export function inView(net: NetTemplate, progress: number): NetTemplate {
  const flat = new Set(net.pieces?.filter((p) => p.flatOnly || p.bent).map((p) => p.root));
  if (progress <= 0 || !flat.size) return net;
  const gone = new Set(netPieces(net).flatMap((p) => (flat.has(p.root) ? p.faces : [])));
  const kept = <T extends { face: string }>(list?: T[]) => list && list.filter((x) => !gone.has(x.face));
  const bent = net.pieces?.flatMap((p) => {
    const page = net.faces.find((f) => f.id === p.root);
    return p.bent?.length && page ? [{ info: { ...p, root: p.bent[0].id, bent: undefined }, faces: p.bent.map((f) => ({ ...f, page })) }] : [];
  });
  return {
    ...net,
    faces: [...net.faces.filter((f) => !gone.has(f.id)), ...(bent ?? []).flatMap((b) => b.faces)],
    tabs: kept(net.tabs)!,
    slots: kept(net.slots),
    windows: kept(net.windows),
    lines: kept(net.lines),
    profiles: kept(net.profiles),
    locks: kept(net.locks),
    moons: kept(net.moons),
    pieces: net.pieces && [...net.pieces.filter((p) => !flat.has(p.root)), ...bent!.map((b) => b.info)],
  };
}

/** Room (mm) between a custom net and a piece added beside it. */
const BESIDE = 20;

/** A custom net with a new piece: one square page, as big as the net's first page is wide, to the right of everything, flaps too. */
export function addPiece(net: CustomNet): { net: CustomNet; id: string } {
  const all = Object.values(net.points);
  const right = netBounds(customToTemplate(net)).maxX;
  const top = Math.min(...all.map((p) => p[1]));
  const first = Object.values(net.pages)[0]?.corners.map((c) => net.points[c]) ?? [];
  const size = first.length ? Math.round(Math.max(...first.map((p) => p[0])) - Math.min(...first.map((p) => p[0]))) || 50 : 50;
  const x = Math.ceil(right) + BESIDE;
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

/**
 * Where every page of `net` is in the editor, folded: each piece where it was put, brought down onto the table so its lowest
 * corner rests on it (the shape stands up out of the table towards -z). A glued-on piece comes down with its page.
 */
export function placed(net: NetTemplate): Map<string, Mat> {
  const folded = posed(net);
  const pieces = netPieces(net);
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const drop = new Map<string, number>();
  const dropOf = (root: string): number => {
    const known = drop.get(root);
    if (known !== undefined) return known;
    const on = net.pieces?.find((p) => p.root === root)?.on;
    const host = on && pieces.find((p) => p.faces.includes(on.face));
    drop.set(root, 0);
    let dz = 0;
    if (host && host.root !== root) dz = dropOf(host.root);
    else {
      const piece = pieces.find((p) => p.root === root);
      const zs = (piece?.faces ?? []).flatMap((id) => faces.get(id)!.points.map((q) => apply(folded.get(id)!, [q[0], q[1], 0])[2]));
      dz = zs.length ? -Math.max(...zs) : 0;
    }
    drop.set(root, dz);
    return dz;
  };
  const out = new Map<string, Mat>();
  for (const piece of pieces) {
    const down = translation([0, 0, dropOf(piece.root)]);
    for (const id of piece.faces) out.set(id, mul(down, folded.get(id)!));
  }
  return out;
}

/**
 * Where every page of `net` is with folds at `progress`, standing as in the editor: flat it lies as it was laid out, and as it
 * folds each piece turns and moves to where it was put there. So the way up in the editor is the way up everywhere.
 */
export function stood(net: NetTemplate, progress: number): Map<string, Mat> {
  const folded = foldTransforms(net, progress);
  if (progress <= 0 || !net.pieces?.some((p) => p.pose)) return folded;
  const [full, end] = [foldTransforms(net, 1), placed(net)];
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const out = new Map<string, Mat>();
  for (const piece of netPieces(net)) {
    // What the editor does to the whole piece once folded: the turn and move that take its root page there.
    const put = mul(end.get(piece.root)!, inverse(full.get(piece.root)!));
    const [cx, cy] = centroid(faces.get(piece.root)!.points);
    const from: Vec3 = [cx, cy, 0];
    const to = apply(put, from);
    const turn = quatToMat(quatSlerp([1, 0, 0, 0], quatFromMat(put), progress));
    const move = translation(from.map((v, i) => v + (to[i] - v) * progress) as Vec3);
    const now = [move, turn, translation([-cx, -cy, 0])].reduce(mul);
    for (const id of piece.faces) out.set(id, mul(now, folded.get(id)!));
  }
  return out;
}

/** The turn and move that undo `m`. */
function inverse(m: Mat): Mat {
  const back: Mat = [m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0];
  return mul(back, translation([-m[3], -m[7], -m[11]]));
}

/** Where every page of `net` is folded, each piece where it was put in the editor: a glued-on one where its page is. */
export function posed(net: NetTemplate): Map<string, Mat> {
  const folded = foldTransforms(net, 1);
  const pieces = netPieces(net);
  const poseOf = (root: string, seen = new Set<string>()): Mat => {
    const info = net.pieces?.find((p) => p.root === root);
    const host = info?.on && pieces.find((p) => p.faces.includes(info.on!.face));
    if (host && host.root !== root && !seen.has(host.root)) return poseOf(host.root, seen.add(root));
    return info?.pose ?? IDENTITY;
  };
  const out = new Map<string, Mat>();
  for (const piece of pieces) {
    const pose = poseOf(piece.root);
    for (const id of piece.faces) out.set(id, mul(pose, folded.get(id)!));
  }
  return out;
}

/** The piece of a custom net that page `page` is on, and the page it folds round. */
const pieceAt = (net: CustomNet, page: string) => netPieces(customToTemplate(net)).find((p) => p.faces.includes(page));

/** A custom net with the whole piece that page `page` is on moved `by` mm over the table; its flat net stays as it is. */
export function movePiece(net: CustomNet, page: string, by: Vec2): CustomNet {
  const root = pieceAt(net, page)?.root;
  if (!root) return net;
  return putPiece(net, root, mul(translation([by[0], by[1], 0]), poseOf(customToTemplate(net), root)));
}

/** Where piece `root` was put: glued on, where that has it. */
const poseOf = (net: NetTemplate, root: string): Mat => {
  const info = net.pieces?.find((p) => p.root === root);
  return (info?.on ? posed(net).get(root) : info?.pose) ?? IDENTITY;
};

/** A custom net with piece `root` put where `pose` says; one glued on comes off. */
export function putPiece(net: CustomNet, root: string, pose: Mat): CustomNet {
  return { ...net, poses: { ...net.poses, [root]: pose }, ...(net.parts?.[root] && { parts: { ...net.parts, [root]: unglued(net.parts[root]) } }) };
}

/** A piece no longer glued where it was. One that bent there is loose from then on. */
function unglued({ on, bent, outline, ...part }: Part): Part {
  return bent ? { ...part, on, bent, outline } : part;
}

/**
 * A custom net where page `page`, the one its piece folds round, folds about its edge with page `neighbour` instead: the
 * neighbour becomes the one the piece folds round, and nothing moves. Unchanged where `page` is not that one or the two
 * share no edge.
 */
export function foldAbout(net: CustomNet, page: string, neighbour: string): CustomNet {
  const t = customToTemplate(net);
  const piece = netPieces(t).find((p) => p.faces.includes(page));
  const link = foldTree(t).get(neighbour);
  if (!piece || piece.root !== page || !link || link.parent !== page) return net;
  // The neighbour stays where it is now.
  const now = posed(t).get(neighbour)!;
  const poses = Object.fromEntries(Object.entries(net.poses ?? {}).filter(([id]) => id !== page));
  const next: CustomNet = {
    ...net,
    root: net.root === page ? neighbour : net.root,
    poses: { ...poses, [neighbour]: now },
    ...(net.stands && { stands: Object.fromEntries(Object.entries(net.stands).filter(([id]) => id !== page)) }),
    // It keeps its name under the page it folds round now, and stays where it is without being glued there.
    ...(net.parts?.[page] && {
      parts: { ...Object.fromEntries(Object.entries(net.parts).filter(([id]) => id !== page)), ...(net.parts[page].name && { [neighbour]: { name: net.parts[page].name } }) },
    }),
  };
  return keepFolds(net, next);
}

/**
 * `next`, made from `net` by folding it round other pages or taking some away, every page of it standing as it did: one that
 * hangs on another page now folds as far as the two stand to each other.
 */
export function keepFolds(net: CustomNet, next: CustomNet): CustomNet {
  const [t, n] = [customToTemplate(net), customToTemplate(next)];
  const [was, is] = [foldTree(t), foldTree(n)];
  const world = foldTransforms(t, 1);
  const pages = { ...next.pages };
  for (const [id, link] of is) {
    const [parent, child] = [link && world.get(link.parent), world.get(id)];
    if (!link || !parent || !child || was.get(id)?.parent === link.parent) continue;
    // The child's printed side as its parent has it: how far that turns about the fold, away from the parent's.
    const seen = [0, 1, 2].map((k) => parent[k] * child[2] + parent[4 + k] * child[6] + parent[8 + k] * child[10]);
    const len = Math.hypot(link.b[0] - link.a[0], link.b[1] - link.a[1]);
    const u: Vec2 = [(link.b[0] - link.a[0]) / len, (link.b[1] - link.a[1]) / len];
    const c = centroid(n.faces.find((f) => f.id === id)!.points);
    const sign = u[0] * (c[1] - link.a[1]) - u[1] * (c[0] - link.a[0]) > 0 ? -1 : 1;
    const deg = (sign * Math.atan2(u[1] * seen[0] - u[0] * seen[1], seen[2]) * 180) / Math.PI;
    pages[id] = { ...pages[id], fold: Math.round((deg < -179.999 ? 180 : deg) * 1000) / 1000 };
  }
  return { ...next, pages };
}

/**
 * The neighbour page `page` folds against when gripped at `at` (mm on the flat net) and dragged: the one across the edge
 * farthest from the grip, like a sheet lifted by one end. That neighbour and all beyond it keep still; the page folds with
 * everything else that hangs on it.
 */
/** How far `at` is from the edge from `a` to `b`, all on the flat net. */
function offEdge(at: Vec2, a: Vec2, b: Vec2): number {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const t = Math.max(0, Math.min(1, ((at[0] - a[0]) * dx + (at[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(at[0] - a[0] - dx * t, at[1] - a[1] - dy * t);
}

/** The edge of page `page` across from where it is gripped at `at` (mm on the flat net): the one farthest from the grip. */
export function farEdge(net: NetTemplate, page: string, at: Vec2): number {
  const pts = net.faces.find((f) => f.id === page)?.points ?? [];
  const off = pts.map((a, i) => offEdge(at, a, pts[(i + 1) % pts.length]));
  return off.indexOf(Math.max(...off));
}

export function foldsAgainst(net: NetTemplate, page: string, at: Vec2): string | null {
  const edges = classifyEdges(net).flatMap((e) =>
    e.kind !== "fold" || !e.other ? [] : e.face === page ? [{ id: e.other.face, a: e.a, b: e.b }] : e.other.face === page ? [{ id: e.face, a: e.a, b: e.b }] : [],
  );
  const off = ({ a, b }: { a: Vec2; b: Vec2 }) => offEdge(at, a, b);
  return edges.sort((x, y) => off(y) - off(x))[0]?.id ?? null;
}

/**
 * A custom net where page `page` folds against its neighbour `neighbour`, which keeps still: the page the piece folds round
 * is moved over to the neighbour, a page at a time, nothing moving. Unchanged where they are not neighbours in one piece.
 */
export function holdStill(net: CustomNet, page: string, neighbour: string): CustomNet {
  let now = net;
  for (let step = 0; step < Object.keys(net.pages).length; step++) {
    const tree = foldTree(customToTemplate(now));
    if (tree.get(page)?.parent === neighbour) return now;
    // From the neighbour up to the page its piece folds round; that one hands over to the next on the way.
    const path = [neighbour];
    for (let link = tree.get(neighbour); link; link = tree.get(path.at(-1)!)) path.push(link.parent);
    if (path.length < 2 || !tree.has(page)) return now;
    const next = foldAbout(now, path.at(-1)!, path.at(-2)!);
    if (next === now) return now;
    now = next;
  }
  return now;
}

/** A turn by `th` radians about the line through `p` going `u` (a unit vector). */
function turnOn(p: Vec3, u: Vec3, th: number): Mat {
  const [c, s, t] = [Math.cos(th), Math.sin(th), 1 - Math.cos(th)];
  const [x, y, z] = u;
  const r = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
  const at = (i: number) => p[i] - (r[i * 3] * p[0] + r[i * 3 + 1] * p[1] + r[i * 3 + 2] * p[2]);
  return [r[0], r[1], r[2], at(0), r[3], r[4], r[5], at(1), r[6], r[7], r[8], at(2)];
}

/**
 * The whole piece that page `page` is on turned `deg` degrees about edge `edge` of that page as it stands now: positive lifts
 * the page up off that edge, the way a sheet is stood up from the table. Its root page and where that is now.
 */
export function turnedAbout(net: NetTemplate, page: string, edge: number, deg: number): { root: string; pose: Mat } | null {
  const root = netPieces(net).find((p) => p.faces.includes(page))?.root;
  const face = net.faces.find((f) => f.id === page);
  const m = posed(net).get(page);
  if (!root || !face || !m) return null;
  const [a, b] = [face.points[edge], face.points[(edge + 1) % face.points.length]];
  const [A, B] = [apply(m, [a[0], a[1], 0]), apply(m, [b[0], b[1], 0])];
  const len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]) || 1;
  const u: Vec3 = [(B[0] - A[0]) / len, (B[1] - A[1]) / len, (B[2] - A[2]) / len];
  // Which way is up: the way a little turn takes the page's middle towards -z.
  const mid = centroid(face.points);
  const c = apply(m, [mid[0], mid[1], 0]);
  const sign = apply(turnOn(A, u, 0.01), c)[2] < c[2] ? 1 : -1;
  const pose = poseOf(net, root);
  return { root, pose: mul(turnOn(A, u, (sign * deg * Math.PI) / 180), pose) };
}

/** `net` with piece `root` put where `pose` says. */
export const withPose = (net: NetTemplate, root: string, pose: Mat): NetTemplate => ({
  ...net,
  pieces: [...(net.pieces ?? []).filter((p) => p.root !== root), { ...net.pieces?.find((p) => p.root === root), root, pose, on: undefined }],
});

/** A custom net with the whole piece that page `page` is on turned `deg` degrees about edge `edge` of that page: see `turnedAbout`. */
export function turnAbout(net: CustomNet, page: string, edge: number, deg: number): CustomNet {
  const turned = turnedAbout(customToTemplate(net), page, edge, deg);
  return turned ? putPiece(net, turned.root, turned.pose) : net;
}
