// The patterns with colours of their own. Most are one tile that fits against itself on every side, laid as often as a page of
// any size needs, always from its middle; the others are drawn to the page's own size.

import { LEOPARD, TIGER, ZEBRA } from "./coats";
import type { PatternId } from "./design";
import type { Vec2 as Pt } from "./net";
import type { Mark } from "./patterns";

/** A box in a page's upright frame (mm), by its top left corner. */
export type Box = { x: number; y: number; w: number; h: number };
type Tile = { w: number; h: number; marks: Mark[] };

const n1 = (v: number) => String(Math.round(v * 100) / 100);
const point = (p: Pt) => p.map(n1).join(" ");
const rect = (x: number, y: number, w: number, h: number) => `M${n1(x)} ${n1(y)}L${n1(x + w)} ${n1(y)}L${n1(x + w)} ${n1(y + h)}L${n1(x)} ${n1(y + h)}Z`;
/** Chance that falls the same way every time, so a page looks the same wherever and whenever it is drawn. */
const seeded = (s: number) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** A closed soft curve through `p`. */
function blob(p: Pt[]) {
  const k = p.length;
  let d = `M${n1(p[0][0])} ${n1(p[0][1])}`;
  for (let i = 0; i < k; i++) {
    const [a, b, c, e] = [p[(i + k - 1) % k], p[i], p[(i + 1) % k], p[(i + 2) % k]];
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])} ${n1(c[1])}`;
  }
  return d + "Z";
}
/** Points spread evenly but not in rows, also across the tile's edges. */
function scatter(w: number, h: number, count: number, rnd: () => number) {
  const pts: Pt[] = [];
  while (pts.length < count) {
    let best: Pt = [0, 0], far = -1;
    for (let i = 0; i < 40; i++) {
      const c: Pt = [rnd() * w, rnd() * h];
      const near = Math.min(1e9, ...pts.map((p) => { const dx = Math.abs(p[0] - c[0]), dy = Math.abs(p[1] - c[1]); return Math.hypot(Math.min(dx, w - dx), Math.min(dy, h - dy)); }));
      if (near > far) [best, far] = [c, near];
    }
    pts.push(best);
  }
  return pts;
}

/** A fawn's back fades out this far (mm) to either side, in this many steps. */
const FADE_OUT = 28;
const FADE_STEPS = 32;
/** One stretch of a fawn's coat, `w` wide: the back down its middle, drops of light falling away to both sides of it. */
function fawn(w: number): Tile {
  const rnd = seeded(5);
  const h = 44;
  let spots = "";
  for (const [px, py] of scatter(w, h, Math.round((78 * w) / 60), rnd)) {
    const x = px - w / 2;
    const a = Math.sin((x / w) * 2 * Math.PI) * 0.5 + (rnd() - 0.5) * 0.25;
    const s = (0.62 + rnd() * 0.5) * (Math.abs(x) < 5 ? 0.8 : 1);
    const [l, b] = [1.7 * s, 1.02 * s];
    const drop = Array.from({ length: 6 }, (_, k) => {
      const [t, f] = [(k / 6) * 2 * Math.PI, 0.88 + rnd() * 0.26];
      return [b * f * Math.sin(t) * (1 - 0.18 * Math.cos(t)), -l * f * Math.cos(t)];
    });
    // The fine end points up to the back.
    spots += blob(drop.map(([u, v]) => [x + u * Math.cos(a) + v * Math.sin(a), py - h / 2 - u * Math.sin(a) + v * Math.cos(a)]));
  }
  // The back: a dark core and a second, weaker fade far wider than it, laid from wide to narrow.
  const reach = Math.min(FADE_OUT, w / 2 - 1.5);
  const shade = (x: number) => 0.58 * Math.exp(-((x / 3.6) ** 2)) + 0.42 * (0.5 + 0.5 * Math.cos((Math.PI * Math.min(x, reach)) / reach)) ** 1.6;
  const band = (half: number) => {
    // Its edges wave, and run a little past the tile so the next one covers the joint.
    const side = (s: number) =>
      Array.from({ length: 13 }, (_, i): Pt => {
        const y = -h / 2 - 1 + ((h + 2) * i) / 12;
        return [s * (half + Math.min(1, half / 4) * (0.6 * Math.sin((y / h) * 2 * Math.PI + s) + 0.3 * Math.sin((y / h) * 6 * Math.PI + s * 2))), y];
      });
    return `M${[...side(1), ...side(-1).reverse()].map(point).join("L")}Z`;
  };
  const back = Array.from({ length: FADE_STEPS }, (_, i): Mark => {
    const half = reach * (1 - i / FADE_STEPS) ** 1.25;
    return { d: band(half), ink: 2, mix: shade(half * 0.97) };
  });
  return { w, h, marks: [...back, { d: spots }] };
}

/** Five-pointed stars in staggered rows. */
function starTile(): Tile {
  const [w, h] = [13, 13];
  const star = (cx: number, cy: number, r: number, turn: number) => {
    // Five points, each tip a little rounded.
    const p = (rad: number, a: number): Pt => [cx + rad * Math.sin(a), cy - rad * Math.cos(a)];
    let d = "";
    for (let k = 0; k < 5; k++) {
      const a = turn + (k * 2 * Math.PI) / 5, tip = p(r, a), before = p(r * 0.5, a - Math.PI / 5), after = p(r * 0.5, a + Math.PI / 5);
      const near = (q: Pt, f: number): Pt => [tip[0] + (q[0] - tip[0]) * f, tip[1] + (q[1] - tip[1]) * f];
      const [i, o] = [near(before, 0.2), near(after, 0.2)];
      const s = (q: Pt) => q.map(n1).join(" ");
      d += `${k ? "L" : "M"}${s(i)}C${s(near(before, 0.05))} ${s(near(after, 0.05))} ${s(o)}L${s(after)}`;
    }
    return d + "Z";
  };
  return { w, h, marks: [{ d: star(-w / 4, -h / 4, 2, -0.07) + star(w / 4, h / 4, 2, 0.09) }] };
}
/** Arcs about the corners of squares: each square's arcs run on in the next one's, so they flow over the page and stop where another turn cuts them. */
const TURNS = [[1, 1, 1, 2], [2, 2, 3, 1], [3, 0, 2, 3], [2, 2, 2, 1]];
const CELL = 18, RINGS = 6;
function arcs(): Tile {
  const g = CELL, k = g / RINGS, side = TURNS.length * g;
  const segs: { p: Pt[] }[] = [];
  const arc = (c: Pt, r: number, a0: number, a1: number) => {
    const m = Math.max(1, Math.ceil(Math.abs(a1 - a0) / 0.8)), da = (a1 - a0) / m, q = (4 / 3) * Math.tan(da / 4);
    const p: Pt[] = [[c[0] + r * Math.cos(a0), c[1] + r * Math.sin(a0)]];
    for (let i = 0; i < m; i++) {
      const [s, e] = [a0 + i * da, a0 + (i + 1) * da];
      p.push([c[0] + r * (Math.cos(s) - q * Math.sin(s)), c[1] + r * (Math.sin(s) + q * Math.cos(s))], [c[0] + r * (Math.cos(e) + q * Math.sin(e)), c[1] + r * (Math.sin(e) - q * Math.cos(e))], [c[0] + r * Math.cos(e), c[1] + r * Math.sin(e)]);
    }
    segs.push({ p });
  };
  TURNS.forEach((row, j) => row.forEach((turn, i) => {
    const [x, y] = [i * g - side / 2, j * g - side / 2];
    const corner = (t: number): [Pt, number] => [[[x, y], [x + g, y], [x + g, y + g], [x, y + g]][t % 4] as Pt, ((t % 4) * Math.PI) / 2];
    const [a, a0] = corner(turn), [b, b0] = corner(turn + 2);
    for (let n = 0; n < RINGS; n++) {
      const r = (n + 0.5) * k;
      arc(a, r, a0, a0 + Math.PI / 2);
      // The far corner's arcs, up to where the near one's outermost cuts them.
      const R = g - k * 0.5 + k * 0.85, D = g * Math.SQRT2;
      const cos = (r * r + D * D - R * R) / (2 * r * D);
      if (r + R <= D) { arc(b, r, b0, b0 + Math.PI / 2); continue; }
      const half = Math.acos(cos), mid = b0 + Math.PI / 4;
      if (r * (Math.PI / 4 - half) > 1.6) { arc(b, r, b0, mid - half); arc(b, r, mid + half, b0 + Math.PI / 2); }
    }
  }));
  // Joined end to end, so a line has no joint where it crosses from square to square.
  const key = (p: Pt) => p.map((v) => Math.round(v * 20)).join();
  const left = new Set(segs);
  let d = "";
  const grow = (p: Pt[]) => { for (let hit = true; hit; ) { hit = false; for (const s of left) { const e = key(p[p.length - 1]); const q = key(s.p[0]) === e ? s.p : key(s.p[s.p.length - 1]) === e ? [...s.p].reverse() : undefined; if (q) { p.push(...q.slice(1)); left.delete(s); hit = true; break; } } } return p; };
  for (const s of segs) {
    if (!left.delete(s)) continue;
    const p = grow(grow([...s.p]).reverse());
    d += `M${p[0].map(n1).join(" ")}`;
    for (let i = 1; i < p.length; i += 3) d += `C${[p[i], p[i + 1], p[i + 2]].map((q) => q.map(n1).join(" ")).join(" ")}`;
  }
  return { w: side, h: side, marks: [{ d, line: 1.4, filled: false }] };
}

/** About how far apart (mm) the backs of a wide fawn page lie. */
const BACKS = 60;
/** Bands across the page: how high, and in which of the pattern's colours (0: the page's). Then over again. */
const BANDS: [mm: number, ink: number][] = [[5, 1], [1.6, 0], [2.6, 2], [0.6, 0], [1.8, 3], [2.4, 0], [1.1, 1], [0.7, 0], [1.9, 2], [0.8, 0], [3, 3], [1.2, 0], [1.4, 2], [2.6, 0], [4, 1], [0.8, 0], [0.7, 2], [2.2, 0]];
/** How far apart (mm) the piped stripes stand. */
const PIPED = 11;
/** The tones a page fades through. */
const TONES = 80;

const tiles = new Map<string, Tile>();
const tile = (key: string, make: () => Tile) => {
  if (!tiles.has(key)) tiles.set(key, make());
  return tiles.get(key)!;
};

/** Each pattern's marks over a w × h box about the origin. */
const DRAW = {
  zebra: (w: number, h: number) => cover(ZEBRA, w, h),
  tiger: (w: number, h: number) => cover(TIGER, w, h),
  leopard: (w: number, h: number) => cover(LEOPARD, w, h),
  arcs: (w: number, h: number) => cover(tile("arcs", arcs), w, h),
  "little-stars": (w: number, h: number) => cover(tile("little-stars", starTile), w, h),
  /** One back down the middle; more on a wide page, evenly apart and as far from its left side as from its right. */
  fawn(w: number, h: number) {
    const n = Math.max(1, Math.round(w / BACKS));
    const apart = Math.max(40, w / n);
    return cover(tile(`fawn ${n1(apart)}`, () => fawn(apart)), w, h, n % 2 ? 0 : apart / 2);
  },
  bands(w: number, h: number) {
    const all = BANDS.reduce((s, [b]) => s + b, 0);
    const d = ["", "", "", ""];
    for (let y = -all * Math.ceil(h / 2 / all); y < h / 2; )
      for (const [b, ink] of BANDS) {
        if (y < h / 2 && y + b > -h / 2) d[ink] += rect(-w / 2, y, w, b);
        y += b;
      }
    return [1, 2, 3].map((ink) => ({ d: d[ink], ink })).filter((m) => m.d);
  },
  piped(w: number, h: number) {
    let [core, edges] = ["", ""];
    for (let i = -Math.ceil(w / 2 / PIPED); i <= Math.ceil(w / 2 / PIPED); i++) {
      core += rect(i * PIPED - 1.3, -h / 2, 2.6, h);
      edges += rect(i * PIPED - 2.2, -h / 2, 0.9, h) + rect(i * PIPED + 1.3, -h / 2, 0.9, h);
    }
    return [{ d: core, ink: 1 }, { d: edges, ink: 2 }];
  },
  /** Each tone reaches from its height to the foot, over the one before, so no gap shows between two. */
  fade: (w: number, h: number) =>
    Array.from({ length: TONES }, (_, i) => {
      const y = i ? -h / 2 + (h * i) / TONES : -h / 2 - EDGE;
      return { d: rect(-w / 2 - EDGE, y, w + 2 * EDGE, h / 2 + EDGE - y), mix: i / (TONES - 1) };
    }),
} satisfies Partial<Record<PatternId, (w: number, h: number) => Mark[]>>;
/** How far (mm) a pattern goes on past its page, so none ends just short of a side. */
const EDGE = 1;

type TiledId = keyof typeof DRAW;
export const isTiled = (id: PatternId): id is TiledId => id in DRAW;

/** A pattern's marks over a page's box. */
export function tiledMarks(id: TiledId, { x, y, w, h }: Box): Mark[] {
  const marks: Mark[] = DRAW[id](w, h);
  const [mx, my] = [x + w / 2, y + h / 2];
  return Math.hypot(mx, my) < 0.01 ? marks : marks.map((m) => ({ ...m, d: shift(m.d, mx, my).d }));
}

const PAIR = /(-?\d*\.?\d+)[\s,]+(-?\d*\.?\d+)/g;
/** A path moved by (dx, dy), and the box its points take. */
function shift(d: string, dx: number, dy: number) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  const moved = d.replace(PAIR, (_, a, b) => {
    const [x, y] = [Number(a) + dx, Number(b) + dy];
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
    return point([x, y]);
  });
  return { d: moved, x0, y0, x1, y1 };
}
/** How far (mm) a tile's shapes may reach out of it. */
const REACH = 16;
/** A tile laid side by side over a w × h box about the origin, `dx` along; shapes that miss the box are left out. */
function cover(t: Tile, w: number, h: number, dx = 0): Mark[] {
  const [right, foot] = [w / 2 + EDGE, h / 2 + EDGE];
  const [I, J] = [Math.max(0, Math.ceil((right + dx + REACH) / t.w - 0.5)), Math.max(0, Math.ceil((foot + REACH) / t.h - 0.5))];
  return t.marks
    .map((m) => {
      const shapes = m.d.split(/(?=M)/);
      let d = "";
      for (let j = -J; j <= J; j++)
        for (let i = -I; i <= I; i++)
          for (const s of shapes) {
            const at = shift(s, dx + i * t.w, j * t.h);
            if (at.x0 < right && at.x1 > -right && at.y0 < foot && at.y1 > -foot) d += at.d;
          }
      return { ...m, d };
    })
    .filter((m) => m.d);
}
