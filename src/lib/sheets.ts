// Printing a net of more than one piece: the pieces laid out on as few sheets as hold them.

import { shapedPages } from "./edges";
import { classifyEdges, flapPolygons, netBounds, tabOf, type NetTemplate, type Vec2 } from "./net";
import { PAGE_MARGIN, SHEET_FOOT, type Paper } from "./paper";
import { netPieces, pieceNet } from "./pieces";

/** Room (mm) left between two pieces on a sheet, to cut between. */
export const PIECE_GAP = 4;

/** A quarter turn clockwise, as many times as given in degrees. */
export type Turn = 0 | 90 | 180 | 270;

/**
 * A piece put on a sheet: the top left corner (x, y) and size w × h of its outline's box on the printable area, in mm at the
 * print scale, once turned `turn` degrees clockwise. `turned` is whether it lies across (a quarter or three quarters round).
 * `bounds` is its own outline's box on the flat net, unscaled.
 */
export type Placed = { root: string; x: number; y: number; w: number; h: number; turn: Turn; turned: boolean; bounds: ReturnType<typeof netBounds> };
export type Sheet = { pieces: Placed[] };

/** The grid pieces are laid on, in mm. */
const CELL = 1;

/** The outline of a piece: its pages (with their shaped edges) and its flaps. */
function outline(net: NetTemplate): Vec2[][] {
  const shaped = shapedPages(net);
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const polys: Vec2[][] = net.faces.map((f) => shaped.get(f.id)?.outline ?? f.points);
  for (const e of classifyEdges(net)) if (e.kind === "tab") polys.push(...flapPolygons(faces.get(e.face)!, tabOf(net, e), e.a, e.b));
  return polys;
}

/** A point of the piece's outline box (0..bw, 0..bh) on its place, turned `turn` clockwise, its box's corner at 0, 0. */
export function turnPoint([x, y]: Vec2, turn: Turn, bw: number, bh: number): Vec2 {
  if (turn === 90) return [bh - y, x];
  if (turn === 180) return [bw - x, bh - y];
  if (turn === 270) return [y, bw - x];
  return [x, y];
}

/** The cells a piece covers, turned and at scale: a cell is taken where the outline reaches into it (or near it). */
type Mask = { cols: number; rows: number; w: number; h: number; spans: [number, number][][] };

function maskOf(polys: Vec2[][], b: ReturnType<typeof netBounds>, scale: number, turn: Turn): Mask {
  const [bw, bh] = [b.w * scale, b.h * scale];
  const [w, h] = turn % 180 ? [bh, bw] : [bw, bh];
  const placed = polys.map((poly) => poly.map(([x, y]) => turnPoint([(x - b.minX) * scale, (y - b.minY) * scale], turn, bw, bh)));
  const cols = Math.ceil(w / CELL);
  const rows = Math.ceil(h / CELL);
  const grid = new Uint8Array(cols * rows);
  // Sampled along each row of cells' middles, then grown by a cell so that a cell only partly under the outline counts too.
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * CELL;
    for (const poly of placed) {
      const xs: number[] = [];
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [a, b] = [poly[i], poly[j]];
        if (a[1] > y !== b[1] > y) xs.push(a[0] + ((y - a[1]) * (b[0] - a[0])) / (b[1] - a[1]));
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        // The cells whose middles lie between the two crossings.
        const [c0, c1] = [Math.max(0, Math.ceil(xs[k] / CELL - 0.5)), Math.min(cols - 1, Math.floor(xs[k + 1] / CELL - 0.5))];
        if (c1 >= c0) grid.fill(1, r * cols + c0, r * cols + c1 + 1);
      }
    }
  }
  const grown = grow(grid, cols, rows, 1);
  const spans: [number, number][][] = [];
  for (let r = 0; r < rows; r++) {
    const row: [number, number][] = [];
    for (let c = 0; c < cols; c++) {
      if (!grown[r * cols + c]) continue;
      if (row.length && row[row.length - 1][1] === c) row[row.length - 1][1] = c + 1;
      else row.push([c, c + 1]);
    }
    spans.push(row);
  }
  return { cols, rows, w, h, spans };
}

/** The cells within `by` cells of a taken one (a round brush). */
function grow(grid: Uint8Array, cols: number, rows: number, by: number): Uint8Array {
  const out = new Uint8Array(grid.length);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (!grid[r * cols + c]) continue;
      for (let dr = -by; dr <= by; dr++) {
        const rr = r + dr;
        if (rr < 0 || rr >= rows) continue;
        const reach = Math.floor(Math.sqrt(by * by - dr * dr));
        const [c0, c1] = [Math.max(0, c - reach), Math.min(cols - 1, c + reach)];
        out.fill(1, rr * cols + c0, rr * cols + c1 + 1);
      }
    }
  return out;
}

