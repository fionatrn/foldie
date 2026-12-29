// The patterns a page can carry, as plain paths in mm about the page's middle: drawn as they are on the flat net and the
// print, and set in perspective one by one on the folded shape, where no line may be part of a side's picture.

import { AWNING_STRIPE, mixed, type PatternId } from "./design";
import { artFrame, type Face, type Vec2 } from "./net";
import { isTiled, tiledMarks, type Box } from "./patternTiles";

/**
 * One mark of a pattern: a path of M, L, C and Z, filled, or stroked `line` mm wide too (`filled: false`, only stroked).
 * `ink` is which of the page's colours it is drawn in (see `patternColours`; left out, the pattern's first), and `mix` how
 * far it is from the page's colour to that one: a fade is laid in many plain marks, as a gradient can't be set in perspective.
 */
export type Mark = { d: string; line?: number; filled?: false; opacity?: number; ink?: number; mix?: number };

/** The colour a mark is drawn in, out of the page's colours: the pattern's first where the page has none for it. */
export const markColour = ({ ink = 1, mix }: Mark, colours: string[]) => (mix === undefined ? (colours[ink] ?? colours[1]) : mixed(colours[0], colours[ink], mix));

/** A little sprig, 1 long, its stem's foot at the origin, pointing up: two leaves off a short stem, the leaves pattern's mark. */
const LEAF = "M0,0.5 L0,-0.55 M0,0.18 C-0.18,0.1 -0.5,-0.05 -0.5,-0.3 C-0.26,-0.32 -0.06,-0.12 0,0.18Z M0,-0.12 C0.18,-0.2 0.5,-0.35 0.5,-0.6 C0.26,-0.62 0.06,-0.42 0,-0.12Z";
/** A small heart, 2 across, centred on the origin. */
const HEART =
  "M0,0.9 C-0.35,0.62 -1,0.2 -1,-0.32 C-1,-0.72 -0.66,-0.95 -0.36,-0.95 C-0.16,-0.95 -0.04,-0.84 0,-0.68 C0.04,-0.84 0.16,-0.95 0.36,-0.95 C0.66,-0.95 1,-0.72 1,-0.32 C1,0.2 0.35,0.62 0,0.9Z";
const SPARKLE = "M0,-1 C0.12,-0.12 0.12,-0.12 1,0 C0.12,0.12 0.12,0.12 0,1 C-0.12,0.12 -0.12,0.12 -1,0 C-0.12,-0.12 -0.12,-0.12 0,-1Z";
const DOT = "M0,-1 C0.5523,-1 1,-0.5523 1,0 C1,0.5523 0.5523,1 0,1 C-0.5523,1 -1,0.5523 -1,0 C-1,-0.5523 -0.5523,-1 0,-1Z";

export const num = (v: number) => String(Math.round(v * 1000) / 1000);

/** A path of M, L, C and Z with each of its points, handles too, moved by `to`. */
export const movePoints = (d: string, to: (p: Vec2) => Vec2) =>
  d.replace(/(-?\d*\.?\d+(?:e-?\d+)?)[\s,]+(-?\d*\.?\d+(?:e-?\d+)?)/gi, (_, x, y) => to([Number(x), Number(y)]).map(num).join(" "));

/** A drawing about the origin, put at (x, y), `size` times as big, turned `deg`. */
function put(d: string, x: number, y: number, size: number, deg = 0) {
  const a = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(a) * size, Math.sin(a) * size];
  return movePoints(d, ([u, v]) => [x + u * c - v * s, y + u * s + v * c]);
}
const box = (x: number, y: number, w: number, h: number) => `M${num(x)} ${num(y)}L${num(x + w)} ${num(y)}L${num(x + w)} ${num(y + h)}L${num(x)} ${num(y + h)}Z`;

/** A pattern's marks, covering a w × h box about the origin. */
function patternMarks(id: PatternId, w: number, h: number): Mark[] {
  const x0 = -w / 2;
  const y0 = -h / 2;
  const marks: Mark[] = [];
  /** Marks in rows `up` apart, `g` apart along them, every other row shifted; `past` beyond the box's far sides. */
  const rows = (g: number, up: number, past: number, mark: (x: number, y: number, r: number, i: number) => Mark) => {
    for (let y = y0 + g / 2, r = 0; y < h / 2 + past; y += up, r++)
      for (let x = x0 + (r % 2 ? g : g / 2), i = 0; x < w / 2 + past; x += g, i++) marks.push(mark(x, y, r, i));
  };
  if (id === "dots") rows(7, 7, 0, (x, y) => ({ d: put(DOT, x, y, 0.9) }));
  else if (id === "stars") rows(13, 13 * 0.8, 13, (x, y, r) => ({ d: put(SPARKLE, x, y, r % 3 ? 2 : 2.8) }));
  else if (id === "hearts") rows(7, 7, 0, (x, y) => ({ d: put(HEART, x, y, 1) }));
  else if (id === "leaves")
    // Little leaves on stems, each turned its own way, in staggered rows.
    rows(11, 11 * 0.85, 11, (x, y, r, i) => {
      const size = (r + i) % 3 ? 4.6 : 5.6;
      return { d: put(LEAF, x, y, size, ((r * 3 + i * 5) % 7) * 50 - 150), line: 0.07 * size };
    });
  else if (id === "stripes") {
    // Leaning lines, from the box's top to its foot.
    const span = w + h;
    for (let i = -span; i < span; i += 6) {
      const at = (y: number) => i + (y + span) / 2;
      if (Math.max(at(y0), at(-y0)) < x0 || Math.min(at(y0), at(-y0)) > -x0) continue;
      marks.push({ d: `M${num(at(y0))} ${num(y0)}L${num(at(-y0))} ${num(-y0)}`, line: 1.3, filled: false, ink: Math.round((i + span) / 6) % 2 ? 2 : 1 });
    }
  } else if (id === "checks") {
    const g = 8;
    for (let y = y0, r = 0; y < h / 2; y += g, r++) for (let x = x0 + (r % 2) * g; x < w / 2; x += g * 2) marks.push({ d: box(x, y, g, g) });
  } else if (id === "awning") {
    // Wide stripes straight down the page, as on a shop's awning, one right in its middle.
    const g = AWNING_STRIPE;
    for (let x = -g / 2 - g * 2 * Math.ceil(w / 2 / (g * 2)); x < w / 2; x += g * 2) marks.push({ d: box(x, y0, g, h) });
  } else if (id === "lattice") {
    // Lines of icing crossing in tall diamonds: one path, so a crossing is no stronger than the lines.
    const [gx, gy] = [7, 10];
    const across = w / 2 + (h * gx) / gy;
    let d = "";
    for (let i = -Math.ceil(across / gx); i * gx <= across; i++)
      for (const lean of [-1, 1]) {
        const run = ((lean * h) / 2) * (gx / gy);
        d += `M${num(i * gx - run)} ${num(y0)}L${num(i * gx + run)} ${num(-y0)}`;
      }
    marks.push({ d, line: 1.2, filled: false });
  } else if (id === "ribbon" || id === "ribbon-cross") {
    marks.push({ d: box(-5, y0, 10, h), opacity: 0.9 });
    if (id === "ribbon-cross") marks.push({ d: box(x0, -5, w, 10), opacity: 0.9 });
  }
  return marks;
}

