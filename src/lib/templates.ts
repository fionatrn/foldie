import { textOn, type Design, type FaceDesign } from "./design";
import { PHOTO_BOOTH, photoBoothDesign } from "./photobooth";
import { TICKET_DISPENSER, ticketDispenserDesign } from "./tickets";
import { apply, autoTabs, classifyEdges, foldTransforms, seamEdges, type Face, type Mat, type NetTemplate, type Vec2, type Vec3 } from "./net";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
// rect edges: 0 top, 1 right, 2 bottom, 3 left

function box(slug: string, name: string, blurb: string, w: number, d: number, h: number): NetTemplate {
  const faces: Face[] = [
    { id: "lid", name: "Lid", points: rect(d, 0, w, d) },
    { id: "front", name: "Front", points: rect(d, d, w, h) },
    { id: "base", name: "Base", points: rect(d, d + h, w, d) },
    { id: "back", name: "Back", points: rect(d, 2 * d + h, w, h), upright: 180 },
    { id: "left", name: "Left", points: rect(0, d, d, h) },
    { id: "right", name: "Right", points: rect(d + w, d, d, h) },
  ];
  return {
    slug,
    name,
    blurb,
    root: "base",
    faces,
    tabs: [
      { face: "lid", edge: 1 },
      { face: "lid", edge: 3 },
      { face: "base", edge: 1 },
      { face: "base", edge: 3 },
      { face: "back", edge: 1 },
      { face: "back", edge: 2 },
      { face: "back", edge: 3 },
    ],
  };
}

function house(w: number, d: number, h: number, g: number): NetTemplate {
  const r = Math.hypot(w / 2, g);
  const roofFold = 90 - (Math.atan2(g, w / 2) * 180) / Math.PI;
  return {
    slug: "little-house",
    name: "Little house",
    blurb: "Four walls, two gables and a pitched roof.",
    root: "floor",
    faces: [
      { id: "floor", name: "Floor", points: rect(0, 0, w, d) },
      {
        id: "front",
        name: "Front gable",
        points: [[0, -h], [w / 2, -h - g], [w, -h], [w, 0], [0, 0]],
      },
      {
        id: "back",
        name: "Back gable",
        upright: 180,
        points: [[0, d], [w, d], [w, d + h], [w / 2, d + h + g], [0, d + h]],
      },
      { id: "left", name: "Left wall", points: rect(-h, 0, h, d), upright: -90 },
      { id: "right", name: "Right wall", points: rect(w, 0, h, d), upright: 90 },
      { id: "roof-left", name: "Roof left", points: rect(-h - r, 0, r, d), upright: -90, fold: roofFold },
      { id: "roof-right", name: "Roof right", points: rect(w + h, 0, r, d), upright: 90, fold: roofFold },
    ],
    tabs: [
      { face: "front", edge: 0 },
      { face: "front", edge: 1 },
      { face: "front", edge: 2 },
      { face: "front", edge: 4 },
      { face: "back", edge: 1 },
      { face: "back", edge: 2 },
      { face: "back", edge: 3 },
      { face: "back", edge: 4 },
      { face: "roof-left", edge: 3 },
    ],
  };
}

function pyramid(s: number, l: number): NetTemplate {
  const fold = 180 - (Math.acos(s / 2 / l) * 180) / Math.PI;
  return {
    slug: "pyramid",
    name: "Pyramid",
    blurb: "A square base and four leaning sides.",
    root: "base",
    faces: [
      { id: "base", name: "Base", points: rect(0, 0, s, s) },
      { id: "north", name: "Side 1", fold, points: [[s / 2, -l], [s, 0], [0, 0]] },
      { id: "east", name: "Side 2", fold, upright: 90, points: [[s, 0], [s + l, s / 2], [s, s]] },
      { id: "south", name: "Side 3", fold, upright: 180, points: [[0, s], [s, s], [s / 2, s + l]] },
      { id: "west", name: "Side 4", fold, upright: -90, points: [[0, 0], [0, s], [-l, s / 2]] },
    ],
    tabs: [
      { face: "north", edge: 0 },
      { face: "east", edge: 1 },
      { face: "south", edge: 2 },
      { face: "west", edge: 2 },
    ],
  };
}

