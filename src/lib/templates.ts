import { labelOn, stickerOn, textOn, type Design, type FaceDesign, type FaceElement, type FontId } from "./design";
import type { LabelId } from "./labels";
import { apply, artFrame, autoTabs, classifyEdges, foldTransforms, seamEdges, type Face, type Mat, type NetTemplate, type Vec2, type Vec3 } from "./net";
import type { StickerId } from "./stickers";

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

/**
 * A tuck end box, as tea comes in: four walls in a row closed by a glue tab, the lid on the back's top and the base on the
 * front's foot (so they open opposite ways), each with a tuck flap, dust flaps on the side walls under them.
 */
function teaBox(w: number, d: number, h: number): NetTemplate {
  return {
    slug: "tea-box",
    name: "Tea box",
    blurb: "A tall carton with a tuck flap at each end.",
    root: "base",
    faces: [
      { id: "back", name: "Back", points: rect(0, 0, w, h) },
      { id: "left", name: "Left", points: rect(w, 0, d, h) },
      { id: "front", name: "Front", points: rect(w + d, 0, w, h) },
      { id: "right", name: "Right", points: rect(2 * w + d, 0, d, h) },
      { id: "lid", name: "Lid", points: rect(0, -d, w, d) },
      { id: "base", name: "Base", points: rect(w + d, h, w, d), upright: 180 },
    ],
    tabs: [
      { face: "lid", edge: 0, kind: "tuck" },
      { face: "base", edge: 2, kind: "tuck" },
      { face: "left", edge: 0, kind: "dust" },
      { face: "left", edge: 2, kind: "dust", mirror: true },
      { face: "right", edge: 0, kind: "dust", mirror: true },
      { face: "right", edge: 2, kind: "dust" },
      { face: "right", edge: 1 },
    ],
  };
}

/**
 * A tray with a lid, as the heart window box: the base, double walls front and back locked into slots in the base, side
 * walls with ears that tuck behind them, and the lid on the left wall with a heart cut out of it, dust flaps at its sides
 * and a tuck flap that goes in behind the right wall, which has a thumb notch to open it by.
 */
function heartBox(w: number, d: number, h: number): NetTemplate {
  const ear = Math.min(h - 1, w / 2 - 2);
  return {
    slug: "heart-box",
    name: "Heart box",
    blurb: "A tray with a heart window in its lid.",
    root: "base",
    faces: [
      { id: "base", name: "Base", points: rect(0, 0, w, d) },
      { id: "front", name: "Front", points: rect(0, -h, w, h) },
      { id: "back", name: "Back", points: rect(0, d, w, h), upright: 180 },
      { id: "left", name: "Left", points: rect(-h, 0, h, d), upright: -90 },
      { id: "right", name: "Right", points: rect(w, 0, h, d), upright: 90 },
      { id: "lid", name: "Lid", points: rect(-h - w, 0, w, d), upright: 180 },
    ],
    tabs: [
      { face: "front", edge: 0, kind: "wall", lock: true },
      { face: "back", edge: 2, kind: "wall", lock: true },
      { face: "left", edge: 0, kind: "dust", shape: "square", depth: ear },
      { face: "left", edge: 2, kind: "dust", shape: "square", depth: ear },
      { face: "right", edge: 0, kind: "dust", shape: "square", depth: ear },
      { face: "right", edge: 2, kind: "dust", shape: "square", depth: ear },
      { face: "lid", edge: 0, kind: "dust", shape: "taper", depth: h - 2 },
      { face: "lid", edge: 2, kind: "dust", shape: "taper", depth: h - 2 },
      { face: "lid", edge: 3, kind: "tuck", shape: "taper", depth: h - 4 },
    ],
    // Big, its tip pointing at the tuck flap, as on the reference.
    windows: [
      {
        id: "heart",
        face: "lid",
        shape: "heart",
        x: -h - w / 2,
        y: d / 2,
        w: w * 0.75,
        h: w * 0.75,
        rotate: 90,
      },
    ],
    profiles: [{ face: "right", edge: 1, profile: "thumb" }],
  };
}

