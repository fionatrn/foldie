import { textOn, type Design, type FaceDesign } from "./design";
import type { Face, NetTemplate, Vec2 } from "./net";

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
const BLUSH = "#F2C4CE";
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

export const EXAMPLE_DESIGNS: Record<string, Design> = Object.fromEntries(
  Object.entries(EXAMPLE_SKETCHES).map(([slug, sketch]) => [slug, fromSketch(getTemplate(slug)?.faces ?? [], sketch)]),
);

export function exampleDesign(slug: string): Design {
  return structuredClone(EXAMPLE_DESIGNS[slug] ?? {});
}

// ---------------------------------------------------------------------------
// Custom nets built in the template editor: faces on a square grid.

export type CellShape = "square" | "triangle";
export type Cell = {
  col: number;
  row: number;
  shape: CellShape;
  /** Triangle apex direction: 0 up, 1 right, 2 down, 3 left. */
  dir: number;
  fold: number;
  name?: string;
};

export type CustomNet = {
  name: string;
  size: number;
  root: string;
  cells: Record<string, Cell>;
  tabs: string[];
};

export const cellId = (col: number, row: number) => `c${col}_${row}`;

export function cellPoints(c: Cell, s: number): Vec2[] {
  const x = c.col * s;
  const y = c.row * s;
  if (c.shape === "square") return rect(x, y, s, s);
  switch (c.dir) {
    case 0:
      return [[x + s / 2, y], [x + s, y + s], [x, y + s]];
    case 1:
      return [[x, y], [x + s, y + s / 2], [x, y + s]];
    case 2:
      return [[x, y], [x + s, y], [x + s / 2, y + s]];
    default:
      return [[x + s, y], [x + s, y + s], [x, y + s / 2]];
  }
}

export function customToTemplate(net: CustomNet): NetTemplate {
  const ids = Object.keys(net.cells);
  const faces: Face[] = ids.map((id, i) => {
    const c = net.cells[id];
    return { id, name: c.name || `Page ${i + 1}`, points: cellPoints(c, net.size), fold: c.fold };
  });
  return {
    slug: "custom",
    name: net.name || "My template",
    blurb: "Your own net.",
    root: net.cells[net.root] ? net.root : ids[0],
    faces,
    tabs: net.tabs
      .map((t) => {
        const [face, edge] = t.split(":");
        return { face, edge: Number(edge) };
      })
      .filter((t) => net.cells[t.face]),
  };
}

export function emptyCustomNet(): CustomNet {
  const id = cellId(2, 2);
  return {
    name: "My template",
    size: 50,
    root: id,
    cells: { [id]: { col: 2, row: 2, shape: "square", dir: 0, fold: 90 } },
    tabs: [],
  };
}

export function cubeCustomNet(): CustomNet {
  const cells: Record<string, Cell> = {};
  const add = (col: number, row: number) =>
    (cells[cellId(col, row)] = { col, row, shape: "square", dir: 0, fold: 90 });
  add(2, 1);
  add(2, 2);
  add(2, 3);
  add(2, 4);
  add(1, 2);
  add(3, 2);
  return {
    name: "My cube",
    size: 50,
    root: cellId(2, 3),
    cells,
    tabs: [
      `${cellId(2, 1)}:1`,
      `${cellId(2, 1)}:3`,
      `${cellId(2, 3)}:1`,
      `${cellId(2, 3)}:3`,
      `${cellId(2, 4)}:1`,
      `${cellId(2, 4)}:2`,
      `${cellId(2, 4)}:3`,
    ],
  };
}
