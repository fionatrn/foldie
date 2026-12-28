// The ticket dispenser: a little pink ticket machine, its screen, lights and keypad printed on its leaning panel and a slot
// in its front to pull tickets from, and strips of tickets to tear off, perforated between tickets and notched there.
// The tickets are cut out on their own (see pieces.ts).

import type { Design, FaceElement, FontId, ShapeElement, StickerElement, TextElement } from "./design";
import type { ShapeId } from "./shapes";
import type { Face, NetTemplate, Tab, Vec2 } from "./net";
import type { InnerLine } from "./lines";
import type { StickerId } from "./stickers";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

// The dispenser, shaped as a ticket machine: 7 cm wide, 5 deep, 8.5 tall. Its front goes straight up 3.4 cm, then a panel
// leans back to a top 2.8 cm deep, over a straight back.
const W = 70;
const D = 50;
const H = 85;
const LOW = 34;
const TOP = 28;
/** How far the panel leans back, and how long it is. */
const RUN = D - TOP;
const RISE = H - LOW;
const PANEL = Math.hypot(RUN, RISE);
const LEAN = (Math.atan2(RUN, RISE) * 180) / Math.PI;
/** Down the flat net: the top and the panel over the front, whose foot is every wall's. */
const Y = { panel: TOP, front: TOP + PANEL, foot: TOP + PANEL + LOW };
/** Along the flat net, from the front: the right side, the back, the left side. */
const X = { right: W, back: W + D, left: 2 * W + D };
/** Where the ticket strips start, clear of the dispenser. */
const STRIPS_X = 2 * (W + D) + 20;
const FRONT: Vec2 = [W / 2, Y.front + LOW / 2];
const onFront = (x: number, y: number): Vec2 => [FRONT[0] + x, FRONT[1] + y];
const SLOT = { y: -LOW / 2 + 7, w: 40 };

/** A ticket, and a strip of them. */
const TICKET = { w: 22, h: 38 };
const PER_STRIP = 4;
const STRIPS = 4;
/** How deep (mm) the notches between tickets dip into a strip. */
const NOTCH = 2.5;

/** A strip of tickets standing on end, its top left corner at (x, y): its outline, half-round notches at each tear. */
function stripOutline(x: number, y: number): Vec2[] {
  const len = TICKET.h * PER_STRIP;
  const tears = Array.from({ length: PER_STRIP - 1 }, (_, i) => y + TICKET.h * (i + 1));
  const STEPS = 6;
  /** A half-round notch into the strip from the edge at `ex`, about `cy`, `dir` +1 going in to the right. */
  const notch = (ex: number, cy: number, down: boolean, dir: number): Vec2[] =>
    Array.from({ length: STEPS + 1 }, (_, s) => {
      const a = (s / STEPS) * Math.PI;
      const dy = Math.cos(a) * NOTCH * (down ? -1 : 1);
      return [Math.round((ex + dir * Math.sin(a) * NOTCH) * 100) / 100, Math.round((cy + dy) * 100) / 100] as Vec2;
    });
  const right = tears.flatMap((cy) => notch(x + TICKET.w, cy, true, -1));
  const left = [...tears].reverse().flatMap((cy) => notch(x, cy, false, 1));
  return [[x, y], [x + TICKET.w, y], ...right, [x + TICKET.w, y + len], [x, y + len], ...left];
}

/** How many tickets of the first strip hang out of the slot on the folded machine, the rest of it out of sight inside. */
const OUT = 2;
/** How far the first of them leans out from the front (degrees), and the next: down until its end lies on the table. */
const TILT = 80;
const DROP = LOW / 2 - SLOT.y - TICKET.h * Math.cos((TILT * Math.PI) / 180);
const BEND = TILT - (Math.acos(DROP / TICKET.h) * 180) / Math.PI;

/** The flaps under the panel: slanting in so far at their low end that the right one clears the panel on the flat net. */
const WING = { depth: 12, low: 30, high: 6 };