/**
 * A cake box: a square tray whose side walls have ears that tuck behind the front and back, and a lid with a window in it
 * hanging off the back wall, dust flaps at its sides and a tuck flap that goes in behind the front.
 */
function cakeBox(s: number, h: number): NetTemplate {
  const ear = Math.min(h, s / 2 - 2);
  return {
    slug: "cake-box",
    name: "Cake box",
    blurb: "A square box with a window in its lid.",
    root: "base",
    faces: [
      { id: "base", name: "Base", points: rect(0, 0, s, s) },
      { id: "front", name: "Front", points: rect(0, -h, s, h) },
      { id: "back", name: "Back", points: rect(0, s, s, h), upright: 180 },
      { id: "lid", name: "Lid", points: rect(0, s + h, s, s) },
      { id: "left", name: "Left", points: rect(-h, 0, h, s), upright: -90 },
      { id: "right", name: "Right", points: rect(s, 0, h, s), upright: 90 },
    ],
    tabs: [
      { face: "lid", edge: 2, kind: "tuck" },
      { face: "lid", edge: 1, kind: "dust", depth: h - 2 },
      { face: "lid", edge: 3, kind: "dust", depth: h - 2, mirror: true },
      { face: "left", edge: 0, kind: "dust", depth: ear },
      { face: "left", edge: 2, kind: "dust", depth: ear, mirror: true },
      { face: "right", edge: 0, kind: "dust", depth: ear, mirror: true },
      { face: "right", edge: 2, kind: "dust", depth: ear },
    ],
    windows: [
      {
        id: "window",
        face: "lid",
        shape: "rounded",
        x: s / 2,
        y: s + h + s / 2,
        w: s * 0.6,
        h: s * 0.6,
        rotate: 0,
      },
    ],
  };
}

/** The page standing on edge a→b of a page whose corners run clockwise: a wall `h` mm high, on the far side from that page. */
function wallOn(a: Vec2, b: Vec2, h: number): { points: Vec2[]; upright: number } {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n: Vec2 = [(b[1] - a[1]) / len, -(b[0] - a[0]) / len];
  const off = (p: Vec2): Vec2 => [p[0] + n[0] * h, p[1] + n[1] * h];
  // Its art stands up away from the page it stands on.
  const upright = Math.round(((Math.atan2(n[0], -n[1]) * 180) / Math.PI) * 1000) / 1000;
  return {
    points: [b, a, off(a), off(b)],
    upright: upright === -180 ? 180 : upright,
  };
}

/**
 * A slice of cake: a wedge, its tip `angle` degrees, its long sides `len` mm, `h` high. The lid hangs off the right wall and
 * is glued down on the left; the back wall is a door that closes with a tuck flap under the lid.
 */
function cakeSlice(len: number, angle: number, h: number): NetTemplate {
  const t = (angle * Math.PI) / 180;
  // The right side runs along the top, so the right wall faces you; the base below it, its tip at the left.
  const tip: Vec2 = [0, 0];
  const right: Vec2 = [len, 0];
  const left: Vec2 = [len * Math.cos(t), len * Math.sin(t)];
  const r = wallOn(tip, right, h);
  const back = wallOn(right, left, h);
  const l = wallOn(left, tip, h);
  // The lid: the base folded over the right wall's top edge.
  const lid: Vec2[] = [tip, right, left].map(([x, y]) => [x, -h - y] as Vec2).reverse();
  return {
    slug: "cake-slice",
    name: "Cake slice",
    blurb: "A wedge of a box, like a slice of cake.",
    root: "base",
    faces: [
      { id: "base", name: "Base", points: [tip, right, left] },
      { id: "right", name: "Right", ...r },
      { id: "back", name: "Back", ...back },
      { id: "left", name: "Left", ...l },
      { id: "lid", name: "Lid", points: lid },
    ],
    tabs: [
      { face: "back", edge: 2, kind: "tuck", shape: "taper" },
      { face: "lid", edge: 2 },
      { face: "right", edge: 1 },
    ],
  };
}

/**
 * A display box, `w` wide, `h` tall and `d` deep, with an arched window in its front to show what stands inside: the top
 * and back fold over from the front's top edge, the back tucks in behind the base, and the side walls carry ears that
 * fold in under the top and over the base.
 */
