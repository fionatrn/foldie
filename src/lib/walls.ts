// Double walls, as the folded preview shows them: a page folded back (180°) onto the one before it would lie in the
// same plane as it and not show. For the picture only, it stands a card's thickness off it, a narrow rim between them.

import { centroid, foldTree, type NetTemplate, type Vec2 } from "./net";

/**
 * How far (mm) a page folded back along a fold `len` mm long stands off the one before it in the picture: wider than card
 * is, so the two layers show, and more on a bigger wall.
 */
export const wallGap = (len: number) => Math.min(8, Math.max(3, len * 0.08));
/** A fold this far or more is a fold back. */
const BACK = 179;

/**
 * The net as the folded preview draws it: each page folded back moved `gap` (or a `wallGap`) off the page before it, with every
 * page hanging off it, and a rim page (`parent~page`) put between the two, folding square to each. Its windows, lines and slots
 * go with it. A net with no page folded back is handed back as it is. `only` picks which of the pages folded back move.
 */
export function withWallGaps(net: NetTemplate, gap?: number, only?: (id: string) => boolean): NetTemplate {
  const tree = foldTree(net);
  // Held together by a half-moon lock, the two lie on each other.
  const locked = new Set(net.moons?.flatMap((m) => [m.lid, m.face]));
  // So does a page with a layer of its own (a flap's id has a ~: a double wall's stands off its page).
  const flush = (f: (typeof net.faces)[number]) => !!f.layer && !f.id.includes("~");
  const backs = net.faces.filter((f) => (f.fold ?? 90) >= BACK && tree.get(f.id) && !locked.has(f.id) && !flush(f) && (!only || only(f.id)));
  if (!backs.length) return net;
  const shift = new Map<string, Vec2>();
  const rims: NetTemplate["faces"] = [];
  const turned = new Set<string>();
  for (const f of backs) {
    const link = tree.get(f.id)!;
    const [a, b] = [link.a, link.b];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let n: Vec2 = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
    const c = centroid(f.points);
    if ((c[0] - a[0]) * n[0] + (c[1] - a[1]) * n[1] < 0) n = [-n[0], -n[1]];
    const g = gap ?? wallGap(len);
    const by: Vec2 = [n[0] * g, n[1] * g];
    // Moved with what it already moves with, if a page before it was folded back too.
    const before = shift.get(link.parent) ?? [0, 0];
    const [pa, pb]: Vec2[] = [
      [a[0] + before[0], a[1] + before[1]],
      [b[0] + before[0], b[1] + before[1]],
    ];
    rims.push({
      id: `${link.parent}~${f.id}`,
      name: `${f.name} rim`,
      points: [pa, pb, [pb[0] + by[0], pb[1] + by[1]], [pa[0] + by[0], pa[1] + by[1]]],
      fold: 90,
      // Under a lid that closes the box: the two are in one plane, and which showed was chance.
      layer: -1,
      hinge: { parent: link.parent, a: pa, b: pb },
    });
    turned.add(f.id);
    // The page and every page hanging off it.
    for (const g of net.faces) {
      for (let x: string | undefined = g.id; x; x = tree.get(x)?.parent) {
        if (x !== f.id) continue;
        const had = shift.get(g.id) ?? before;
        shift.set(g.id, [had[0] + by[0], had[1] + by[1]]);
        break;
      }
    }
  }
  const move = (id: string, p: Vec2): Vec2 => {
    const s = shift.get(id);
    return s ? [p[0] + s[0], p[1] + s[1]] : p;
  };
  const faces = net.faces.map((f) => {
    if (!shift.has(f.id)) return f;
    const moved = { ...f, points: f.points.map((p) => move(f.id, p)) };
    if (turned.has(f.id)) {
      // Square off the rim, so the two make the fold back between them; it hangs off the rim's far edge.
      const rim = rims.find((r) => r.id.endsWith(`~${f.id}`))!;
      return { ...moved, fold: 90, hinge: { parent: rim.id, a: rim.points[3], b: rim.points[2] } };
    }
    return f.hinge ? { ...moved, hinge: { ...f.hinge, a: move(f.id, f.hinge.a), b: move(f.id, f.hinge.b) } } : moved;
  });
  return {
    ...net,
    faces: [...faces, ...rims],
    windows: net.windows?.map((w) => {
      const [x, y] = move(w.face, [w.x, w.y]);
      return { ...w, x, y };
    }),
    lines: net.lines?.map((l) => ({ ...l, a: move(l.face, l.a), b: move(l.face, l.b) })),
    slots: net.slots?.map((s) => ({ ...s, a: move(s.face, s.a), b: move(s.face, s.b) })),
    locks: net.locks?.map((s) => ({ ...s, a: move(s.face, s.a), b: move(s.face, s.b) })),
  };
}
