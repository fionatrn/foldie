import { AWNING_STRIPE, labelOn, normalizeDesign, stickerOn, textOn, type Design, type FaceDesign, type FaceElement, type FontId } from "./design";
import type { LabelId } from "./labels";
import cakeBoxDesign from "./examples/cake-box.json";
import cosmeticBoxDesign from "./examples/cosmetic-box.json";
import displayBoxDesign from "./examples/display-box.json";
import heartBox from "./examples/heart-box.json";
import blindBoxDesign from "./examples/blind-box.json";
import shopBoxDesign from "./examples/shop-box.json";
import { gingerbreadDesign } from "./gingerbread";
import { PHOTO_BOOTH, photoBoothDesign } from "./photobooth";
import { ATM, atmDesign } from "./atm";
import { MILK_CARTON, milkCartonDesign } from "./milk";
import { TICKET_DISPENSER, ticketDispenserDesign } from "./tickets";
import { apply, artFrame, autoTabs, classifyEdges, foldTransforms, seamEdges, type Face, type FlapKind, type Mat, type Mount, type NetTemplate, type PieceInfo, type Tab, type Vec2, type Vec3 } from "./net";
import { withClosures, type Closure } from "./boxes";
import type { Carton } from "./cartons";
import { withLocks } from "./flaps";
import { clampRadius, fullRadius } from "./corners";
import type { StickerId } from "./stickers";
import { inside as within, type InnerLine } from "./lines";
import { fitsOn, type Window, type WindowShape } from "./windows";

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
 * front's foot (so they open opposite ways), each with a tuck flap, dust flaps on the side walls under them. `cut` is what
 * window, if any, is cut out of the front, as a share of the front's width, upright.
 */
function tuckBox(
  slug: string,
  name: string,
  blurb: string,
  [w, d, h]: [number, number, number],
  cut?: { shape: WindowShape; size: number; y?: number },
): NetTemplate {
  const window: Window[] = cut
    ? [{ id: cut.shape, face: "front", shape: cut.shape, x: w + d + w / 2, y: h * (cut.y ?? 0.5), w: w * cut.size, h: w * cut.size * (cut.shape === "arch" ? 1.5 : 1), rotate: 0 }]
    : [];
  return {
    slug,
    name,
    blurb,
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
    ...(window.length && { windows: window }),
  };
}

/**
 * A cosmetic box, after a net of Fiona's own: a slim tuck end box whose lid and base both hang on the front, where its glue
 * tab is too, with a thumb notch at the top of the back, behind the lid's tuck flap, to open it by.
 */
function cosmeticBox(w: number, d: number, h: number): NetTemplate {
  // Half the box's width each, so the two at an end lie side by side under its lid.
  const dust = { kind: "dust", depth: w / 2 - 0.5 } as const;
  return {
    slug: "cosmetic-box",
    name: "Cosmetic box",
    blurb: "A slim carton with a thumb notch to open it by.",
    root: "base",
    faces: [
      { id: "front", name: "Front", points: rect(0, 0, w, h) },
      { id: "right", name: "Right", points: rect(w, 0, d, h) },
      { id: "back", name: "Back", points: rect(w + d, 0, w, h) },
      { id: "left", name: "Left", points: rect(2 * w + d, 0, d, h) },
      { id: "lid", name: "Lid", points: rect(0, -d, w, d) },
      { id: "base", name: "Base", points: rect(0, h, w, d), upright: 180 },
    ],
    tabs: [
      { face: "lid", edge: 0, kind: "tuck" },
      { face: "base", edge: 2, kind: "tuck" },
      { face: "right", edge: 0, ...dust },
      { face: "right", edge: 2, ...dust, mirror: true },
      { face: "left", edge: 0, ...dust, mirror: true },
      { face: "left", edge: 2, ...dust },
      { face: "front", edge: 3 },
    ],
    profiles: [{ face: "back", edge: 0, profile: "thumb" }],
  };
}

/**
 * A blind box, as little surprise figures come in: six walls `s` mm wide and `h` tall round a hexagon, closed by a glue tab. The
 * lid and the base both hang on the front and tuck in behind the back, resting on flaps on the four walls between.
 */