/** The box a page takes in its art's upright frame, turned `turn` degrees clockwise about the frame's origin. */
export function artBox(face: Face, turn = 0): Box {
  const { cx, cy, rot } = artFrame(face);
  const a = (-(rot + turn) * Math.PI) / 180;
  const at = face.points.map(([x, y]) => [(x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)]);
  const [xs, ys] = [at.map((p) => p[0]), at.map((p) => p[1])];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** How much bigger than its page a pattern is laid out: a triangle's middle is not the middle of its box. */
const PAST = 1.5;
/** The marks of a page's pattern, about its art's middle, laid `turn` degrees clockwise from the page's own way up. */
export function pagePattern(id: PatternId, face: Face, turn = 0): Mark[] {
  if (turn) return kept(id, artBox(face, turn), turnedPattern(turn), `turned ${num(turn)}`);
  if (isTiled(id)) return kept(id, artBox(face), tiledMarks);
  const { w, h } = artFrame(face);
  return patternMarks(id, w * PAST, h * PAST);
}

/** Lays a pattern over a page's box in a turned frame, and brings its marks back into the page's own. */
const turnedPattern = (turn: number) => (id: PatternId, b: Box): Mark[] => {
  // As far from the origin to either side as the page reaches at most.
  const across = (from: number, size: number) => 2 * Math.max(-from, from + size) * PAST;
  const marks = isTiled(id) ? tiledMarks(id, b) : patternMarks(id, across(b.x, b.w), across(b.y, b.h));
  return marks.map((m) => ({ ...m, d: put(m.d, 0, 0, 1, turn) }));
};

const laid = new Map<string, Mark[]>();
/** Marks once worked out, as pages keep their size. */
function kept<T extends string>(id: T, box: Box, make: (id: T, box: Box) => Mark[], as = "") {
  const key = [as, id, ...[box.x, box.y, box.w, box.h].map(num)].join(" ");
  const known = laid.get(key);
  if (known) return known;
  if (laid.size > 200) laid.clear();
  const marks = make(id, box);
  laid.set(key, marks);
  return marks;
}

/** A page's pattern in as few paths as show the same, for drawing it afresh with every turn. */
export function mergedPattern(id: PatternId, face: Face, turn = 0): Mark[] {
  return kept(id, artBox(face), () => {
    const marks: Mark[] = [];
    for (const m of pagePattern(id, face, turn)) {
      // The two ribbons lie on one another: each stays its own, so they show where they cross.
      const same = id === "ribbon-cross" ? undefined : marks.find((k) => k.line === m.line && k.filled === m.filled && k.opacity === m.opacity && k.ink === m.ink && k.mix === m.mix);
      if (same) same.d += m.d;
      else marks.push({ ...m });
    }
    return marks;
  }, `merged ${num(turn)}`);
}

/** A path cut once into its letters and numbers. */
type Cut = { letters: string[]; at: Float64Array };
const cuts = new WeakMap<Mark, Cut>();
/** A kept mark's path with each of its points moved by `to`, as `movePoints` does: quick, for the longest patterns move with every turn. */
export function moveMark(mark: Mark, to: (p: Vec2) => Vec2) {
  let cut = cuts.get(mark);
  if (!cut) {
    const at: number[] = [];
    const letters = mark.d.replace(/(-?\d*\.?\d+(?:e-?\d+)?)[\s,]+(-?\d*\.?\d+(?:e-?\d+)?)/gi, (_, x, y) => (at.push(Number(x), Number(y)), "|")).split("|");
    cut = { letters, at: Float64Array.from(at) };
    cuts.set(mark, cut);
  }
  const { letters, at } = cut;
  let d = letters[0];
  for (let i = 0; i < at.length; i += 2) {
    const [x, y] = to([at[i], at[i + 1]]);
    d += Math.round(x * 1000) / 1000 + " " + Math.round(y * 1000) / 1000 + letters[i / 2 + 1];
  }
  return d;
}
