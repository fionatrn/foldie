// The ticket dispenser: a little pink ticket machine, its screen, lights and keypad printed on its leaning panel and a slot
// in its front to pull tickets from, and strips of tickets to tear off, perforated between tickets and notched there.
// Its net is the one the little machines share (see machine.ts).

import type { Design, FaceElement } from "./design";
import { drawing, machine, page, panelLength } from "./machine";

// The dispenser, shaped as a ticket machine: 7 cm wide, 5 deep, 8.5 tall. Its front goes straight up 3.4 cm, then a panel
// leans back to a top 2.8 cm deep, over a straight back.
const SIZE = { w: 70, d: 50, low: 34, run: 22, rise: 51 };
const SLOT = { y: -10, w: 40 };
const TICKETS = { id: "tickets", name: "Tickets", w: 22, h: 38, perStrip: 4, strips: 4, notch: 2.5, out: 2, tilt: 80 };

export const TICKET_DISPENSER = machine({
  slug: "ticket-dispenser",
  name: "Ticket dispenser",
  blurb: "A little pink ticket machine, with strips of tear-off tickets.",
  body: "Dispenser",
  size: SIZE,
  slot: SLOT,
  slips: TICKETS,
});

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

/** One strip of tickets: across it, each ticket's treat (or a line to write one on), its number, ADMIT ONE and ONE DAY. */
function strip({ text, shape }: ReturnType<typeof drawing>, s: number): FaceElement[] {
  const { ink } = STRIP_LOOKS[s];
  return Array.from({ length: TICKETS.perStrip }, (_, i) => {
    const k = s * TICKETS.perStrip + i;
    const cx = -((TICKETS.h * TICKETS.perStrip) / 2) + TICKETS.h * (i + 0.5);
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
  const draw = drawing("ticket");
  const { sticker, text, shape } = draw;
  const top = -panelLength(SIZE) / 2;
  return {
    // The leaning panel: a banner across its top, the screen, lights down its left, a card slot and keypad on its right.
    panel: page(BODY, [
      shape("square", 0, top + 5.5, SIZE.w, 9, RED),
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
    ...Object.fromEntries(STRIP_LOOKS.map((look, s) => [`tickets-${s + 1}`, page(look.fill, strip(draw, s))])),
  };
}