function blindBox(s: number, h: number): NetTemplate {
  /** The hexagon's depth, from the front to the back. */
  const deep = s * Math.sqrt(3);
  const walls = [
    ["back-left", "Back left"],
    ["left", "Left"],
    ["front", "Front"],
    ["right", "Right"],
    ["back-right", "Back right"],
    ["back", "Back"],
  ];
  const x = walls.findIndex(([id]) => id === "front") * s;
  /** Its far side from y down, over or under the front. */
  const hexagon = (y: number): Vec2[] => [[x, y], [x + s, y], [x + 1.5 * s, y + deep / 2], [x + s, y + deep], [x, y + deep], [x - s / 2, y + deep / 2]];
  // Slanting in at more than the hexagon's corners do, so they clear each other folded, and the lid and base flat.
  const depth = s * 0.45;
  const dust: Pick<Tab, "kind" | "shape" | "depth" | "taper"> = { kind: "dust", shape: "taper", depth, taper: [depth * 0.7, depth * 0.7] };
  return {
    // Its first name: designs saved on it go by this.
    slug: "mystery-box",
    name: "Blind box",
    blurb: "A six-sided box for a little surprise.",
    root: "base",
    // Its front nearly facing you, a wall seen on either side of it.
    yaw: -10,
    faces: [
      // Each a sixth of the way round from the one before.
      ...walls.map(([id, name], i): Face => ({ id, name, points: rect(i * s, 0, s, h), fold: id === "front" ? 90 : 60 })),
      { id: "lid", name: "Lid", points: hexagon(-deep) },
      { id: "base", name: "Base", points: hexagon(h), upright: 180 },
    ],
    tabs: [
      { face: "lid", edge: 0, kind: "tuck", depth: 12 },
      { face: "base", edge: 3, kind: "tuck", depth: 12 },
      ...["back-left", "left", "right", "back-right"].flatMap((face): Tab[] => [
        { face, edge: 0, ...dust },
        { face, edge: 2, ...dust },
      ]),
      { face: "back", edge: 1 },
    ],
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

/** How far (degrees) a shop box's awning bends down from its lid. */
const AWNING_TILT = 50;

/**
 * A shop box: a carton `w` wide, `d` deep and `h` tall with a window in its front and a striped awning, its hem a row of
 * scallops bulging out, one to each stripe, running on from the lid's front edge and sloping down over the window, with a
 * wall under each of its sides glued to the front. The lid folds over from the back; the base tucks in at the front.
 */
function shopBox(w: number, d: number, h: number): NetTemplate {
  const awning = Math.min(d * 0.55, 20);
  // Its hem: scallops bulging out, one to each of its stripes, from edge to edge.
  const [x0, y0] = [w + d, -d - awning];
  const count = Math.round(w / AWNING_STRIPE);
  const step = w / count;
  const hem: Vec2[] = [[x0, y0]];
  for (let k = 0; k < count; k++)
    for (let i = 1; i <= 8; i++) {
      const t = i / 8;
      hem.push([x0 + step * (k + t), i === 8 ? y0 : y0 - step * 0.45 * Math.sin(Math.PI * t)]);
    }
  // Its side walls: under each side of the awning, down to where its hem comes, and back to the front, glued to it.
  const tilt = (AWNING_TILT * Math.PI) / 180;
  const [out, down] = [awning * Math.sin(tilt) * Math.cos(tilt), awning * Math.sin(tilt) ** 2];
  const x1 = x0 + w;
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
      { id: "awning", name: "Awning", points: [...hem, [x1, -d], [x0, -d]], upright: 180, fold: AWNING_TILT },
      { id: "awning-left", name: "Awning side", points: [[x0, y0], [x0, -d], [x0 - out, -d - down]], fold: 90 },
      { id: "awning-right", name: "Awning side", points: [[x1, -d], [x1, y0], [x1 + out, -d - down]], fold: 90 },
      { id: "base", name: "Base", points: rect(0, h, w, d), upright: 180 },
    ],
    tabs: [
      { face: "base", edge: 2, kind: "tuck" },
      { face: "left", edge: 2, kind: "dust" },
      { face: "right", edge: 2, kind: "dust", mirror: true },
      { face: "lid", edge: 1, kind: "dust", shape: "taper", depth: d * 0.8 },
      { face: "lid", edge: 3, kind: "dust", shape: "taper", depth: d * 0.8 },
      { face: "right", edge: 1 },
      { face: "awning-left", edge: 1 },
      { face: "awning-right", edge: 2 },
    ],
    windows: [{ id: "window", face: "front", shape: "rounded", x: w / 2, y: h * 0.5, w: w * 0.6, h: h * 0.6, rotate: 0 }],
  };
}

