// A gable with a handle put on a box built by hand: its pages, as a carton has them, hung on the walls that are there.

import type { BoxEnd, EndEdge } from "./boxes";
import { layCarton, newCarton, cartonPage, wallPage } from "./cartons";
import { apply, classifyEdges, type Vec2, type Vec3 } from "./net";
import { placed } from "./pieces";
import { customToTemplate, newId, overlap, type CustomNet } from "./templates";

const length = (e: EndEdge) => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
const near = (p: Vec3, q: Vec3) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 0.05;
const round = (v: number) => Math.round(v * 1000) / 1000;

/** `net` with a gable on `end`, which nothing closes, its roofs from the end's first wall and the one across, no shorter than the others; null where it has no room on the flat net. */
export function hangGable(net: CustomNet, end: BoxEnd): CustomNet | null {
  const [first, left, across, right] = end.edges;
  const carton = { ...newCarton("gable", newId("g"), [length(first), length(left), 50]), bottom: { kind: "open" as const, side: 0 } };
  const laid = layCarton(carton);
  const folds = classifyEdges(customToTemplate(laid)).flatMap((e) => (e.kind === "fold" && e.other ? [[e.face, e.other.face], [e.other.face, e.face]] : []));
  const isWall = (id: string) => [0, 1, 2, 3].some((k) => id === wallPage(carton.id, k));
  // The carton's walls run on to the right, each beside the next: so do the box's, whichever way its ring was found.
  const on = [left.from, left.to].some((p) => near(p, first.to));
  const walls = on ? [first, left, across, right] : [first, right, across, left];

  const next = { ...net, points: { ...net.points }, pages: { ...net.pages }, rounds: { ...net.rounds } };
  const flaps = [...(net.flaps ?? [])];
  const holes = [...(net.holes ?? [])];
  const added: string[] = [];
  for (const [side, wall] of walls.entries()) {
    const from = wallPage(carton.id, side);
    const mine = folds.filter(([a, b]) => a === from && !isWall(b)).map(([, b]) => b);
    for (const id of mine) for (const [a, b] of folds) if (a === id && !isWall(b) && !mine.includes(b)) mine.push(b);
    // The turn on the flat net that lays the carton's rim along the wall's.
    const [p, q] = [0, 1].map((k) => laid.points[laid.pages[from].corners[k]]);
    const turn = Math.atan2(wall.b[1] - wall.a[1], wall.b[0] - wall.a[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]);
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const to = ([x, y]: Vec2): Vec2 => [round(wall.a[0] + (x - p[0]) * cos - (y - p[1]) * sin), round(wall.a[1] + (x - p[0]) * sin + (y - p[1]) * cos)];
    const rim = net.pages[wall.face].corners;
    const ids = new Map([0, 1].map((k) => [laid.pages[from].corners[k], rim[(wall.edge + k) % rim.length]]));
    const corner = (k: string) => {
      if (!ids.has(k)) {
        const id = newId("p");
        ids.set(k, id);
        next.points[id] = to(laid.points[k]);
        if (laid.rounds?.[k]) next.rounds[id] = laid.rounds[k];
      }
      return ids.get(k)!;
    };
    for (const id of mine) next.pages[id] = { ...laid.pages[id], corners: laid.pages[id].corners.map(corner) };
    for (const f of laid.flaps ?? []) if (mine.includes(f.page)) flaps.push({ ...f, from: corner(f.from), to: corner(f.to) });
    for (const h of laid.holes ?? []) {
      if (!mine.includes(h.face)) continue;
      const [x, y] = to([h.x, h.y]);
      holes.push({ ...h, x, y, rotate: Math.round((((h.rotate ?? 0) + (turn * 180) / Math.PI) % 360) * 1000) / 1000 });
    }
    added.push(...mine);
  }
  const made: CustomNet = { ...next, flaps, holes };
  if (!Object.keys(next.rounds).length) delete made.rounds;
  const outline = (id: string) => made.pages[id].corners.map((k) => made.points[k]);
  if (added.some((id) => Object.keys(made.pages).some((o) => o !== id && overlap(outline(id), outline(o))))) return null;
  // Folded over the opening, whichever side of the paper the box has outside.
  const over = (n: CustomNet) => {
    const t = customToTemplate(n);
    const world = placed(t);
    const at = (id: string) => t.faces.find((f) => f.id === id)!.points.map((c) => apply(world.get(id)!, [c[0], c[1], 0]));
    const [a, b] = ["roof-a", "roof-b"].map((r) => at(cartonPage(carton.id, r)));
    return a.filter((c) => b.some((d) => near(c, d))).length === 2;
  };
  if (over(made)) return made;
  const other = { ...made, pages: Object.fromEntries(Object.entries(made.pages).map(([id, p]) => [id, added.includes(id) ? { ...p, fold: -p.fold } : p])) };
  return over(other) ? other : null;
}