function displayBox(w: number, h: number, d: number): NetTemplate {
  return {
    slug: "display-box",
    name: "Display box",
    blurb: "A tall box with an arched window in its front.",
    root: "base",
    faces: [
      { id: "front", name: "Front", points: rect(0, 0, w, h) },
      { id: "lid", name: "Top", points: rect(0, -d, w, d) },
      { id: "back", name: "Back", points: rect(0, -d - h, w, h), upright: 180 },
      { id: "base", name: "Base", points: rect(0, h, w, d) },
      { id: "left", name: "Left", points: rect(-d, 0, d, h) },
      { id: "right", name: "Right", points: rect(w, 0, d, h) },
    ],
    tabs: [
      { face: "back", edge: 0, kind: "tuck", depth: Math.min(d * 0.6, 18) },
      { face: "left", edge: 0, kind: "dust", shape: "taper", depth: d * 0.8 },
      { face: "left", edge: 2, kind: "dust", shape: "taper", depth: d * 0.8 },
      { face: "right", edge: 0, kind: "dust", shape: "taper", depth: d * 0.8 },
      { face: "right", edge: 2, kind: "dust", shape: "taper", depth: d * 0.8 },
      { face: "left", edge: 3 },
      { face: "right", edge: 1 },
    ],
    windows: [
      {
        id: "arch",
        face: "front",
        shape: "arch",
        x: w / 2,
        y: h * 0.56,
        w: w * 0.56,
        h: h * 0.56,
        rotate: 0,
      },
    ],
  };
}

/**
 * A shop box: a carton `w` wide, `d` deep and `h` tall with a window in its front and a striped awning, scalloped along its
 * hem, running on from the lid's front edge and sloping down over the window. The lid folds over from the back; the base
 * tucks in at the front.
 */