function prism(len: number, a: number): NetTemplate {
  const t = (a * Math.sqrt(3)) / 2;
  return {
    slug: "tent-card",
    name: "Tent card",
    blurb: "A triangular prism that stands on a desk.",
    root: "floor",
    faces: [
      { id: "floor", name: "Floor", points: rect(0, 0, len, a) },
      { id: "front", name: "Front", points: rect(0, -a, len, a), fold: 120 },
      { id: "back", name: "Back", points: rect(0, -2 * a, len, a), fold: 120, upright: 180 },
      { id: "end-left", name: "Left end", points: [[0, 0], [0, a], [-t, a / 2]], upright: -90 },
      { id: "end-right", name: "Right end", points: [[len, 0], [len + t, a / 2], [len, a]], upright: 90 },
    ],
    tabs: [
      { face: "back", edge: 0 },
      { face: "front", edge: 1 },
      { face: "front", edge: 3 },
      { face: "back", edge: 1 },
      { face: "back", edge: 3 },
    ],
  };
}

export const TEMPLATES: NetTemplate[] = [
  box("cube", "Cube", "Six equal squares. The classic photo cube.", 50, 50, 50),
  box("gift-box", "Gift box", "A flat rectangular box for small presents.", 70, 45, 30),
  house(56, 48, 40, 26),
  pyramid(60, 58),
  prism(96, 42),
  PHOTO_BOOTH,
  TICKET_DISPENSER,
];

export function getTemplate(slug: string) {
  return TEMPLATES.find((t) => t.slug === slug);
}

// ---------------------------------------------------------------------------
// Example designs shown on the templates page and used as a starting point.

/** Shorthand for a face's example look; `text` becomes a text element once the face is known. */
type Sketch = { fill: string; pattern: FaceDesign["pattern"]; text?: string };
const f = (fill: string, pattern: FaceDesign["pattern"] = "none", text?: string): Sketch => ({ fill, pattern, text });
const PAPER = "#FFFFFF";
const MIST = "#CFD9E4";
const DUSK = "#6A83A3";
const BLUSH = "#F4B6C4";
const BUTTER = "#EFD58A";

const EXAMPLE_SKETCHES: Record<string, Record<string, Sketch>> = {
  cube: {
    lid: f(MIST, "stars"),
    front: f(PAPER, "none", "hello\nyou"),
    base: f(MIST),
    back: f(PAPER, "dots"),
    left: f(DUSK, "stars"),
    right: f(MIST, "stripes"),
  },
  "gift-box": {
    lid: f(BLUSH, "ribbon-cross", "for you"),
    front: f(BLUSH, "ribbon"),
    base: f(BLUSH, "ribbon-cross"),
    back: f(BLUSH, "ribbon"),
    left: f(BLUSH, "ribbon"),
    right: f(BLUSH, "ribbon"),
  },
  "little-house": {
    floor: f(PAPER),
    front: f(PAPER, "none", "home"),
    back: f(PAPER, "dots"),
    left: f(MIST, "dots"),
    right: f(MIST, "dots"),
    "roof-left": f(DUSK, "stripes"),
    "roof-right": f(DUSK, "stripes"),
  },
  pyramid: {
    base: f(MIST),
    north: f(BUTTER, "stars"),
    east: f(PAPER, "dots"),
    south: f(BUTTER, "stars"),
    west: f(PAPER, "dots"),
  },
  "tent-card": {
    floor: f(PAPER),
    front: f(BLUSH, "none", "you're a\nstar"),
    back: f(BLUSH, "stars"),
    "end-left": f(DUSK),
    "end-right": f(DUSK),
  },
};

/** Turn a face-by-face sketch into a design, placing each text on its face. */
function fromSketch(faces: Face[], sketch: Record<string, Sketch>): Design {
  const byId = new Map(faces.map((face) => [face.id, face]));
  return Object.fromEntries(
    Object.entries(sketch).map(([id, { fill, pattern, text }]) => {
      const face = byId.get(id);
      return [id, { fill, pattern, elements: text && face ? [textOn(face, text, `${id}-text`)] : [] }];
    }),
  );
}

export const EXAMPLE_DESIGNS: Record<string, Design> = {
  ...Object.fromEntries(Object.entries(EXAMPLE_SKETCHES).map(([slug, sketch]) => [slug, fromSketch(getTemplate(slug)?.faces ?? [], sketch)])),
  [PHOTO_BOOTH.slug]: photoBoothDesign(),
  [TICKET_DISPENSER.slug]: ticketDispenserDesign(),
};

export function exampleDesign(slug: string): Design {
  return structuredClone(EXAMPLE_DESIGNS[slug] ?? {});
}

