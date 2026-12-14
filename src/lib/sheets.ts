// Printing a net of more than one piece: the pieces laid out on as few sheets as hold them.

import { netBounds, type NetTemplate } from "./net";
import { PAGE_MARGIN, SHEET_FOOT, type Paper } from "./paper";
import { netPieces, pieceNet } from "./pieces";

/** Room (mm) left between two pieces on a sheet, to cut between. */
export const PIECE_GAP = 4;

/**
 * A piece put on a sheet: its top left corner (x, y) and size w × h on the printable area, in mm at the print scale,
 * `turned` a quarter clockwise. `bounds` is its own outline's box on the flat net, unscaled.
 */
export type Placed = { root: string; x: number; y: number; w: number; h: number; turned: boolean; bounds: ReturnType<typeof netBounds> };
export type Sheet = { pieces: Placed[] };

type Free = { x: number; y: number; w: number; h: number };

/**
 * The net's pieces put on as few sheets of `paper` as will hold them at `scale`, upright on the printable area: each piece
 * whole on one sheet, turned where that fits it in better, biggest first, each into the free space it fills most snugly
 * (the leftovers on its shorter side least). A piece too big for any sheet gets one of its own.
 */
export function printSheets(net: NetTemplate, scale: number, paper: Paper): Sheet[] {
  const [W, H] = [paper.w - PAGE_MARGIN * 2, paper.h - PAGE_MARGIN * 2 - SHEET_FOOT];
  const items = netPieces(net)
    .map((p) => {
      const bounds = netBounds(pieceNet(net, p.root));
      return { root: p.root, bounds, w: bounds.w * scale, h: bounds.h * scale };
    })
    .sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);
  // Every free space on a sheet, grown by the gap on its right and foot, so pieces keep the gap between them but not at the edge.
  const sheets: { pieces: Placed[]; free: Free[] }[] = [];
  const open = () => {
    const s = { pieces: [] as Placed[], free: [{ x: 0, y: 0, w: W + PIECE_GAP, h: H + PIECE_GAP }] };
    sheets.push(s);
    return s;
  };
  const eps = 1e-6;
  for (const it of items) {
    let best: { s: (typeof sheets)[number]; f: Free; turned: boolean; score: number } | null = null;
    for (const s of sheets)
      for (const f of s.free)
        for (const turned of [false, true]) {
          const [w, h] = turned ? [it.h, it.w] : [it.w, it.h];
          if (w + PIECE_GAP > f.w + eps || h + PIECE_GAP > f.h + eps) continue;
          const score = Math.min(f.w - w, f.h - h);
          if (!best || score < best.score - eps) best = { s, f, turned, score };
        }
    if (!best) {
      const s = open();
      const fitsTurned = it.h <= W + eps && it.w <= H + eps;
      const turned = !(it.w <= W + eps && it.h <= H + eps) && fitsTurned;
      best = { s, f: s.free[0], turned, score: 0 };
    }
    const { s, f, turned } = best;
    const [w, h] = turned ? [it.h, it.w] : [it.w, it.h];
    s.pieces.push({ root: it.root, x: f.x, y: f.y, w, h, turned, bounds: it.bounds });
    // The space taken away from every free space it overlaps; what is left, split into the largest spaces round it.
    const used = { x: f.x, y: f.y, w: w + PIECE_GAP, h: h + PIECE_GAP };
    const next: Free[] = [];
    for (const r of s.free) {
      if (used.x >= r.x + r.w || used.x + used.w <= r.x || used.y >= r.y + r.h || used.y + used.h <= r.y) {
        next.push(r);
        continue;
      }
      if (used.x > r.x) next.push({ ...r, w: used.x - r.x });
      if (used.x + used.w < r.x + r.w) next.push({ ...r, x: used.x + used.w, w: r.x + r.w - used.x - used.w });
      if (used.y > r.y) next.push({ ...r, h: used.y - r.y });
      if (used.y + used.h < r.y + r.h) next.push({ ...r, y: used.y + used.h, h: r.y + r.h - used.y - used.h });
    }
    // A space inside another is no use of its own.
    s.free = next.filter(
      (r, i) => r.w > eps && r.h > eps && !next.some((q, j) => j !== i && q.x <= r.x + eps && q.y <= r.y + eps && q.x + q.w >= r.x + r.w - eps && q.y + q.h >= r.y + r.h - eps && (j < i || q.w * q.h > r.w * r.h)),
    );
  }
  return sheets.map(({ pieces }) => ({ pieces }));
}