function body(): { faces: Face[]; tabs: Tab[] } {
  const head = Y.foot - H;
  const knee = Y.foot - LOW;
  return {
    faces: [
      // The front goes on up into the panel leaning back and the top level; the sides and the back stand in a row beside it.
      { id: "top", name: "Top", points: rect(0, 0, W, TOP), fold: 90 - LEAN },
      { id: "panel", name: "Panel", points: rect(0, Y.panel, W, PANEL), fold: LEAN },
      { id: "front", name: "Front", points: rect(0, Y.front, W, LOW) },
      { id: "right", name: "Right", points: [[X.right, knee], [X.right + RUN, head], [X.back, head], [X.back, Y.foot], [X.right, Y.foot]] },
      { id: "back", name: "Back", points: rect(X.back, head, W, H) },
      { id: "left", name: "Left", points: [[X.left, head], [X.left + TOP, head], [X.left + D, knee], [X.left + D, Y.foot], [X.left, Y.foot]] },
    ],
    tabs: [
      // The row closed round, glued to the front.
      { face: "left", edge: 2 },
      // A snap-lock below: the recess on the back, the tongue on the front, a hook on either side.
      { face: "back", edge: 2, kind: "snap", part: "notch", across: D },
      { face: "right", edge: 3, kind: "snap", part: "side", across: W, mirror: true },
      { face: "left", edge: 3, kind: "snap", part: "side", across: W },
      { face: "front", edge: 2, kind: "snap", part: "tongue", across: D },
      // The top tucks in behind the back. Nothing holds it or the panel but that, so the whole front opens; the sides'
      // flaps lie under both.
      { face: "top", edge: 0, kind: "tuck" },
      { face: "right", edge: 1, kind: "dust" },
      { face: "left", edge: 0, kind: "dust", mirror: true },
      { face: "right", edge: 0, kind: "dust", shape: "taper", depth: WING.depth, taper: [WING.low, WING.high] },
      { face: "left", edge: 1, kind: "dust", shape: "taper", depth: WING.depth, taper: [WING.high, WING.low] },
    ],
  };
}

function ticketDispenser(): NetTemplate {
  const box = body();
  const strips: Face[] = Array.from({ length: STRIPS }, (_, i) => ({
    id: `tickets-${i + 1}`,
    name: `Tickets ${i + 1}`,
    points: stripOutline(STRIPS_X + i * (TICKET.w + 4), 0),
    // Read along the strip, as a row of tickets.
    upright: 90,
  }));
  // The tickets hanging out: the last ones of the first strip, each a stretch of it, bending at the tear.
  const [hanging, ...loose] = strips;
  const out = Array.from({ length: OUT }, (_, i) => {
    const from = TICKET.h * (PER_STRIP - OUT + i);
    return {
      id: `${hanging.id}-out-${i + 1}`,
      name: hanging.name,
      points: hanging.points.filter(([, y]) => y >= from && y <= from + TICKET.h),
      ...(i && { fold: BEND }),
    };
  });
  const perforations: InnerLine[] = strips.flatMap((s, i) =>
    Array.from({ length: PER_STRIP - 1 }, (_, k) => {
      const [x, y] = [STRIPS_X + i * (TICKET.w + 4), TICKET.h * (k + 1)];
      return { id: `${s.id}-tear-${k + 1}`, face: s.id, kind: "perforation" as const, a: [x + NOTCH + 0.5, y] as Vec2, b: [x + TICKET.w - NOTCH - 0.5, y] as Vec2 };
    }),
  );
  return {
    slug: "ticket-dispenser",
    name: "Ticket dispenser",
    blurb: "A little pink ticket machine, with strips of tear-off tickets.",
    root: "front",
    faces: [...box.faces, ...strips],
    tabs: box.tabs,
    lines: [{ id: "slot", face: "front", kind: "slit", a: onFront(-SLOT.w / 2, SLOT.y), b: onFront(SLOT.w / 2, SLOT.y) }, ...perforations],
    pieces: [
      // It has no page to stand on: its front stands up from its foot.
      { root: "front", name: "Dispenser", stands: [[0, Y.foot], [W, Y.foot]] },
      { root: hanging.id, name: hanging.name, on: { face: "front", at: onFront(0, SLOT.y), from: [STRIPS_X + TICKET.w / 2, TICKET.h * (PER_STRIP - OUT)], tilt: TILT }, bent: out },
      // Torn off and handed out, not kept on the machine: they show on the flat net and the print only.
      ...loose.map((s) => ({ root: s.id, name: s.name, flatOnly: true })),
    ],
  };
}

export const TICKET_DISPENSER = ticketDispenser();

// ---------------------------------------------------------------------------
// Its example design: pink on pink, tickets in four pinks, some with a treat written on.

const PINK = "#E57FA5";
const WHITE = "#FFFFFF";
const PLUM = "#7A2E4C";
/** Each strip's pink, and the ink on it. */
const STRIP_LOOKS = [
  { fill: "#F2C6D3", ink: PLUM },
  { fill: PINK, ink: WHITE },
  { fill: "#EBA5BE", ink: PLUM },
  { fill: "#F6E3DC", ink: "#B0587A" },
];
/** What the first tickets are good for; the rest are left to write on. */
const TREATS = ["Movie night", "Dinner date", "Ice cream", "Surprise gift", "Adventure", "Pizza"];

