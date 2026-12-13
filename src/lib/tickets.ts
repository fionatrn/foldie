// The ticket dispenser: a pink box with a screen on its front and a slot to pull tickets from, and strips of tickets to
// tear off, perforated between tickets and notched there. Each piece is cut out on its own (see pieces.ts).

import type { Design, FaceElement, FontId, StickerElement, TextElement } from "./design";
import type { Face, NetTemplate, Tab, Vec2 } from "./net";
import type { InnerLine } from "./lines";
import type { StickerId } from "./stickers";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

// The dispenser: 7 cm wide, 4 deep, 8.5 tall; its front on the base's far side, as the 3D view faces it.
const W = 70;
const D = 40;
const H = 85;
const FRONT: Vec2 = [D + W / 2, D + H / 2];
const onFront = (x: number, y: number): Vec2 => [FRONT[0] + x, FRONT[1] + y];
const SCREEN = { w: 56, h: 36, y: -11 };
const SLOT = { y: 27, w: 44 };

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

function body(): { faces: Face[]; tabs: Tab[] } {
  return {
    faces: [
      { id: "lid", name: "Top", points: rect(D, 0, W, D) },
      { id: "front", name: "Front", points: rect(D, D, W, H) },
      { id: "base", name: "Base", points: rect(D, D + H, W, D) },
      { id: "back", name: "Back", points: rect(D, 2 * D + H, W, H), upright: 180 },
      { id: "left", name: "Left", points: rect(0, D, D, H) },
      { id: "right", name: "Right", points: rect(D + W, D, D, H) },
    ],
    tabs: [
      { face: "lid", edge: 1, kind: "tuck" },
      { face: "base", edge: 1 },
      { face: "base", edge: 3 },
      { face: "back", edge: 1 },
      { face: "back", edge: 2 },
      { face: "back", edge: 3 },
    ],
  };
}

function ticketDispenser(): NetTemplate {
  const box = body();
  const strips: Face[] = Array.from({ length: STRIPS }, (_, i) => ({
    id: `tickets-${i + 1}`,
    name: `Tickets ${i + 1}`,
    points: stripOutline(170 + i * (TICKET.w + 4), 50),
    // Read along the strip, as a row of tickets.
    upright: 90,
  }));
  const perforations: InnerLine[] = strips.flatMap((s, i) =>
    Array.from({ length: PER_STRIP - 1 }, (_, k) => {
      const [x, y] = [170 + i * (TICKET.w + 4), 50 + TICKET.h * (k + 1)];
      return { id: `${s.id}-tear-${k + 1}`, face: s.id, kind: "perforation" as const, a: [x + NOTCH + 0.5, y] as Vec2, b: [x + TICKET.w - NOTCH - 0.5, y] as Vec2 };
    }),
  );
  // Tickets on the table in front of it, in rows across: the base's near edge is its front.
  const table = (i: number): Vec2 => [D + W / 2 + (i % 2 ? 8 : -8), D + H - 16 - i * (TICKET.w + 6)];
  return {
    slug: "ticket-dispenser",
    name: "Ticket dispenser",
    blurb: "A pink box to pull tickets from, with strips of tear-off tickets.",
    root: "base",
    faces: [...box.faces, { id: "screen", name: "Screen", points: rect(170, 0, SCREEN.w, SCREEN.h) }, ...strips],
    tabs: box.tabs,
    lines: [{ id: "slot", face: "front", kind: "slit", a: onFront(-SLOT.w / 2, SLOT.y), b: onFront(SLOT.w / 2, SLOT.y) }, ...perforations],
    profiles: [{ face: "screen", edge: 0, profile: "rounded" }],
    pieces: [
      { root: "base", name: "Dispenser" },
      { root: "screen", name: "Screen", on: { face: "front", at: onFront(0, SCREEN.y) } },
      ...strips.map((s, i) => ({ root: s.id, name: s.name, on: { face: "base", at: table(i), stand: true, turn: 90 } })),
    ],
  };
}

export const TICKET_DISPENSER = ticketDispenser();

// ---------------------------------------------------------------------------
// Its example design: pink on pink, tickets in four pinks, some with a treat written on.

const PINK = "#E57FA5";
const PALE = "#FBEFF2";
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

/** One strip of tickets: across it, each ticket's treat (or a line to write one on), its number, ADMIT ONE and ONE DAY. */
function strip(s: number): FaceElement[] {
  const { ink } = STRIP_LOOKS[s];
  return Array.from({ length: PER_STRIP }, (_, i) => {
    const k = s * PER_STRIP + i;
    const cx = -((TICKET.h * PER_STRIP) / 2) + TICKET.h * (i + 0.5);
    const treat = TREATS[k];
    return [
      treat ? text(treat, cx, -5, 3.6, ink, "script") : sticker("bar", cx, -4.5, 26, 0.6, ink),
      sticker("bar", cx, -1.2, 30, 0.35, ink),
      text(String(k + 1).padStart(2, "0"), cx - 11, 4.6, 5.6, ink, "round", true),
      sticker("bar", cx - 5.3, 4.2, 0.4, 6.5, ink),
      text("ADMIT\nONE", cx + 1.2, 3.4, 2.1, ink, "round", true),
      sticker("bar", cx + 7.4, 4.2, 0.4, 6.5, ink),
      text(s === 1 ? "ONE\nNIGHT" : "ONE\nDAY", cx + 12.2, 3.4, 2.1, ink, "round", true),
    ];
  }).flat();
}

export function ticketDispenserDesign(): Design {
  n = 0;
  return {
    front: page(PINK, [
      text("PULL FOR TICKETS", 0, -34, 4.4, WHITE, "serif", true),
      sticker("slider", 0, 13, 54, 6, WHITE),
      // The slot, in a white bar.
      sticker("bar", 0, SLOT.y, 54, 7, WHITE),
    ]),
    lid: page(PINK),
    base: page(PINK),
    back: page(PINK),
    left: page(PINK),
    right: page(PINK),
    screen: page(PALE, [
      sticker("bar", -10, -14.2, 30, 3.2, "#F4D3DE"),
      text("● ● ●", -22.5, -14.6, 1.8, PINK, "round"),
      sticker("heart-fill", -4, 1.5, 18, 18, "#F4B6C4"),
      sticker("heart-fill", -4, 1.5, 12, 12, PINK),
      sticker("sparkle", -7.5, -1, 4, 4, WHITE),
      sticker("sparkle", 6, 8, 5, 5, "#F4B6C4"),
      sticker("bar", 24, -6, 0.5, 2.5, PINK),
      sticker("bar", 24, -1, 0.5, 2.5, PINK),
      sticker("bar", 24, 4, 0.5, 2.5, PINK),
    ]),
    ...Object.fromEntries(STRIP_LOOKS.map((look, s) => [`tickets-${s + 1}`, page(look.fill, strip(s))])),
  };
}
