// The body the little machines share, the ticket dispenser and the ATM: a front going straight up, a panel leaning back over
// it, for the ATM a sign standing up again on the panel, then a flat top and a straight back; and strips of slips to tear off
// that come out of a slot in its front, cut out on their own (see pieces.ts).

import type { FaceElement, FontId, ShapeElement, StickerElement, TextElement } from "./design";
import type { InnerLine } from "./lines";
import type { Face, NetTemplate, Tab, Vec2 } from "./net";
import type { ShapeId } from "./shapes";
import type { StickerId } from "./stickers";

const rect = (x: number, y: number, w: number, h: number): Vec2[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];

/** A machine's body, in mm: `low` is how high its front goes straight up, `run` how far its panel leans back, `rise` how high it climbs doing so. */
export type MachineSize = { w: number; d: number; low: number; run: number; rise: number; /** How high the sign on the panel stands; left out, there is none. */ sign?: number };

/** The strips of slips it gives out, each standing on end on the flat net. */
type Slips = {
  id: string;
  name: string;
  /** One slip. */
  w: number;
  h: number;
  perStrip: number;
  strips: number;
  /** How deep (mm) half-round notches between slips dip into a strip; left out, its edges are straight. */
  notch?: number;
  /** How many of the first strip hang out of the slot on the folded machine, the rest of it out of sight inside. */
  out: number;
  /** How far the first of them leans out from the front (degrees); the next goes down until its end lies on the table. */
  tilt: number;
};

type MachineSpec = {
  slug: string;
  name: string;
  blurb: string;
  /** What its body is called among its pieces. */
  body: string;
  size: MachineSize;
  /** The slot in the front: how far below the front's middle, and how wide. */
  slot: { y: number; w: number };
  slips: Slips;
};

/** How long a machine's panel is, from the front up to the top or the sign. */
export const panelLength = ({ run, rise }: MachineSize) => Math.hypot(run, rise);

/** The flaps under the panel: slanting in so far at their low end that the right one clears the panel on the flat net. */
const WING = { depth: 12, low: 30, high: 6 };
/** The flaps behind the sign: slanting in at both ends, clear of the panel's flaps beside them on the flat net. */
const EAR = { depth: 8, taper: 3 };
/** How far clear of the body, and of each other, the strips lie on the flat net. */
const STRIPS_CLEAR = 20;
const STRIPS_GAP = 4;

function body({ w, d, low, run, rise, sign = 0 }: MachineSize): { faces: Face[]; tabs: Tab[]; foot: number; front: number } {
  const panel = Math.hypot(run, rise);
  const lean = (Math.atan2(run, rise) * 180) / Math.PI;
  const top = d - run;
  /** Down the flat net: the top, the sign and the panel over the front, whose foot is every wall's. */
  const y = { sign: top, panel: top + sign, front: top + sign + panel, foot: top + sign + panel + low };
  /** Along the flat net, from the front: the right side, the back, the left side. */
  const x = { right: w, back: w + d, left: 2 * w + d };
  const height = low + rise + sign;
  const head = y.foot - height;
  const knee = y.foot - low;
  /** Where the panel ends and the sign begins, on the sides' slanting edges. */
  const bend = head + sign;
  // The left side has a corner more before its slanting edge.
  const past = sign ? 1 : 0;
  return {
    foot: y.foot,
    front: y.front,
    faces: [
      // The front goes on up into the panel leaning back, the sign and the top level; the sides and the back stand in a row beside it.
      { id: "top", name: "Top", points: rect(0, 0, w, top), fold: sign ? 90 : 90 - lean },
      // Upright again: it bends the other way from the rest.
      ...(sign ? [{ id: "sign", name: "Sign", points: rect(0, y.sign, w, sign), fold: -lean }] : []),
      { id: "panel", name: "Panel", points: rect(0, y.panel, w, panel), fold: lean },
      { id: "front", name: "Front", points: rect(0, y.front, w, low) },
      { id: "right", name: "Right", points: [[x.right, knee], ...(sign ? [[x.right + run, bend] as Vec2] : []), [x.right + run, head], [x.back, head], [x.back, y.foot], [x.right, y.foot]] },
      { id: "back", name: "Back", points: rect(x.back, head, w, height) },
      { id: "left", name: "Left", points: [[x.left, head], [x.left + top, head], ...(sign ? [[x.left + top, bend] as Vec2] : []), [x.left + d, knee], [x.left + d, y.foot], [x.left, y.foot]] },
    ],
    tabs: [
      // The row closed round, glued to the front.
      { face: "left", edge: 2 + past },
      // A snap-lock below: the recess on the back, the tongue on the front, a hook on either side.
      { face: "back", edge: 2, kind: "snap", part: "notch", across: d },
      { face: "right", edge: 3 + past, kind: "snap", part: "side", across: w, mirror: true },
      { face: "left", edge: 3 + past, kind: "snap", part: "side", across: w },
      { face: "front", edge: 2, kind: "snap", part: "tongue", across: d },
      // The top tucks in behind the back. Nothing holds it or the panel but that, so the whole front opens; the sides'
      // flaps lie under both.
      { face: "top", edge: 0, kind: "tuck" },
      { face: "right", edge: 1 + past, kind: "dust" },
      { face: "left", edge: 0, kind: "dust", mirror: true },
      { face: "right", edge: 0, kind: "dust", shape: "taper", depth: WING.depth, taper: [WING.low, WING.high] },
      { face: "left", edge: 1 + past, kind: "dust", shape: "taper", depth: WING.depth, taper: [WING.high, WING.low] },
      ...(sign ? ["right", "left"].map((face): Tab => ({ face, edge: 1, kind: "dust", shape: "taper", depth: EAR.depth, taper: [EAR.taper, EAR.taper] })) : []),
    ],
  };
}