let n = 0;
const sticker = (sticker: StickerId, x: number, y: number, w: number, h: number, color: string, rotate = 0): StickerElement => ({
  id: `ticket-${n++}`,
  kind: "sticker",
  sticker,
  x,
  y,
  w,
  h,
  rotate,
  color,
});
const text = (words: string, x: number, y: number, size: number, color: string, font: FontId, bold = false): TextElement => ({
  id: `ticket-${n++}`,
  kind: "text",
  text: words,
  x,
  y,
  size,
  rotate: 0,
  color,
  font,
  ...(bold && { bold: true }),
});
const page = (fill: string, elements: FaceElement[] = []) => ({ fill, pattern: "none" as const, elements });
/** A plain shape, filled; outlined only when given an outline's ink and width. */
const shape = (kind: ShapeId, x: number, y: number, w: number, h: number, fill: string, look: { radius?: number; outline?: string; line?: number } = {}): ShapeElement => ({
  id: `ticket-${n++}`,
  kind: "shape",
  shape: kind,
  x,
  y,
  w,
  h,
  rotate: 0,
  filled: true,
  fill,
  ...(look.outline ? { color: look.outline, line: look.line } : { outline: false as const }),
  ...(look.radius && { radius: look.radius }),
});

/** One strip of tickets: across it, each ticket's treat (or a line to write one on), its number, ADMIT ONE and ONE DAY. */
function strip(s: number): FaceElement[] {
  const { ink } = STRIP_LOOKS[s];
  return Array.from({ length: PER_STRIP }, (_, i) => {
    const k = s * PER_STRIP + i;
    const cx = -((TICKET.h * PER_STRIP) / 2) + TICKET.h * (i + 0.5);
    const treat = TREATS[k];
    return [
      treat ? text(treat, cx, -5, 3.6, ink, "script") : shape("square", cx, -4.5, 26, 0.6, ink),
      shape("square", cx, -1.2, 30, 0.35, ink),
      text(String(k + 1).padStart(2, "0"), cx - 11, 4.6, 5.6, ink, "round", true),
      shape("square", cx - 5.3, 4.2, 0.4, 6.5, ink),
      text("ADMIT\nONE", cx + 1.2, 3.4, 2.1, ink, "round", true),
      shape("square", cx + 7.4, 4.2, 0.4, 6.5, ink),
      text(s === 1 ? "ONE\nNIGHT" : "ONE\nDAY", cx + 12.2, 3.4, 2.1, ink, "round", true),
    ];
  }).flat();
}

const BODY = "#F4B3C2";
const RED = "#D9455F";
const SLATE = "#41505E";
const KEYS = "#B9C4D0";
const SHADE = "#E991A3";

export function ticketDispenserDesign(): Design {
  n = 0;
  const top = -PANEL / 2;
  return {
    // The leaning panel: a banner across its top, the screen, lights down its left, a card slot and keypad on its right.
    panel: page(BODY, [
      shape("square", 0, top + 5.5, W, 9, RED),
      shape("heart", -27, top + 5.5, 5, 4.6, WHITE),
      shape("heart", 27, top + 5.5, 5, 4.6, WHITE),
      text("LOVE TICKETS", 0, top + 6.1, 4.6, WHITE, "round", true),
      shape("square", -1, 4, 31.6, 22.6, WHITE, { radius: 2, outline: RED, line: 2.4 }),
      text("● ● ●", -11.5, -3.8, 1.5, RED, "round"),
      text("PULL FOR\nTICKETS", -1, 5.6, 3.6, SLATE, "round", true),
      sticker("lights", -26, 4, 4.6, 24, RED),
      sticker("card-slot", 24, -2.5, 12, 8, SLATE),
      sticker("keypad", 24, 11.5, 12, 13, KEYS),
    ]),
    // The front: the slot in a dark bar, over a deeper pink panel.
    front: page(BODY, [shape("square", 0, 6, 44, 16, SHADE), shape("square", 0, SLOT.y, SLOT.w + 6, 4, SLATE, { radius: 2 })]),
    top: page(BODY),
    back: page(BODY),
    left: page(BODY, [shape("heart", 0, 6, 9, 8.3, RED), shape("heart", -9, -4, 5, 4.6, WHITE), shape("heart", 8, -8, 6, 5.5, RED)]),
    right: page(BODY, [text("made with\nlove", 0, 2, 5, RED, "script")]),
    ...Object.fromEntries(STRIP_LOOKS.map((look, s) => [`tickets-${s + 1}`, page(look.fill, strip(s))])),
  };
}
