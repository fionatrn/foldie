import { netBounds, type NetTemplate } from "./net";
import { netPieces, pieceNet } from "./pieces";

/** A net to print: its pages and tabs, and its root and pieces where it has more than one piece. */
type Printed = Pick<NetTemplate, "faces" | "tabs"> & Partial<NetTemplate>;

/** Paper sizes a printer takes, in mm, portrait. `css` is the name `@page { size }` knows them by. */
export const PAPERS = [
  { id: "a5", name: "A5", css: "A5", w: 148, h: 210, us: false },
  { id: "a4", name: "A4", css: "A4", w: 210, h: 297, us: false },
  { id: "a3", name: "A3", css: "A3", w: 297, h: 420, us: false },
  { id: "letter", name: "Letter", css: "letter", w: 215.9, h: 279.4, us: true },
  { id: "legal", name: "Legal", css: "legal", w: 215.9, h: 355.6, us: true },
] as const;

export type Paper = (typeof PAPERS)[number];
export type PaperId = Paper["id"];

export const DEFAULT_PAPER: Paper = PAPERS[1];

export const paperOf = (id: unknown): Paper => PAPERS.find((p) => p.id === id) ?? DEFAULT_PAPER;

/** The printer's margin on each side, as `@page` in globals.css. */
export const PAGE_MARGIN = 8;
/** Room drawn round the net on the sheet, each side (NetSvg's margin). */
const NET_MARGIN = 6;
/** Room (mm) kept at the foot of every sheet of a net in pieces, for the line saying what it is. */
export const SHEET_FOOT = 8;

/** The outline sizes (mm, unscaled) of a net's pieces, where it has more than one; else null. */
function pieceSizes(net: Printed): [number, number][] | null {
  if (!net.root) return null;
  const pieces = netPieces(net as NetTemplate);
  if (pieces.length < 2) return null;
  return pieces.map((p) => {
    const b = netBounds(pieceNet(net as NetTemplate, p.root));
    return [b.w, b.h];
  });
}

/** The area of a paper each piece of a net in pieces goes on, short side first. */
const pieceArea = (paper: Paper): [number, number] => [paper.w - PAGE_MARGIN * 2, paper.h - PAGE_MARGIN * 2 - SHEET_FOOT];

/** Whether the net prints on `paper` at `scale`: whole on one sheet, or each of its pieces on a sheet of its own. */
export function fitsOn(net: Printed, scale: number, paper: Paper): boolean {
  const sizes = pieceSizes(net);
  if (!sizes) return !!placeOn(sheetSize(net, scale), paper);
  const [s, l] = pieceArea(paper);
  const eps = 0.01;
  return sizes.every(([w, h]) => {
    const [long, short] = [w * scale, h * scale].sort((x, y) => y - x);
    return long <= l + eps && short <= s + eps;
  });
}

/** The printed sheet (net and its margin) at `scale`, in mm. */
export function sheetSize(net: Pick<NetTemplate, "faces" | "tabs">, scale = 1): [number, number] {
  const b = netBounds(net);
  return [(b.w + NET_MARGIN * 2) * scale, (b.h + NET_MARGIN * 2) * scale];
}

/** The printable area of a paper, short side first. */
const usable = (paper: Paper): [number, number] => [paper.w - PAGE_MARGIN * 2, paper.h - PAGE_MARGIN * 2];

/** How a sheet of `w` × `h` mm goes on the paper: upright, turned, or not at all. */
export function placeOn([w, h]: [number, number], paper: Paper): "portrait" | "landscape" | null {
  const [s, l] = usable(paper);
  const eps = 0.01;
  // Upright first where both would do, unless the sheet is wider than tall.
  const portrait = w <= s + eps && h <= l + eps;
  const landscape = w <= l + eps && h <= s + eps;
  if (portrait && landscape) return w > h ? "landscape" : "portrait";
  return portrait ? "portrait" : landscape ? "landscape" : null;
}

/** The largest scale at which the net still fits on the paper, either way round. */
export function fitScale(net: Printed, paper: Paper) {
  const sizes = pieceSizes(net);
  if (sizes) {
    // A net in pieces: as large as its biggest piece goes on a sheet.
    const [s, l] = pieceArea(paper);
    return Math.min(
      ...sizes.map(([w, h]) => {
        const [long, short] = [w, h].sort((x, y) => y - x);
        return Math.min(l / long, s / short);
      }),
    );
  }
  const [w, h] = sheetSize(net);
  const [s, l] = usable(paper);
  const [long, short] = [w, h].sort((x, y) => y - x);
  return Math.min(l / long, s / short);
}

/**
 * The smallest paper (by area) the net fits on at `scale`, or null when none is big enough:
 * one of the same kind as `like` (A sizes or US sizes) where one will do.
 */
export function smallestPaper(net: Printed, scale: number, like: Paper = DEFAULT_PAPER): Paper | null {
  const fits = [...PAPERS].sort((a, b) => a.w * a.h - b.w * b.h).filter((p) => fitsOn(net, scale, p));
  return fits.find((p) => p.us === like.us) ?? fits[0] ?? null;
}

/** Millimetres as centimetres, to the millimetre: 63 → "6.3". */
export const cm = (mm: number) => (Math.round(mm) / 10).toFixed(1).replace(/\.0$/, "");