/** A strip's outline, its top left corner at (x, y): half-round notches at each tear where it has any. */
function stripOutline({ w, h, perStrip, notch: deep }: Slips, x: number, y: number): Vec2[] {
  const len = h * perStrip;
  if (!deep) return rect(x, y, w, len);
  const tears = Array.from({ length: perStrip - 1 }, (_, i) => y + h * (i + 1));
  const STEPS = 6;
  /** A half-round notch into the strip from the edge at `ex`, about `cy`, `dir` +1 going in to the right. */
  const notch = (ex: number, cy: number, down: boolean, dir: number): Vec2[] =>
    Array.from({ length: STEPS + 1 }, (_, s) => {
      const a = (s / STEPS) * Math.PI;
      const dy = Math.cos(a) * deep * (down ? -1 : 1);
      return [Math.round((ex + dir * Math.sin(a) * deep) * 100) / 100, Math.round((cy + dy) * 100) / 100] as Vec2;
    });
  const right = tears.flatMap((cy) => notch(x + w, cy, true, -1));
  const left = [...tears].reverse().flatMap((cy) => notch(x, cy, false, 1));
  return [[x, y], [x + w, y], ...right, [x + w, y + len], [x, y + len], ...left];
}

export function machine({ slug, name, blurb, body: bodyName, size, slot, slips }: MachineSpec): NetTemplate {
  const { w, d, low } = size;
  const box = body(size);
  const onFront = (x: number, y: number): Vec2 => [w / 2 + x, box.front + low / 2 + y];
  const stripsX = 2 * (w + d) + STRIPS_CLEAR;
  const stripX = (i: number) => stripsX + i * (slips.w + STRIPS_GAP);
  const strips: Face[] = Array.from({ length: slips.strips }, (_, i) => ({
    // Numbered where there are several.
    id: slips.strips > 1 ? `${slips.id}-${i + 1}` : slips.id,
    name: slips.strips > 1 ? `${slips.name} ${i + 1}` : slips.name,
    points: stripOutline(slips, stripX(i), 0),
    // Read along the strip, as a row of slips.
    upright: 90,
  }));
  // The slips hanging out: the last ones of the first strip, each a stretch of it, bending at the tear.
  const [hanging, ...loose] = strips;
  const drop = low / 2 - slot.y - slips.h * Math.cos((slips.tilt * Math.PI) / 180);
  const turn = slips.tilt - (Math.acos(drop / slips.h) * 180) / Math.PI;
  const out = Array.from({ length: slips.out }, (_, i) => {
    const from = slips.h * (slips.perStrip - slips.out + i);
    return {
      id: `${hanging.id}-out-${i + 1}`,
      name: hanging.name,
      points: slips.notch ? hanging.points.filter(([, y]) => y >= from && y <= from + slips.h) : rect(stripsX, from, slips.w, slips.h),
      ...(i && { fold: turn }),
    };
  });
  /** A tear's ends stay clear of the strip's edges, or of the notches in them. */
  const clear = (slips.notch ?? 0) + 0.5;
  const perforations: InnerLine[] = strips.flatMap((s, i) =>
    Array.from({ length: slips.perStrip - 1 }, (_, k) => {
      const [x, y] = [stripX(i), slips.h * (k + 1)];
      return { id: `${s.id}-tear-${k + 1}`, face: s.id, kind: "perforation" as const, a: [x + clear, y] as Vec2, b: [x + slips.w - clear, y] as Vec2 };
    }),
  );
  return {
    slug,
    name,
    blurb,
    root: "front",
    faces: [...box.faces, ...strips],
    tabs: box.tabs,
    lines: [{ id: "slot", face: "front", kind: "slit", a: onFront(-slot.w / 2, slot.y), b: onFront(slot.w / 2, slot.y) }, ...perforations],
    pieces: [
      // It has no page to stand on: its front stands up from its foot.
      { root: "front", name: bodyName, stands: [[0, box.foot], [w, box.foot]] },
      { root: hanging.id, name: hanging.name, on: { face: "front", at: onFront(0, slot.y), from: [stripsX + slips.w / 2, slips.h * (slips.perStrip - slips.out)], tilt: slips.tilt }, bent: out },
      // Torn off and handed out, not kept on the machine: they show on the flat net and the print only.
      ...loose.map((s) => ({ root: s.id, name: s.name, flatOnly: true })),
    ],
  };
}

// ---------------------------------------------------------------------------
// What the machines' example designs are drawn with.

export const page = (fill: string, elements: FaceElement[] = []) => ({ fill, pattern: "none" as const, elements });

/** The things to draw a design with, their ids numbered from 0 after `prefix`. */
export function drawing(prefix: string) {
  let n = 0;
  const id = () => `${prefix}-${n++}`;
  return {
    sticker: (sticker: StickerId, x: number, y: number, w: number, h: number, color: string, rotate = 0): StickerElement => ({ id: id(), kind: "sticker", sticker, x, y, w, h, rotate, color }),
    text: (words: string, x: number, y: number, size: number, color: string, font: FontId, bold = false): TextElement => ({
      id: id(),
      kind: "text",
      text: words,
      x,
      y,
      size,
      rotate: 0,
      color,
      font,
      ...(bold && { bold: true }),
    }),
    /** A plain shape, filled; outlined only when given an outline's ink and width. */
    shape: (kind: ShapeId, x: number, y: number, w: number, h: number, fill: string, look: { radius?: number; outline?: string; line?: number } = {}): ShapeElement => ({
      id: id(),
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
    }),
  };
}