/** A sheet being filled: the cells taken (grown by the gap), and per row how many are taken up to each column. */
class Room {
  pieces: Placed[] = [];
  private taken: Uint8Array;
  private sums: Int32Array;
  constructor(
    readonly cols: number,
    readonly rows: number,
  ) {
    this.taken = new Uint8Array(cols * rows);
    this.sums = new Int32Array((cols + 1) * rows);
  }
  /** Whether a piece of `mask` fits with its corner on cell (c, r). */
  fits(mask: Mask, c: number, r: number) {
    for (let i = 0; i < mask.rows; i++) {
      const row = r + i;
      if (row >= this.rows) continue;
      const at = row * (this.cols + 1);
      for (const [a, b] of mask.spans[i]) {
        const [from, to] = [Math.min(c + a, this.cols), Math.min(c + b, this.cols)];
        if (this.sums[at + to] - this.sums[at + from] > 0) return false;
      }
    }
    return true;
  }
  take(mask: Mask, c: number, r: number) {
    const cells = new Uint8Array(this.cols * this.rows);
    mask.spans.forEach((row, i) => {
      if (r + i >= this.rows) return;
      for (const [a, b] of row) cells.fill(1, (r + i) * this.cols + Math.min(c + a, this.cols), (r + i) * this.cols + Math.min(c + b, this.cols));
    });
    const grown = grow(cells, this.cols, this.rows, Math.ceil(PIECE_GAP / CELL));
    for (let i = 0; i < grown.length; i++) this.taken[i] |= grown[i];
    for (let row = 0; row < this.rows; row++) {
      const at = row * (this.cols + 1);
      for (let col = 0; col < this.cols; col++) this.sums[at + col + 1] = this.sums[at + col] + this.taken[row * this.cols + col];
    }
  }
}

const TURNS: Turn[] = [0, 90, 180, 270];

const cache = new WeakMap<NetTemplate, Map<string, Sheet[]>>();

/**
 * The net's pieces put on as few sheets of `paper` as will hold them at `scale`, upright on the printable area: each piece
 * whole on one sheet, biggest first, each as high up (then as far left) as it goes, turned whichever way fits it in there,
 * pieces kept PIECE_GAP apart. Pieces go by their outlines, not their boxes: a small piece fits into the room an odd-shaped
 * one leaves free. A piece too big for any sheet gets one of its own.
 */
export function printSheets(net: NetTemplate, scale: number, paper: Paper): Sheet[] {
  const key = `${scale}:${paper.id}`;
  const known = cache.get(net)?.get(key);
  if (known) return known;
  const sheets = layOut(net, scale, paper);
  if (!cache.has(net)) cache.set(net, new Map());
  cache.get(net)!.set(key, sheets);
  return sheets;
}

function layOut(net: NetTemplate, scale: number, paper: Paper): Sheet[] {
  const [W, H] = [paper.w - PAGE_MARGIN * 2, paper.h - PAGE_MARGIN * 2 - SHEET_FOOT];
  const [cols, rows] = [Math.floor(W / CELL), Math.floor(H / CELL)];
  const eps = 1e-6;
  const items = netPieces(net)
    .map((p) => {
      const piece = pieceNet(net, p.root);
      const bounds = netBounds(piece);
      return { root: p.root, piece, bounds, w: bounds.w * scale, h: bounds.h * scale };
    })
    .sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  const rooms: Room[] = [];
  for (const it of items) {
    const polys = outline(it.piece);
    const masks = TURNS.map((turn) => ({ turn, mask: maskOf(polys, it.bounds, scale, turn) })).filter(
      ({ mask }) => mask.w <= W + eps && mask.h <= H + eps,
    );
    let spot: { room: Room; turn: Turn; mask: Mask; c: number; r: number } | null = null;
    for (const room of rooms) {
      for (const { turn, mask } of masks) {
        // As high up as it goes, then as far left: the first free place row by row.
        const [lastC, lastR] = [Math.floor((W - mask.w) / CELL + eps), Math.floor((H - mask.h) / CELL + eps)];
        for (let r = 0; r <= lastR && (!spot || r <= spot.r); r++) {
          let found = -1;
          for (let c = 0; c <= lastC; c++)
            if (room.fits(mask, c, r)) {
              found = c;
              break;
            }
          if (found < 0) continue;
          if (!spot || r < spot.r || (r === spot.r && found < spot.c)) spot = { room, turn, mask, c: found, r };
          break;
        }
      }
      if (spot) break;
    }
    if (!spot) {
      const room = new Room(cols, rows);
      rooms.push(room);
      // Upright where it fits, else across; a piece too big either way prints upright, cut off.
      const pick = masks[0] ?? { turn: 0 as Turn, mask: maskOf(polys, it.bounds, scale, 0) };
      spot = { room, turn: pick.turn, mask: pick.mask, c: 0, r: 0 };
    }
    const { room, turn, mask, c, r } = spot;
    room.take(mask, c, r);
    room.pieces.push({ root: it.root, x: c * CELL, y: r * CELL, w: mask.w, h: mask.h, turn, turned: turn % 180 !== 0, bounds: it.bounds });
  }
  return rooms.map(({ pieces }) => ({ pieces }));
}