// ---------------------------------------------------------------------------
// Custom nets built in the template editor: free pages, each a polygon of corners.
// Corners are points of their own, shared by the pages that meet there, so a corner
// moved moves on every page it belongs to and the fold between them holds.

/** A page: its corners (ids into the net's points), clockwise on screen, and how far it folds from the page it hangs on. */
export type Page = { corners: string[]; fold: number; name?: string };

export type CustomNet = {
  name: string;
  /** The saved template this net was finished as, if it was: finishing it again keeps it in that one's place. */
  id?: string;
  /** The page that stays put while the rest folds around it. */
  root: string;
  /** Every corner, in mm on the flat net. */
  points: Record<string, Vec2>;
  pages: Record<string, Page>;
};

let made = 0;
/** A fresh id, for a page or a corner. */
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(made++).toString(36)}`;

export function customToTemplate(net: CustomNet): NetTemplate {
  const t = customShape(net);
  return { ...t, tabs: autoTabs(t) };
}

/** A custom net's pages as a template, without its glue tabs. */
function customShape(net: CustomNet): NetTemplate {
  const ids = Object.keys(net.pages);
  const faces: Face[] = ids.map((id, i) => {
    const page = net.pages[id];
    return { id, name: page.name || `Page ${i + 1}`, points: page.corners.map((c) => net.points[c]), fold: page.fold };
  });
  return {
    slug: "custom",
    name: net.name || TEMPLATE_DEFAULT,
    blurb: "Your own net.",
    root: net.pages[net.root] ? net.root : ids[0],
    faces,
    // Glue tabs come from the folded shape: wherever two cut edges meet.
    tabs: [],
  };
}

/** Pages built from squares on a grid of `size` mm, by cell; corners that meet are shared. */
function fromSquares(name: string, root: [number, number], cells: [number, number][], size = 50): CustomNet {
  const points: Record<string, Vec2> = {};
  const at = (p: Vec2) => {
    const id = `p${p[0]}_${p[1]}`;
    points[id] = p;
    return id;
  };
  const pages: Record<string, Page> = {};
  for (const [col, row] of cells) pages[`c${col}_${row}`] = { corners: rect(col * size, row * size, size, size).map(at), fold: 90 };
  return { name, root: `c${root[0]}_${root[1]}`, points, pages };
}

export function emptyCustomNet(): CustomNet {
  return fromSquares(TEMPLATE_DEFAULT, [2, 2], [[2, 2]]);
}

export function cubeCustomNet(): CustomNet {
  return fromSquares(
    TEMPLATE_DEFAULT,
    [2, 3],
    [
      [2, 1],
      [2, 2],
      [2, 3],
      [2, 4],
      [1, 2],
      [3, 2],
    ],
  );
}

/** A net kept in this browser, in the current form or the grid form before it. */
/** The longest name a net can have: it stays on one line beside the bar over the shape. */
export const NAME_MAX = 24;

/** What a template is called until it is given a name. */
export const TEMPLATE_DEFAULT = "My Template";

export function readCustomNet(raw: unknown): CustomNet | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (r.pages && r.points) {
    const net = raw as CustomNet;
    return { ...net, name: String(net.name ?? TEMPLATE_DEFAULT).slice(0, NAME_MAX) };
  }
  if (!r.cells) return null;
  // The grid form: squares and triangles in cells of `size` mm. Each cell keeps its id, so its design stays on it.
  type Cell = { col: number; row: number; shape: "square" | "triangle"; dir: number; fold: number; name?: string };
  const size = Number(r.size) || 50;
  const points: Record<string, Vec2> = {};
  const at = (p: Vec2) => {
    const id = `p${Math.round(p[0] * 100)}_${Math.round(p[1] * 100)}`;
    points[id] = p;
    return id;
  };
  const pages: Record<string, Page> = {};
  for (const [id, c] of Object.entries(r.cells as Record<string, Cell>)) {
    const x = c.col * size;
    const y = c.row * size;
    const s = size;
    const corners: Vec2[] =
      c.shape === "square"
        ? rect(x, y, s, s)
        : ([
            [
              [x + s / 2, y],
              [x + s, y + s],
              [x, y + s],
            ],
            [
              [x, y],
              [x + s, y + s / 2],
              [x, y + s],
            ],
            [
              [x, y],
              [x + s, y],
              [x + s / 2, y + s],
            ],
            [
              [x + s, y],
              [x + s, y + s],
              [x, y + s / 2],
            ],
          ][c.dir % 4] as Vec2[]);
    pages[id] = { corners: corners.map(at), fold: c.fold, ...(c.name && { name: c.name }) };
  }
  return { name: String(r.name ?? TEMPLATE_DEFAULT).slice(0, NAME_MAX), root: String(r.root), points, pages };
}

// ---- Changing a custom net ----

/** Whether a point lies inside a polygon (on its edge counts as outside). */
function inside([x, y]: Vec2, poly: Vec2[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/** Whether segments p1p2 and q1q2 cross. */
function cross(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2) {
  const d = (a: Vec2, b: Vec2, c: Vec2) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const d1 = d(q1, q2, p1);
  const d2 = d(q1, q2, p2);
  const d3 = d(p1, p2, q1);
  const d4 = d(p1, p2, q2);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Two pages overlap on the flat net: more than touching along an edge or at a corner. */
export function overlap(a: Vec2[], b: Vec2[]) {
  // Pulled in a hair towards their middles, so pages that only touch do not count.
  const shrink = (poly: Vec2[]) => {
    const [cx, cy] = [poly.reduce((s, p) => s + p[0], 0) / poly.length, poly.reduce((s, p) => s + p[1], 0) / poly.length];
    return poly.map(([x, y]) => [cx + (x - cx) * 0.995, cy + (y - cy) * 0.995] as Vec2);
  };
  const [p, q] = [shrink(a), shrink(b)];
  for (let i = 0; i < p.length; i++)
    for (let j = 0; j < q.length; j++) if (cross(p[i], p[(i + 1) % p.length], q[j], q[(j + 1) % q.length])) return true;
  return p.some((v) => inside(v, q)) || q.some((v) => inside(v, p));
}

/** Whether any page of `net` overlaps another on the flat net, so it could not be printed in one piece. */
export function overlaps(net: CustomNet) {
  const polys = Object.values(net.pages).map((pg) => pg.corners.map((c) => net.points[c]));
  return polys.some((a, i) => polys.slice(i + 1).some((b) => overlap(a, b)));
}

/** The shapes a new page can take on an edge. */
export type PageShape = "square" | "triangle";

/**
 * A square (or triangle) page on edge `edge` of page `pageId`, as long as that edge, on the far side from the page.
 * Corners that land on existing ones are shared. Null where it would lie over another page on the flat net.
 */

export function addPageOn(net: CustomNet, pageId: string, edge: number, shape: PageShape = "square"): { net: CustomNet; id: string } | null {
  const page = net.pages[pageId];
  const ia = page.corners[edge];
  const ib = page.corners[(edge + 1) % page.corners.length];
  const [a, b] = [net.points[ia], net.points[ib]];
  const poly = page.corners.map((c) => net.points[c]);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let n: Vec2 = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
  const cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  if ((cx - a[0]) * n[0] + (cy - a[1]) * n[1] > 0) n = [-n[0], -n[1]];
  const c: Vec2 = [a[0] + n[0] * len, a[1] + n[1] * len];
  const d: Vec2 = [b[0] + n[0] * len, b[1] + n[1] * len];
  // A triangle stands on the edge, as tall as an equilateral one.
  const apex: Vec2 = [(a[0] + b[0]) / 2 + (n[0] * len * Math.sqrt(3)) / 2, (a[1] + b[1]) / 2 + (n[1] * len * Math.sqrt(3)) / 2];
  const outline: Vec2[] = shape === "triangle" ? [b, a, apex] : [b, a, c, d];
  if (
    Object.values(net.pages).some((pg) =>
      overlap(
        outline,
        pg.corners.map((k) => net.points[k]),
      ),
    )
  )
    return null;
  const points = { ...net.points };
  const near = (p: Vec2) => Object.entries(points).find(([, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01)?.[0];
  const put = (p: Vec2) => {
    const found = near(p);
    if (found) return found;
    const id = newId("p");
    points[id] = [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
    return id;
  };
  const id = newId("g");
  const corners = shape === "triangle" ? [ib, ia, put(apex)] : [ib, ia, put(c), put(d)];
  return { net: { ...net, points, pages: { ...net.pages, [id]: { corners, fold: 90 } } }, id };
}

/**
 * The page that closes the gap edge `edge` of page `pageId` borders, once folded: the gap's rim is that edge and the open
 * edges of other pages running on from either end of it, all in one plane. Back round to where it started, that is a hole;
 * stopping short (beside a side opened a little), a wedge, closed by a new free edge across it. The page is that outline
 * laid out flat beside the edge, folded so it lands exactly in the gap. Null where the edge borders no such gap, or the
 * page would lie over another on the flat net.
 */
export function fillHole(net: CustomNet, pageId: string, edge: number): { net: CustomNet; id: string } | null {
  const page = net.pages[pageId];
  if (!page) return null;
  const template = customShape(net);
  const t = foldTransforms(template, 1);
  const world = (face: string, p: Vec2) => apply(t.get(face) as Mat, [p[0], p[1], 0]);
  const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
  const same = (a: Vec3, b: Vec3) => len(sub(a, b)) < 0.05;

  // The open edges of the other pages, in space: the rim of any hole.
  const seams = seamEdges(template);
  const edges = classifyEdges(template);
  // An edge already folded or glued to another page borders no gap.
  const own = edges.find((e) => e.face === pageId && e.edge === edge);
  if (!own || own.kind === "fold" || seams.has(`${pageId}:${edge}`)) return null;
  const rim = edges
    .filter((e) => e.kind !== "fold" && e.face !== pageId && !seams.has(`${e.face}:${e.edge}`))
    .map((e) => [world(e.face, e.a), world(e.face, e.b)] as [Vec3, Vec3]);

  const [ia, ib] = [page.corners[edge], page.corners[(edge + 1) % page.corners.length]];
  const [a2, b2] = [net.points[ia], net.points[ib]];
  const [A, B] = [world(pageId, a2), world(pageId, b2)];

  // Each plane the gap could lie in: through the edge and an open edge running on from either end of it.
  const planes: Vec3[] = [];
  for (const r of rim)
    for (const [end, other] of [
      [r[0], r[1]],
      [r[1], r[0]],
    ])
      if (same(end, A) || same(end, B)) {
        const n = cross(sub(B, A), sub(other, A));
        if (len(n) < 1e-6) continue;
        const u = n.map((v) => v / len(n)) as Vec3;
        if (!planes.some((q) => Math.abs(dot(q, u)) > 0.9999)) planes.push(u);
      }

  // In each, the page that fills the gap there; the smallest is the one beside the edge (a wedge before the hole beyond it).
  const tries = planes.flatMap((normal) => {
    const made = inPlane(normal);
    return made ? [made] : [];
  });
  tries.sort((u, v) => u.area - v.area);
  return tries[0]?.result ?? null;

  function inPlane(normal: Vec3) {
    // Walk on from A, edge by edge, keeping to the plane, until back at B; if the rim stops short, walk on from B too.
    // A closed rim is a hole; an open one (a side opened a little, say) is a wedge, closed by a new free edge across it.
    const used = new Set<number>();
    const flat = (p: Vec3) => Math.abs(dot(sub(p, A), normal)) < 0.1;
    const walk = (from: Vec3, stop: Vec3) => {
      const pts: Vec3[] = [];
      let cur = from;
      for (let step = 0; step < 32; step++) {
        const next = rim
          .map((r, i) => [i, same(r[0], cur) ? r[1] : same(r[1], cur) ? r[0] : null] as const)
          .filter(([i, p]) => p && !used.has(i) && flat(p))[0];
        if (!next) return { pts, closed: false };
        used.add(next[0]);
        const p = next[1]!;
        if (same(p, stop)) return { pts, closed: true };
        pts.push(p);
        cur = p;
      }
      return { pts, closed: false };
    };
    const ahead = walk(A, B);
    const behind = ahead.closed ? { pts: [] } : walk(B, ahead.pts.at(-1) ?? A);
    const loop: Vec3[] = [B, A, ...ahead.pts, ...behind.pts.reverse()];
  if (loop.length < 3) return null;

    // Laid out flat beside the edge: each corner keeps its distance along the edge and out from it, on the far side from the page.
    const along = sub(B, A).map((v) => v / len(sub(B, A))) as Vec3;
    const elen = Math.hypot(b2[0] - a2[0], b2[1] - a2[1]);
    const u2: Vec2 = [(b2[0] - a2[0]) / elen, (b2[1] - a2[1]) / elen];
    let n2: Vec2 = [-u2[1], u2[0]];
    const cen = page.corners
      .map((k) => net.points[k])
      .reduce((c, q) => [c[0] + q[0] / page.corners.length, c[1] + q[1] / page.corners.length], [0, 0]);
    if ((cen[0] - a2[0]) * n2[0] + (cen[1] - a2[1]) * n2[1] > 0) n2 = [-n2[0], -n2[1]];
    const outline: Vec2[] = loop.slice(2).map((v) => {
      const d = sub(v, A);
      const s = dot(d, along);
      const off = len(sub(d, along.map((x) => x * s) as Vec3));
      return [a2[0] + u2[0] * s + n2[0] * off, a2[1] + u2[1] * s + n2[1] * off];
    });
    const polygon: Vec2[] = [b2, a2, ...outline];
    if (
      Object.values(net.pages).some((pg) =>
        overlap(
          polygon,
          pg.corners.map((k) => net.points[k]),
        ),
      )
    )
      return null;
    const area =
      Math.abs(
        polygon.reduce((sum, p, i) => {
          const q = polygon[(i + 1) % polygon.length];
          return sum + p[0] * q[1] - q[0] * p[1];
        }, 0),
      ) / 2;

    const points = { ...net.points };
    const ids = outline.map((p) => {
      const found = Object.entries(points).find(([, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01)?.[0];
      if (found) return found;
      const id = newId("p");
      points[id] = [Math.round(p[0] * 100) / 100, Math.round(p[1] * 100) / 100];
      return id;
    });
    const id = newId("g");
    const made = (fold: number): CustomNet => ({ ...net, points, pages: { ...net.pages, [id]: { corners: [ib, ia, ...ids], fold } } });

    // The fold that lands it in the hole: a sweep, then narrowed down.
    const miss = (fold: number) => {
      const n = made(fold);
      const m = foldTransforms(customShape(n), 1).get(id);
      if (!m) return Infinity;
      return Math.max(...ids.map((k, i) => len(sub(apply(m, [n.points[k][0], n.points[k][1], 0]), loop[i + 2]))));
    };
    let best = 0;
    for (let d = 0; d <= 180; d += 2) if (miss(d) < miss(best)) best = d;
    let [lo, hi] = [Math.max(0, best - 2), Math.min(180, best + 2)];
    for (let i = 0; i < 50; i++) {
      const m1 = lo + (hi - lo) / 3;
      const m2 = hi - (hi - lo) / 3;
      if (miss(m1) < miss(m2)) hi = m2;
      else lo = m1;
    }
    const fold = Math.round(((lo + hi) / 2) * 1000) / 1000;
    // In the plane of the page it hangs on is fine (a wedge beside the base); folded flat back over it is not.
    if (miss(fold) > 0.05 || fold > 179.5) return null;
    return { area, result: { net: made(fold), id } };
  }
}

/** A new page on edge `edge` of page `pageId`: the one that closes the hole there if there is one, else a square. */
export function growPage(net: CustomNet, pageId: string, edge: number) {
  return fillHole(net, pageId, edge) ?? addPageOn(net, pageId, edge);
}

/** A new corner halfway along edge `edge` of page `pageId`, and its id. */
export function insertCorner(net: CustomNet, pageId: string, edge: number): { net: CustomNet; point: string } {
  const page = net.pages[pageId];
  const ia = page.corners[edge];
  const ib = page.corners[(edge + 1) % page.corners.length];
  const [a, b] = [net.points[ia], net.points[ib]];
  const point = newId("p");
  const corners = [...page.corners];
  corners.splice(edge + 1, 0, point);
  return {
    net: {
      ...net,
      points: { ...net.points, [point]: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] },
      pages: { ...net.pages, [pageId]: { ...page, corners } },
    },
    point,
  };
}

/** The pages a corner belongs to. */
export const pagesAt = (net: CustomNet, point: string) => Object.keys(net.pages).filter((id) => net.pages[id].corners.includes(point));

/**
 * The net without corner `point`, or why it must stay: a page needs three corners,
 * and a corner where pages meet holds their fold.
 */
export function removeCorner(net: CustomNet, point: string): CustomNet | string {
  const on = pagesAt(net, point);
  if (on.length > 1) return "Pages meet at that corner";
  const page = net.pages[on[0]];
  if (!page || page.corners.length <= 3) return "A page needs at least three corners";
  const points = { ...net.points };
  delete points[point];
  return { ...net, points, pages: { ...net.pages, [on[0]]: { ...page, corners: page.corners.filter((c) => c !== point) } } };
}

/** The net without the pages `ids`, and without the corners no page has any more. */
export function removePages(net: CustomNet, ids: string[]): CustomNet {
  const pages = { ...net.pages };
  for (const id of ids) delete pages[id];
  const used = new Set(Object.values(pages).flatMap((pg) => pg.corners));
  const points = Object.fromEntries(Object.entries(net.points).filter(([id]) => used.has(id)));
  return { ...net, pages, points, root: pages[net.root] ? net.root : Object.keys(pages)[0] };
}