function shopBox(w: number, d: number, h: number): NetTemplate {
  const awning = Math.min(d * 0.55, 20);
  return {
    slug: "shop-box",
    name: "Shop box",
    blurb: "A little shop window with a striped awning.",
    root: "base",
    faces: [
      { id: "front", name: "Front", points: rect(0, 0, w, h) },
      { id: "left", name: "Left", points: rect(w, 0, d, h) },
      { id: "back", name: "Back", points: rect(w + d, 0, w, h) },
      { id: "right", name: "Right", points: rect(2 * w + d, 0, d, h) },
      { id: "lid", name: "Lid", points: rect(w + d, -d, w, d) },
      // Running on out past the front from the lid's edge, then bent down: its printed side stays up.
      { id: "awning", name: "Awning", points: rect(w + d, -d - awning, w, awning), upright: 180, fold: 50 },
      { id: "base", name: "Base", points: rect(0, h, w, d), upright: 180 },
    ],
    tabs: [
      { face: "base", edge: 2, kind: "tuck" },
      { face: "left", edge: 2, kind: "dust" },
      { face: "right", edge: 2, kind: "dust", mirror: true },
      { face: "lid", edge: 1, kind: "dust", shape: "taper", depth: d * 0.8 },
      { face: "lid", edge: 3, kind: "dust", shape: "taper", depth: d * 0.8 },
      { face: "right", edge: 1 },
    ],
    windows: [{ id: "window", face: "front", shape: "rounded", x: w / 2, y: h * 0.5, w: w * 0.6, h: h * 0.6, rotate: 0 }],
    profiles: [{ face: "awning", edge: 0, profile: "wave" }],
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

/** A card's thickness (mm), and a little play: what two pages that lie back to back keep between them. */
const CARD = 0.4;

/**
 * A gable box to carry: walls `h` high round a `w` × `d` floor, gable ends `g` high, a roof sloping up from each long wall,
 * and on each roof's ridge a handle `grip` mm tall with a hole to hold it by; the two handles stand back to back.
 */
function carryBox(w: number, d: number, h: number, g: number, grip: number): NetTemplate {
  // Each roof stops a card's thickness short of the ridge, so the handles stand back to back with room for the card.
  const r = Math.hypot(w / 2, g) - CARD;
  const slope = (Math.atan2(g, w / 2) * 180) / Math.PI;
  const roofFold = 90 - slope;
  // From the roof's slope back up to straight up: a turn outwards, so a fold the other way.
  const handleFold = slope - 90;
  const hole = {
    shape: "rounded" as const,
    y: d / 2,
    w: d * 0.5,
    h: grip * 0.32,
    rotate: 90,
  };
  return {
    slug: "carry-box",
    name: "Carry box",
    blurb: "A gable box with a handle on top.",
    root: "floor",
    faces: [
      { id: "floor", name: "Floor", points: rect(0, 0, w, d) },
      {
        id: "front",
        name: "Front",
        points: [
          [0, -h],
          [w / 2, -h - g],
          [w, -h],
          [w, 0],
          [0, 0],
        ],
      },
      {
        id: "back",
        name: "Back",
        upright: 180,
        points: [
          [0, d],
          [w, d],
          [w, d + h],
          [w / 2, d + h + g],
          [0, d + h],
        ],
      },
      { id: "left", name: "Left", points: rect(-h, 0, h, d), upright: -90 },
      { id: "right", name: "Right", points: rect(w, 0, h, d), upright: 90 },
      {
        id: "roof-left",
        name: "Roof left",
        points: rect(-h - r, 0, r, d),
        upright: -90,
        fold: roofFold,
      },
      {
        id: "roof-right",
        name: "Roof right",
        points: rect(w + h, 0, r, d),
        upright: 90,
        fold: roofFold,
      },
      {
        id: "handle-left",
        name: "Handle left",
        points: rect(-h - r - grip, 0, grip, d),
        upright: -90,
        fold: handleFold,
      },
      {
        id: "handle-right",
        name: "Handle right",
        points: rect(w + h + r, 0, grip, d),
        upright: 90,
        fold: handleFold,
      },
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
    ],
    windows: [
      { id: "hole-left", face: "handle-left", x: -h - r - grip / 2, ...hole },
      {
        id: "hole-right",
        face: "handle-right",
        x: w + h + r + grip / 2,
        ...hole,
      },
    ],
    profiles: [
      { face: "handle-left", edge: 3, profile: "rounded" },
      { face: "handle-right", edge: 1, profile: "rounded" },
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
  teaBox(54, 34, 100),
  heartBox(58, 90, 25),
  cakeBox(80, 40),
  cakeSlice(95, 40, 40),
  carryBox(50, 70, 40, 16, 26),
  displayBox(60, 84, 36),
  shopBox(52, 36, 80),
];

export function getTemplate(slug: string) {
  return TEMPLATES.find((t) => t.slug === slug);
}

// ---------------------------------------------------------------------------
// Example designs shown on the templates page and used as a starting point.

/** Where a sticker or label sits on an example page, from the page's middle, as shares of its upright width and height. */
type At = [x: number, y: number];
/**
 * A sticker on an example page: which, where, how big (a share of the page's shorter side, or of its width and height to
 * stretch it), its turn in degrees and its ink where not the page's own.
 */
type Dab = { sticker: StickerId; at: At; size: number | [w: number, h: number]; rotate?: number; ink?: string };
/** A text sticker on an example page: its outline, its words, where, how wide (a share of the page's width), its ink. */
type Tag = { label: LabelId; text: string; at: At; size: number; rotate?: number; ink?: string; font?: FontId };
/** A text on an example page: its words, its height on the page (a share of it), its size (a share of the shorter side). */
type Words = { text: string; y?: number; size?: number; font?: FontId; ink?: string };
/** Shorthand for a face's example look, its texts, stickers and labels placed once the face is known. */
type Sketch = { fill: string; pattern: FaceDesign["pattern"]; text?: string; words?: Words[]; stickers?: Dab[]; labels?: Tag[] };
const f = (fill: string, pattern: FaceDesign["pattern"] = "none", text?: string, more: Partial<Sketch> = {}): Sketch => ({ fill, pattern, text, ...more });
const dab = (sticker: StickerId, x: number, y: number, size: Dab["size"], rotate = 0, ink?: string): Dab => ({ sticker, at: [x, y], size, rotate, ink });
const PAPER = "#FFFFFF";
const MIST = "#CFD9E4";
const DUSK = "#6A83A3";
const BLUSH = "#F4B6C4";
const BUTTER = "#EFD58A";
/** The tea box's second colour, a soft sage beside the blush, as on a matcha carton; and the deep green its leaves are drawn in. */
const SAGE = "#BFD1B5";
const MOSS = "#55704C";
/** The cake slice's sponge and cream, and the chocolate its layers are drawn in. */
const CREAM = "#F6E7D2";
const COCOA = "#7A4E2D";
/** The display box's dusty rose, and the deeper rose its bows and moons are drawn in. */
const ROSE = "#ECD4CC";
const ROSEWOOD = "#9A615B";
/** Deep cherry, for the shop box's awning and its words. */
const CHERRY = "#B23A48";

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
  "tea-box": {
    lid: f(SAGE, "none", undefined, {
      stickers: [dab("blossom", 0, 0, 0.55), dab("sprig", -0.32, 0.05, 0.45, -70, MOSS), dab("sprig", 0.32, 0.05, 0.45, 70, MOSS)],
    }),
    front: f(BLUSH, "none", undefined, {
      labels: [{ label: "scallop", text: "rose tea", at: [0, -0.12], size: 0.8, font: "serif" }],
      words: [{ text: "loose leaf", y: 0.43, size: 0.09, font: "typewriter" }],
      stickers: [
        dab("blossom", 0.28, -0.4, 0.3, 15),
        dab("blossom", -0.3, -0.34, 0.2, -10),
        dab("teacup", 0, 0.22, 0.5),
        dab("sprig", -0.33, 0.16, 0.3, -25, MOSS),
      ],
    }),
    back: f(BLUSH, "leaves", undefined, {
      labels: [{ label: "ticket", text: "steep 3 min", at: [0, -0.2], size: 0.8, font: "typewriter" }],
      words: [{ text: "brew warm,\nsip slowly", y: 0.16, size: 0.1 }],
      stickers: [dab("sprig", 0, 0.38, 0.34, 0, MOSS)],
    }),
    left: f(SAGE, "none", undefined, { stickers: [dab("fern", 0, -0.14, 0.9, 0, MOSS), dab("berries", 0, 0.3, 0.55, 0, MOSS)] }),
    right: f(SAGE, "leaves", undefined, { stickers: [dab("blossom", 0, 0, 0.6, 20)] }),
    base: f(SAGE, "leaves"),
  },
  "heart-box": {
    // After the cut-out box: dusty rose, a fine rosewood line, bows, sparkles and a moon round the heart.
    lid: f(ROSE, "none", undefined, {
      words: [{ text: "with love", y: 0.4, size: 0.12, font: "script", ink: ROSEWOOD }],
      stickers: [
        dab("bow", 0, -0.38, 0.3, 0, ROSEWOOD),
        dab("sparkle", -0.36, -0.12, 0.14, 0, ROSEWOOD),
        dab("sparkle", 0.37, 0.16, 0.12, 0, ROSEWOOD),
        dab("sparkle", 0.34, -0.3, 0.1, 0, ROSEWOOD),
        dab("moon", -0.35, 0.22, 0.14, -20, ROSEWOOD),
      ],
    }),
    base: f(PAPER, "none", undefined, {
      words: [{ text: "for you", size: 0.13, font: "script", ink: ROSEWOOD }],
      stickers: [dab("wreath", 0, 0, 0.8, 90, ROSEWOOD)],
    }),
    front: f(ROSE, "hearts", undefined, { stickers: [dab("bow", 0, 0, 0.7, 0, ROSEWOOD)] }),
    back: f(ROSE, "hearts"),
    left: f(ROSE, "none", undefined, {
      stickers: [dab("sparkle", -0.3, 0, 0.55, 0, ROSEWOOD), dab("moon", 0, 0, 0.6, -15, ROSEWOOD), dab("sparkle", 0.3, 0, 0.45, 0, ROSEWOOD)],
    }),
    right: f(ROSE, "none", undefined, {
      stickers: [dab("sparkle", -0.3, 0, 0.45, 0, ROSEWOOD), dab("bow", 0, 0, 0.6, 0, ROSEWOOD), dab("sparkle", 0.3, 0, 0.55, 0, ROSEWOOD)],
    }),
  },
  "cake-box": {
    lid: f(PAPER, "none", undefined, {
      words: [{ text: "fresh from the oven", y: -0.4, size: 0.07, font: "serif", ink: CHERRY }],
      stickers: [
        dab("cherries", -0.42, 0.42, 0.1, -10, CHERRY),
        dab("cherries", 0.42, 0.42, 0.1, 10, CHERRY),
        dab("sparkle", -0.42, -0.42, 0.08, 0, CHERRY),
        dab("sparkle", 0.42, -0.42, 0.08, 0, CHERRY),
      ],
    }),
    base: f(BLUSH, "checks", undefined, { stickers: [dab("cake", 0, 0, 0.5)] }),
    front: f(PAPER, "none", undefined, {
      labels: [{ label: "banner", text: "cake shop", at: [0, -0.12], size: 0.55, ink: CHERRY, font: "serif" }],
      stickers: [dab("cake", -0.36, 0.22, 0.4, 0, CHERRY), dab("cherries", 0.36, 0.22, 0.38, 0, CHERRY)],
    }),
    back: f(BLUSH, "hearts"),
    left: f(BLUSH, "stripes", undefined, { stickers: [dab("cherries", 0, 0, 0.55, -8)] }),
    right: f(BLUSH, "stripes", undefined, { stickers: [dab("cake", 0, 0, 0.55)] }),
  },
  "cake-slice": {
    // After the slice of cake: sponge and cream down the sides, a striped back with a framed note, a leafy heart on top.
    base: f(MIST),
    right: f(CREAM, "none", undefined, { stickers: [dab("layers", 0, 0.06, [0.96, 0.84], 0, COCOA)] }),
    left: f(CREAM, "none", undefined, { stickers: [dab("layers", 0, 0.06, [0.96, 0.84], 0, COCOA)] }),
    back: f(MIST, "stripes", undefined, {
      words: [{ text: "for you", size: 0.17, font: "script", ink: DUSK }],
      stickers: [dab("frame", 0, 0, [0.62, 0.84], 0, DUSK)],
    }),
    lid: f(PAPER, "none", undefined, { stickers: [dab("wreath", 0, 0, 0.5, 0, DUSK)] }),
  },
  "carry-box": {
    // After the botanical carry box: powder blue, fine blue line drawings of woodland plants.
    floor: f(MIST),
    front: f(MIST, "none", undefined, {
      words: [{ text: "picked\nfor you", y: 0.16, size: 0.15, font: "script", ink: DUSK }],
      stickers: [dab("sprig", 0, -0.14, 0.3, -30, DUSK)],
    }),
    back: f(MIST, "none", undefined, { stickers: [dab("berries", 0, 0.1, 0.45, 0, DUSK)] }),
    left: f(MIST, "none", undefined, {
      stickers: [
        dab("fern", -0.27, 0.05, 0.75, -10, DUSK),
        dab("mushroom", -0.02, 0.2, 0.5, 0, DUSK),
        dab("berries", 0.2, -0.2, 0.5, 0, DUSK),
        dab("clover", 0.36, 0.22, 0.4, 0, DUSK),
        dab("leaf", 0.02, -0.28, 0.3, 30, DUSK),
      ],
    }),
    right: f(MIST, "none", undefined, {
      stickers: [
        dab("fern", 0.27, 0.05, 0.75, 10, DUSK),
        dab("berries", -0.22, 0.18, 0.5, 0, DUSK),
        dab("mushroom", 0, -0.15, 0.45, 0, DUSK),
        dab("clover", -0.36, -0.2, 0.4, 0, DUSK),
        dab("leaf", 0.04, 0.26, 0.3, -40, DUSK),
      ],
    }),
    "roof-left": f(MIST, "leaves"),
    "roof-right": f(MIST, "leaves"),
    "handle-left": f(MIST),
    "handle-right": f(MIST),
  },
  "display-box": {
    // A little night under the arch: dusk blue, a pale moon and butter sparkles.
    front: f(DUSK, "none", undefined, {
      words: [{ text: "sweet dreams", y: 0.42, size: 0.1, font: "script", ink: PAPER }],
      stickers: [
        dab("moon", 0.32, -0.38, 0.22, -15, PAPER),
        dab("sparkle", -0.3, -0.36, 0.14, 0, BUTTER),
        dab("sparkle", -0.1, -0.42, 0.08, 0, BUTTER),
        dab("sparkle", 0.1, -0.31, 0.08, 0, BUTTER),
      ],
    }),
    lid: f(DUSK, "stars", undefined, { stickers: [dab("moon", 0, 0, 0.5, -15, PAPER)] }),
    back: f(DUSK, "stars"),
    left: f(DUSK, "stars", undefined, { stickers: [dab("bow", 0, 0.25, 0.7, 0, PAPER)] }),
    right: f(DUSK, "stars", undefined, { stickers: [dab("bow", 0, 0.25, 0.7, 0, PAPER)] }),
    base: f(MIST),
  },
  "shop-box": {
    // A sweet shop: white walls, a blush striped awning, cherry red lettering.
    front: f(PAPER, "none", undefined, {
      words: [{ text: "sweet shop", y: 0.41, size: 0.11, font: "serif", ink: CHERRY }],
      stickers: [dab("sparkle", -0.4, 0.41, 0.1, 0, CHERRY), dab("sparkle", 0.4, 0.41, 0.1, 0, CHERRY)],
    }),
    awning: f(BLUSH, "awning"),
    lid: f(BLUSH, "dots"),
    back: f(PAPER, "none", undefined, {
      labels: [{ label: "banner", text: "thank you", at: [0, -0.1], size: 0.8, ink: CHERRY, font: "serif" }],
      stickers: [dab("heart", -0.25, 0.2, 0.16, -12, CHERRY), dab("heart", 0.25, 0.2, 0.16, 12, CHERRY)],
    }),
    left: f(PAPER, "none", undefined, {
      labels: [{ label: "ticket", text: "fresh daily", at: [0, -0.2], size: 0.85, ink: CHERRY, font: "typewriter" }],
      stickers: [dab("cherries", 0, 0.25, 0.5, 0, CHERRY)],
    }),
    right: f(PAPER, "none", undefined, { stickers: [dab("cake", 0, -0.15, 0.6, 0, CHERRY), dab("cherries", 0, 0.28, 0.4, 10, CHERRY)] }),
    base: f(PAPER),
  },

};

/** Turn a face-by-face sketch into a design, placing each text, sticker and label on its face. */
function fromSketch(faces: Face[], sketch: Record<string, Sketch>): Design {
  const byId = new Map(faces.map((face) => [face.id, face]));
  return Object.fromEntries(
    Object.entries(sketch).map(([id, { fill, pattern, text, words = [], stickers = [], labels = [] }]) => {
      const face = byId.get(id);
      if (!face) return [id, { fill, pattern, elements: [] }];
      const { w, h } = artFrame(face);
      const short = Math.min(w, h);
      const elements: FaceElement[] = text ? [textOn(face, text, `${id}-text`)] : [];
      words.forEach((t, i) => {
        const el = textOn(face, t.text, `${id}-words-${i}`, t.font);
        elements.push({ ...el, y: (t.y ?? 0) * h, ...(t.size && { size: t.size * short }), ...(t.ink && { color: t.ink }) });
      });
      stickers.forEach(({ sticker, at, size, rotate = 0, ink }, i) => {
        const [sw, sh] = typeof size === "number" ? [short * size, short * size] : [w * size[0], h * size[1]];
        const el = stickerOn(face, sticker, `${id}-sticker-${i}`);
        elements.push({ ...el, x: at[0] * w, y: at[1] * h, w: sw, h: sh, rotate, ...(ink && { color: ink }) });
      });
      labels.forEach(({ label, text: t, at, size, rotate = 0, ink, font }, i) => {
        const el = labelOn(face, label, t, `${id}-label-${i}`);
        const k = (w * size) / el.w;
        elements.push({ ...el, x: at[0] * w, y: at[1] * h, w: el.w * k, h: el.h * k, rotate, ...(ink && { color: ink }), ...(font && { font }) });
      });
      return [id, { fill, pattern, elements }];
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