function house(w: number, d: number, h: number, g: number): NetTemplate {
  const r = Math.hypot(w / 2, g);
  const roofFold = 90 - (Math.atan2(g, w / 2) * 180) / Math.PI;
  return {
    slug: "little-house",
    name: "Gingerbread house",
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

/** How big the mailer and the snaplock box are, in mm: half the wide box Fiona built in the template editor, so both lie flat on A4. */
const LOW = [75, 60, 20] as const;

/**
 * A mailer box, its walls hung on the base, held without glue: the side walls fold over double, their tabs going through slots
 * in the base, and hold the ears of the front and back between them. The lid folds over from the back and tucks in behind the
 * front, a thumb notch there to pull it out by.
 */
function mailerBox(w: number, d: number, h: number): NetTemplate {
  const net: NetTemplate = {
    slug: "mailer-box",
    name: "Mailer box",
    blurb: "A low box with a thumb notch to open it by.",
    root: "base",
    faces: [
      { id: "base", name: "Base", points: rect(0, 0, w, d) },
      { id: "front", name: "Front", points: rect(0, -h, w, h) },
      { id: "back", name: "Back", points: rect(0, d, w, h), upright: 180 },
      { id: "left", name: "Left", points: rect(-h, 0, h, d), upright: -90 },
      { id: "right", name: "Right", points: rect(w, 0, h, d), upright: 90 },
      { id: "lid", name: "Lid", points: rect(0, d + h, w, d), layer: 1 },
    ],
    tabs: [
      { face: "left", edge: 3, kind: "wall", lock: true },
      { face: "right", edge: 1, kind: "wall", lock: true },
      // Slanting off towards the base, full depth at the rim.
      { face: "front", edge: 1, kind: "dust", mirror: true },
      { face: "front", edge: 3, kind: "dust" },
      { face: "back", edge: 1, kind: "dust" },
      { face: "back", edge: 3, kind: "dust", mirror: true },
    ],
  };
  return withLocks(withClosures(net, [{ kind: "tuck-notch", page: "back", edge: 2 }]));
}

/**
 * A snaplock box: four walls in a row closed by a glue tab, a snap-lock below that holds without glue, and a lid from the
 * back with a tuck flap.
 */
function snaplockBox(w: number, d: number, h: number): NetTemplate {
  const net: NetTemplate = {
    slug: "snaplock-box",
    name: "Snaplock box",
    blurb: "A low box whose bottom snaps shut without glue.",
    root: "front",
    faces: [
      { id: "left", name: "Left", points: rect(0, 0, d, h) },
      { id: "front", name: "Front", points: rect(d, 0, w, h) },
      { id: "right", name: "Right", points: rect(d + w, 0, d, h) },
      { id: "back", name: "Back", points: rect(2 * d + w, 0, w, h) },
      { id: "lid", name: "Lid", points: rect(2 * d + w, -d, w, d), upright: 180 },
    ],
    // A little narrower than usual, so the row of walls fits along an A4 sheet.
    tabs: [{ face: "left", edge: 3, depth: 6 }],
    // It has no page to stand on: its front stands up from its foot.
    pieces: [{ root: "front", stands: [[d, h], [d + w, h]] }],
  };
  return withClosures(net, [
    { kind: "snap", page: "front", edge: 2 },
    { kind: "tuck", page: "back", edge: 0 },
  ]);
}

/** The little house: its width, depth, the height of its walls and of its gables over them. */
const HOUSE = [56, 48, 40, 26] as const;

/** The templates on the shelf, in the order Fiona gave them; the first is the one picked when the page opens. */
export const TEMPLATES: NetTemplate[] = [
  cosmeticBox(40, 40, 115),
  PHOTO_BOOTH,
  shopBox(7 * AWNING_STRIPE, 34, 80),
  TICKET_DISPENSER,
  blindBox(30, 90),
  ATM,
  cakeBox(80, 40),
  tuckBox("heart-box", "Heart box", "A tall carton with a heart window.", [54, 34, 100], { shape: "heart", size: 0.62, y: 0.46 }),
  tuckBox("display-box", "Display box", "A tall carton with an arched window.", [54, 34, 100], { shape: "arch", size: 0.6, y: 0.5 }),
  cakeSlice(95, 40, 40),
  MILK_CARTON,
  house(...HOUSE),
  tuckBox("tea-box", "Tea box", "A tall carton with a tuck flap at each end.", [54, 34, 100]),
  mailerBox(...LOW),
  snaplockBox(...LOW),
];

/** Taken off the shelf, but still there for designs already made from them. */
const RETIRED: NetTemplate[] = [
  box("cube", "Cube", "Six equal squares. The classic photo cube.", 50, 50, 50),
  box("gift-box", "Gift box", "A flat rectangular box for small presents.", 70, 45, 30),
  pyramid(60, 58),
  prism(96, 42),
];

export function getTemplate(slug: string) {
  return TEMPLATES.find((t) => t.slug === slug) ?? RETIRED.find((t) => t.slug === slug);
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
  "mailer-box": {
    // A parcel for a friend: dusk blue and paper white, a bow on the lid, hearts round the sides.
    lid: f(MIST, "ribbon-cross", undefined, { stickers: [dab("bow", 0, 0, 0.55, 0, PAPER)] }),
    front: f(MIST, "none", undefined, { stickers: [dab("heart", -0.38, 0, 0.45, -10, DUSK), dab("heart", 0.38, 0, 0.45, 10, DUSK)] }),
    back: f(MIST, "none", undefined, { words: [{ text: "happy mail", size: 0.42, font: "script", ink: DUSK }] }),
    left: f(MIST, "hearts"),
    right: f(MIST, "hearts"),
    base: f(PAPER),
  },
  "snaplock-box": {
    // Treats from the garden: sage and paper white, a wreath on the lid.
    lid: f(SAGE, "none", undefined, { stickers: [dab("wreath", 0, 0, 0.75, 0, MOSS), dab("cherries", 0, 0, 0.28, 0, MOSS)] }),
    front: f(PAPER, "none", undefined, {
      words: [{ text: "little treats", size: 0.4, font: "script", ink: MOSS }],
      stickers: [dab("sprig", -0.42, 0, 0.6, -20, MOSS), dab("sprig", 0.42, 0, 0.6, 20, MOSS)],
    }),
    back: f(PAPER, "leaves"),
    left: f(SAGE, "leaves"),
    right: f(SAGE, "leaves"),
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

export const EXAMPLE_DESIGNS: Record<string, Design> = {
  ...Object.fromEntries(Object.entries(EXAMPLE_SKETCHES).map(([slug, sketch]) => [slug, fromSketch(getTemplate(slug)?.faces ?? [], sketch)])),
  // Fiona's own designs, made in the design zone and kept as they were drawn.
  "cake-box": normalizeDesign(cakeBoxDesign, getTemplate("cake-box")?.faces ?? []),
  "cosmetic-box": normalizeDesign(cosmeticBoxDesign, getTemplate("cosmetic-box")?.faces ?? []),
  "display-box": normalizeDesign(displayBoxDesign, getTemplate("display-box")?.faces ?? []),
  "heart-box": normalizeDesign(heartBox, getTemplate("heart-box")?.faces ?? []),
  "mystery-box": normalizeDesign(blindBoxDesign, getTemplate("mystery-box")?.faces ?? []),
  "shop-box": normalizeDesign(shopBoxDesign, getTemplate("shop-box")?.faces ?? []),
  "little-house": gingerbreadDesign(...HOUSE),
  [PHOTO_BOOTH.slug]: photoBoothDesign(),
  [MILK_CARTON.slug]: milkCartonDesign(),
  [ATM.slug]: atmDesign(),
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
export type Page = { corners: string[]; fold: number; name?: string; /** Degrees its artwork is turned, so it stands upright once folded. */ upright?: number; /** Folded, how many layers out it lies over a page in one plane with it. */ layer?: number };

/** A flap put on the edge between two corners of a page, in place of a glue tab; "none" keeps that edge free of one. */
export type PageFlap = Omit<Tab, "face" | "edge" | "kind"> & { page: string; from: string; to: string; kind?: FlapKind | "none"; /** A glue tab there only as long as the edge meets another one once folded. */ meets?: boolean };

/** What a piece of a net copied from a built-in template is called, and how it goes on the finished shape: see `PieceInfo`. */
export type Part = Pick<PieceInfo, "name" | "on" | "bent" | "flatOnly"> & {
  /** Its page's outline when `bent` was made: once it has another, the piece no longer bends that way. */
  outline?: Vec2[];
};

export type CustomNet = {
  name: string;
  /** The saved template this net was finished as, if it was: finishing it again keeps it in that one's place. */
  id?: string;
  /** The page that stays put while the rest folds around it. */
  root: string;
  /** Every corner, in mm on the flat net. */
  points: Record<string, Vec2>;
  pages: Record<string, Page>;
  /** Where each piece is, by the page the rest of it folds round (the net's `root` for the piece with it); left out, where it lies. */
  poses?: Record<string, Mat>;
  /** The radius (mm) each rounded corner is cut with, by corner; a corner left out is sharp. */
  rounds?: Record<string, number>;
  /** How ends of its boxes are closed: their flaps are worked out from the walls (see `withClosures`). */
  closures?: Closure[];
  /** Flaps its edges carry of their own, in place of the glue tabs worked out from the folded shape. */
  flaps?: PageFlap[];
  /** Holes cut in its pages from the start, as in a handle: finishing it begins with them. */
  holes?: Window[];
  /** Lines drawn on its pages from the start, as a slot is: finishing it begins with them. */
  lines?: InnerLine[];
  /** Its pieces' names and where they are glued, each by the page the piece folds round. */
  parts?: Record<string, Part>;
  /** The line (flat net, mm) a piece without a base stands on once folded, by its root page: as if a base folded there. */
  stands?: Record<string, [Vec2, Vec2]>;
  /** The objects in it still worked out from their size: see `Carton`. */
  objects?: Carton[];
};

let made = 0;
/** A fresh id, for a page or a corner. */
export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(made++).toString(36)}`;

export function customToTemplate(net: CustomNet): NetTemplate {
  const t = customShape(net);
  const seams = net.flaps?.some((f) => f.meets) && seamEdges(t);
  const own = ownFlaps(net).flatMap(({ meets, ...f }) => (meets && seams && !seams.has(`${f.face}:${f.edge}`) ? [] : [f]));
  const tabs = [...autoTabs(t, new Set(own.map((f) => `${f.face}:${f.edge}`))), ...own.flatMap(({ kind, ...f }) => (kind === "none" ? [] : [{ ...f, ...(kind && { kind }) }]))];
  return withClosures({ ...t, tabs }, net.closures);
}

/** The net's own flaps, each on its page's edge; one whose edge is gone, or has a corner more now, is left out. */
function ownFlaps(net: CustomNet) {
  return (net.flaps ?? []).flatMap(({ page, from, to, ...flap }) => {
    const corners = net.pages[page]?.corners ?? [];
    const edge = corners.findIndex((k, i) => k === from && corners[(i + 1) % corners.length] === to);
    return edge < 0 ? [] : [{ face: page, edge, ...flap }];
  });
}

/** A custom net's pages as a template, without its glue tabs. */
function customShape(net: CustomNet): NetTemplate {
  const ids = Object.keys(net.pages);
  const faces: Face[] = ids.map((id, i) => {
    const page = net.pages[id];
    const round = page.corners.map((c) => net.rounds?.[c] ?? 0);
    return {
      id,
      name: page.name || `Page ${i + 1}`,
      points: page.corners.map((c) => net.points[c]),
      fold: page.fold,
      ...(round.some(Boolean) && { round }),
      ...(page.layer && { layer: page.layer }),
      ...(page.upright && { upright: page.upright }),
    };
  });
  const holes = net.holes?.filter((w) => faces.some((f) => f.id === w.face && fitsOn(w, f)));
  const lines = net.lines?.filter((l) => net.pages[l.face]);
  const placed = [...new Set([net.stands, net.parts, net.poses].flatMap((x) => Object.keys(x ?? {})))].filter((id) => net.pages[id]);
  return {
    slug: "custom",
    name: net.name || TEMPLATE_DEFAULT,
    blurb: "Your own net.",
    root: net.pages[net.root] ? net.root : ids[0],
    faces,
    ...((net.poses || net.stands || net.parts) && {
      pieces: placed.map((root) => {
        const { name, on, bent } = net.parts?.[root] ?? {};
        return {
          root,
          ...(name && { name }),
          // A piece that bends only once finished (see `withParts`) lies loose until then.
          ...(on && !bent && holds(on, faces) && { on }),
          ...(net.poses?.[root] && { pose: net.poses[root] }),
          ...(net.stands?.[root] && { stands: net.stands[root] }),
        };
      }),
    }),
    ...(holes?.length && { windows: holes }),
    ...(lines?.length && { lines }),
    // Glue tabs come from the folded shape: wherever two cut edges meet.
    tabs: [],
  };
}

/** Whether the page a piece is glued to is there still, and reaches as far as the point it is glued at. */
const holds = (on: Mount, faces: Face[]) => faces.some((f) => f.id === on.face && within(on.at, f.points));

/**
 * `t`, made from `net`, with its pieces as they are on the finished shape: strips hanging out of it bent, and those that go
 * with it loose out of the way. In the editor they lie on the table instead.
 */
export function withParts(t: NetTemplate, net: CustomNet): NetTemplate {
  if (!net.parts) return t;
  const same = (a: Vec2[], b: Vec2[] = []) => a.length === b.length && a.every((p, i) => Math.hypot(p[0] - b[i][0], p[1] - b[i][1]) < 0.01);
  return {
    ...t,
    pieces: t.pieces?.map((p) => {
      const { on, bent, outline, flatOnly } = net.parts![p.root] ?? {};
      if (on && bent && holds(on, t.faces) && same(t.faces.find((f) => f.id === p.root)!.points, outline)) return { ...p, on, bent };
      return bent || flatOnly ? { ...p, flatOnly: true } : p;
    }),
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
export function cross(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2) {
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
  return { ...withoutRound(net, [point]), points, pages: { ...net.pages, [on[0]]: { ...page, corners: page.corners.filter((c) => c !== point) } } };
}

/** `net` without the radii of corners `points`. */
function withoutRound(net: CustomNet, points: string[]): CustomNet {
  if (!net.rounds || !points.some((p) => p in net.rounds!)) return net;
  const rounds = { ...net.rounds };
  for (const p of points) delete rounds[p];
  return { ...net, rounds };
}

/**
 * The largest radius (mm) corner `point` can be rounded to, its curve then reaching the nearer corner beside it; 0 where it
 * can't be: where pages meet (a fold), or where an edge of its glues to another page once folded.
 */
export function fullRound(net: CustomNet, point: string): number {
  const on = pagesAt(net, point);
  if (on.length !== 1) return 0;
  const corners = net.pages[on[0]].corners;
  const j = corners.indexOf(point);
  const n = corners.length;
  const cut = new Set(
    classifyEdges(customToTemplate(net))
      .filter((e) => e.face === on[0] && e.kind === "cut")
      .map((e) => e.edge),
  );
  if (!cut.has((j - 1 + n) % n) || !cut.has(j)) return 0;
  return fullRadius(
    corners.map((c) => net.points[c]),
    j,
  );
}

/** The net with corner `point` rounded to radius `r` (mm), kept between sharp and full; or why it can't be. */
export function roundCorner(net: CustomNet, point: string, r: number): CustomNet | string {
  const full = fullRound(net, point);
  if (!full) return "Pages meet at that corner";
  const page = net.pages[pagesAt(net, point)[0]];
  const kept = clampRadius(
    page.corners.map((c) => net.points[c]),
    page.corners.indexOf(point),
    r,
  );
  if (!kept) return withoutRound(net, [point]);
  return { ...net, rounds: { ...net.rounds, [point]: kept } };
}

/** The net without the pages `ids`, and without the corners no page has any more. */
export function removePages(net: CustomNet, ids: string[]): CustomNet {
  const pages = { ...net.pages };
  for (const id of ids) delete pages[id];
  const used = new Set(Object.values(pages).flatMap((pg) => pg.corners));
  const points = Object.fromEntries(Object.entries(net.points).filter(([id]) => used.has(id)));
  const kept = {
    ...(net.flaps && { flaps: net.flaps.filter((f) => pages[f.page]) }),
    ...(net.holes && { holes: net.holes.filter((w) => pages[w.face]) }),
    ...(net.lines && { lines: net.lines.filter((l) => pages[l.face]) }),
    ...(net.parts && { parts: Object.fromEntries(Object.entries(net.parts).filter(([id]) => pages[id])) }),
  };
  return { ...withoutRound(net, Object.keys(net.points).filter((id) => !used.has(id))), ...kept, pages, points, root: pages[net.root] ? net.root : Object.keys(pages)[0] };
}
