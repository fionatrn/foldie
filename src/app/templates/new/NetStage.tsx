"use client";

import { useEffect, useId, useRef, useState, type PointerEvent, type SVGProps } from "react";
import { panel } from "@/components/appStyles";
import { CURSORS, resizeCursor } from "@/components/cursors";
import { ViewControls } from "@/app/design/ViewControls";
import { arcMiddle, cornerRadii, fullRadius, radiusToward, SHARP } from "@/lib/corners";
import { depthOrder } from "@/lib/depthOrder";
import { shapedPages } from "@/lib/edges";
import { snapLengths } from "@/lib/lengths";
import { isFlap, liftLayers, withFlaps } from "@/lib/flaps";
import { LINE } from "@/lib/line";
import {
  apply,
  camera,
  centroid,
  foldTree,
  meetingFolds,
  mul,
  seamEdges,
  translation,
  type Face,
  type Mat,
  type NetTemplate,
  type Vec2,
  type Vec3,
} from "@/lib/net";
import { farEdge, foldsAgainst, netPieces, placed, turnedAbout, withPose } from "@/lib/pieces";
import { cm } from "@/lib/paper";
import { EYE_DISTANCE, perspective, type Mat3 } from "@/lib/perspective";
import { windowOutline } from "@/lib/windows";
import { cssBox, cssPoint } from "@/lib/zoom";
import { LARGEST, type Size } from "@/lib/cartons";
import { axisOf, objectFrame, type CartonSide } from "@/lib/objects";
import { standOpen, type Opening } from "@/lib/opening";
import { shadowOnTable, tableUnder } from "@/lib/shadow";
import { LengthChip } from "./LengthChip";

/** An open edge of a page, where a new page can grow. */
export type Spot = { face: string; edge: number; a: Vec2; b: Vec2 };
/** A corner of a picked page, to drag or pick. */
export type Corner = { point: string; page: string; at: Vec2 };

/** An end of a box: its walls' edges ("page:edge"), the pages that close it, if any, and its corners in order. */
export type End = {
  key: string;
  edges: string[];
  covers: string[];
  corners: { face: string; at: Vec2 }[];
  /** Marked in yellow, as anything of its box is picked; and picked itself. */
  marked: boolean;
  picked: boolean;
};

type Props = {
  net: NetTemplate;
  ends: End[];
  /** How the end picked stands open, if anything on it opens: shown so, never kept. */
  opening: Opening | null;
  /** An end no page closes clicked, by its key. */
  onEnd: (key: string) => void;
  /** What each page shows: its number. */
  labels: Map<string, string>;
  picked: string[];
  /** A page clicked, or null beside the shape; `add` with Shift or Ctrl/⌘ held. */
  onPick: (id: string | null, add: boolean) => void;
  /** A page dragged round its fold to `deg`; one drag undoes as one. */
  onFold: (id: string, deg: number, group: string) => void;
  /** A page on its own, stood up about one of its edges: the piece whose root is `root` is now where `pose` puts it. */
  onTurnPiece: (root: string, pose: Mat, group: string) => void;
  /** A page about to be dragged: it is to fold against `neighbour`, which keeps still, nothing moving. */
  onHoldStill: (page: string, neighbour: string, group: string) => void;
  spots: Spot[];
  /** The open edge picked, as "page:edge", or null. */
  edge: string | null;
  /** An open edge clicked: it is picked. */
  onEdge: (spot: Spot) => void;
  /** The picked edge's length typed, in mm. */
  onLength: (spot: Spot, mm: number) => void;
  /** An open edge double-clicked: a square page grows on it. */
  onAdd: (spot: Spot) => void;
  /** The net with a page added on `spot`, to show where it would go; null where it can't go. */
  preview: (spot: Spot) => NetTemplate | null;
  /** Every page's corners, in order round the page, and the one picked. */
  corners: Corner[];
  corner: string | null;
  onCorner: (point: string | null) => void;
  /** The picked corner, where it can be rounded: its dot on the curve sets the radius. */
  rounding: { point: string; page: string } | null;
  /** Corner `point` rounded `r` mm (0: sharp); one drag undoes as one. */
  onRound: (point: string, r: number, group: string) => void;
  /** A corner dragged to `to` (mm on the flat net); one drag undoes as one. */
  onMoveCorner: (point: string, to: Vec2, group: string) => void;
  /** An edge of a picked page dragged: both its corners moved, to `toA` and `toB`; one drag undoes as one. */
  onMoveEdge: (a: string, b: string, toA: Vec2, toB: Vec2, group: string) => void;
  /** A new corner halfway along an open edge of a picked page; gives its id, to drag it on. Undone with the drag in `group`. */
  onInsertCorner: (page: string, edge: number, group: string) => string;
  /** Where corner `point` may settle when dragged near: the other pages' corners, each with a page it is on. */
  snapTargets: (point: string) => {
    corners: { at: Vec2; page: string }[];
    edges: { a: Vec2; b: Vec2; page: string }[];
    /** The corners its edges run to, and the lengths (mm) of the net's other edges, for its own to settle on. */
    ends: Vec2[];
    lengths: number[];
  };
  /** The edges at corner `point`, and those as long as one of them (`same`), to light up while it is dragged. */
  lengthsAt: (point: string) => { page: string; a: Vec2; b: Vec2; own: boolean; same: boolean }[];
  /** The whole piece that `page` is on moved `by` mm over the table; one drag undoes as one. */
  onMovePiece: (page: string, by: Vec2, group: string) => void;
  /** A piece just added, hanging on the pointer until a click sets it down (`onPlaced`). */
  placing: string | null;
  onPlaced: () => void;
  /** The object picked, if one is: its id, a page of it, its size, and whether its sides can be pulled now. */
  object: { id: string; page: string; size: Size; pulls: boolean } | null;
  /** An object's side pulled until it measures `mm` that way, or that typed; one drag undoes as one. */
  onSize: (id: string, side: CartonSide, mm: number, group?: string) => void;
};

/** Where the view starts: turned a little, looking down onto the base. */
const START = { yaw: -32, pitch: 34, zoom: 1, pan: [0, 0] as Vec2 };
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 5;
/** An object's sides settle on whole and half cm as they are pulled. */
const PULL_STEP = 5;
/** What each of an object's measures is called. */
const MEASURES = ["Width", "Depth", "Height"];
/** Movement (px) before a press becomes a drag rather than a click. */
const SLOP = 4;
/** Degrees the shape turns per pixel dragged on the background or the turn dial. */
const TURN = 0.5;
const DIAL = 0.6;
/** A dragged page settles where its edges meet another page's when its middle comes within this many px of there. */
const MEET_SNAP = 22;
/** An angle as shown: whole degrees, or to a tenth where it settled between them. */
const angleText = (deg: number) => String(Math.round(deg * 10) / 10);
/** A dragged page settles on a multiple of SNAP_STEP degrees when it comes within SNAP of one. */
const SNAP_STEP = 45;
const SNAP = 4;
/** A dragged edge goes straight out from itself unless pulled more than this many px sideways: going aslant takes a will. */
const EDGE_SIDEWAYS = 24;
/** A dragged corner settles on another within this many px of it. */
const CORNER_SNAP = 10;
/** The farthest (mm) a corner is from having both its edges whole or half cm long, but for very sharp or flat corners. */
const HALF_CM_REACH = 4;
/** Ctrl/⌘ or Alt held: a drag goes exactly where the pointer is, settling nowhere. */
const freeHand = (e: { ctrlKey: boolean; metaKey: boolean; altKey: boolean }) => e.ctrlKey || e.metaKey || e.altKey;
/** The table a loose piece stands on: the flat net's own plane. */
const TABLE: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];

const LIGHT: Vec3 = (() => {
  const v: Vec3 = [0.35, 0.65, 0.75];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

const clampPitch = (p: number) => Math.max(-85, Math.min(89, p));

/** a · b for 3×3 matrices, row by row. */
const mul3 = (a: Mat3, b: Mat3): Mat3 =>
  [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c])) as Mat3;
const invert3 = (h: Mat3): Mat3 => {
  const [a, b, c, d, e, f, g, k, i] = h;
  const det = a * (e * i - f * k) - b * (d * i - f * g) + c * (d * k - e * g);
  return [e * i - f * k, c * k - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * k - e * g, b * g - a * k, a * e - b * d].map(
    (v) => v / det,
  ) as Mat3;
};
const through = (h: Mat3, [x, y]: Vec2): Vec2 => {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
};
const FLIP_Y: Mat3 = [1, 0, 0, 0, -1, 0, 0, 0, 1];

/** A fold angle settled on the nearest multiple of 45° when close to one. */
export function snapFold(deg: number, free = false) {
  if (free) return Math.round(deg);
  const near = Math.round(deg / SNAP_STEP) * SNAP_STEP;
  return Math.abs(deg - near) <= SNAP ? near : Math.round(deg);
}

/** A line a dragged corner can settle along, in mm on its page: another page's edge (a segment), one of its own edges carried on, or a grid line. */
/** An edge of a page, in mm on that page: what a dragged corner has settled against, lit up while it stays there. */
type Glow = { page: string; a: Vec2; b: Vec2 };
type Guide = { a: Vec2; b: Vec2; kind: "edge" | "line" | "grid"; glow?: Glow };
/** A piece being moved over the table: where it stood when the drag began, on the ground (mm). */
type PieceDrag = { piece: string; from: Vec2[] };
/** A side of an object being pulled. */
type PullDrag = { pull: CartonSide };
/** A corner being dragged: whether it settled, on which page's plane, the grid there and the guides it settled on. */
type CornerDrag = { snapped: boolean; page: string; at: Vec2; step: number; guides: Guide[]; free: boolean; glow: Glow[] };

/** What has settled against something else glows in this pink, pulsing. */
const GLOW = "#E58AA6";
/** A picked page: the same here as on the net beside. */
export const PICKED = "#9FB5D0";
/** The ends of a box: butter yellow while marked, deeper while picked, their outline over everything. */
const END = "#FBF0D3";
const END_PICKED = "#F5E3A9";
const END_LINE = "#D9B44A";
/** Page numbers: dark grey. */
export const NUMBER = "#55524E";
const GLOW_CLASS = "motion-safe:animate-[snap-glow_0.9s_ease-in-out_infinite]";

/** The grid's sizes, in mm: the finest that still shows at least GRID_PX apart is used. */
const GRID_STEPS = [1, 2, 5, 10, 25, 50];
const GRID_PX = 14;

/** The point of guide `g` nearest `p`; an edge stops at its ends. */
function footOn(g: Guide, p: Vec2): Vec2 {
  const [dx, dy] = [g.b[0] - g.a[0], g.b[1] - g.a[1]];
  let t = ((p[0] - g.a[0]) * dx + (p[1] - g.a[1]) * dy) / (dx * dx + dy * dy || 1);
  if (g.kind === "edge") t = Math.max(0, Math.min(1, t));
  return [g.a[0] + dx * t, g.a[1] + dy * t];
}

/** Where two guides cross, if they do (on an edge, within it). */
function crossing(g: Guide, h: Guide): Vec2 | null {
  const [dx, dy] = [g.b[0] - g.a[0], g.b[1] - g.a[1]];
  const [ex, ey] = [h.b[0] - h.a[0], h.b[1] - h.a[1]];
  const det = dx * ey - dy * ex;
  if (Math.abs(det) < 1e-9 * Math.hypot(dx, dy) * Math.hypot(ex, ey)) return null;
  const t = ((h.a[0] - g.a[0]) * ey - (h.a[1] - g.a[1]) * ex) / det;
  const u = ((h.a[0] - g.a[0]) * dy - (h.a[1] - g.a[1]) * dx) / det;
  const inside = (k: Guide, v: number) => k.kind !== "edge" || (v >= -1e-6 && v <= 1 + 1e-6);
  return inside(g, t) && inside(h, u) ? [g.a[0] + dx * t, g.a[1] + dy * t] : null;
}

/** The middle and radius of a folded net, to frame it by. */
function sphere(net: NetTemplate, t: Map<string, Mat>) {
  const pts: Vec3[] = net.faces.flatMap((f) => f.points.map((p) => apply(t.get(f.id)!, [p[0], p[1], 0])));
  const mid = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length) as Vec3;
  const radius = Math.max(1, ...pts.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2])));
  return { mid, radius };
}

type Press = {
  x: number;
  y: number;
  moved: boolean;
  kind: "fold" | "tip" | "turn" | "move" | "corner" | "edge" | "piece" | "round" | "pull";
  id?: string;
  spot?: Spot;
  /** The corner pressed, the page whose plane it is dragged in, and the new corner's edge when it is yet to be made. */
  point?: string;
  page?: string;
  insert?: number;
  /** Where the corner was when the drag began, on its page. */
  start?: Vec2;
  /** An edge being dragged: its index on `page`, its corners and where they and the pointer were when the drag began. */
  edge?: { index: number; a: string; b: string; from: [Vec2, Vec2]; pointer: Vec2 };
  yaw: number;
  pitch: number;
  pan: Vec2;
  /** From the pointer to the page's middle on the drawing, kept as it is dragged. */
  offset?: Vec2;
  fold?: number;
  /** The folds at which the page's edges meet another page's edges, found when the fold drag begins. */
  meets?: number[];
  /** The edges already glued to another when the fold drag began: the ones a fold brings together are the rest. */
  seams?: Set<string>;
  /** A fold drag on a page just hung on this neighbour: it takes up from there once the net shows it so. */
  against?: string;
  group: string;
  /** The end of a box pressed, by its key: a click picks it, a drag turns the view. */
  end?: string;
  /** A page on its own being stood up: the edge it turns about, across from the grip, and the net as it was when gripped. */
  tip?: { edge: number; from: NetTemplate; deg: number };
  /** A piece being moved: where the pointer was on the ground when the drag began, and how far it has moved the piece. */
  ground?: { pointer: Vec2; moved: Vec2 };
  /** An object's side being pulled: where its handle was in space, the way out from it, and how big the object was that way. */
  pull?: { side: CartonSide; from: Vec3; way: Vec3; mm: number };
};

/** The outline round `pts`, the way round they go. */
function hull(pts: Vec2[]): Vec2[] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (s.length < 3) return s;
  const cross = (o: Vec2, a: Vec2, b: Vec2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Vec2[]) => {
    const out: Vec2[] = [];
    for (const q of list) {
      while (out.length >= 2 && cross(out[out.length - 2], out[out.length - 1], q) <= 0) out.pop();
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(s), ...half([...s].reverse())];
}

/** How near the table (mm) a corner counts as on it. */
const ON_TABLE = 0.5;
/** The framing is kept while the shape stays within this much of it, and until it shrinks under this part of it. */
const FRAME_SLACK = 1.15;
const FRAME_SHRINK = 0.6;
/** What stands open may come this much nearer the stage's edges than the shape itself. */
const OPEN_ROOM = 1.1;
/** How far (px) the move handle floats above its piece, at its left. */
const HANDLE_LIFT = 30;
/** The table under every piece, as far as this many times the shape's size from its middle (short of the eye, at EYE_DISTANCE), fading out at its rim. */
const TABLE_REACH = 3;
/** The table's grid: its lines at least this many px apart, at most this many each way, each drawn in this many parts to fade. */
const TABLE_PX = 28;
const TABLE_LINES = 60;
const TABLE_SEGS = 14;
/** The table's top, a shade darker than the page, and the shadow on it. */
const TABLE_TOP = "#E6DDD0";
/** The page's own colour (`appPage`), which the table's top goes over into at its rim. */
const PAGE = "#F8F4EF";
const SHADOW = "#4A3F35";
/** Where the light throws a shadow, mm sideways for each mm of height: to the left as the view starts, as the pages are shaded. */
const SHADOW_SLOPE: Vec2 = [-0.36, 0.32];
/** The close shadow is of what stands within this much of the table; it and the thrown one are blurred so much. All in radii of the biggest piece. */
const CONTACT_HEIGHT = 0.03;
const CONTACT_BLUR = 0.025;
const SHADOW_BLUR = 0.06;
/** From this pitch (degrees) down to level the table's top and shadow go: from below they would show through it. */
const TABLE_EDGE_ON = 8;

/**
 * The shape being built, folded, in the middle of the page. Click a page to pick it, drag it to fold it
 * round its hinge, click an open edge to grow a new page there. A picked page shows its corners: drag one
 * to move it, drag the dot halfway along an edge for a new one. Drag beside the shape to turn it, wheel or
 * pinch to zoom, the bar below for the rest.
 */
export function NetStage(props: Props) {
  const {
    net,
    ends,
    opening,
    onEnd,
    labels,
    picked,
    onPick,
    onFold,
    onHoldStill,
    onTurnPiece,
    spots,
    edge,
    onEdge,
    onLength,
    onAdd,
    preview,
    corners,
    corner,
    onCorner,
    rounding,
    onRound,
    onMoveCorner,
    onMoveEdge,
    onInsertCorner,
    snapTargets,
    lengthsAt,
    onMovePiece,
    placing,
    onPlaced,
    object,
    onSize,
  } = props;
  const [view, setView] = useState(START);
  const svg = useRef<SVGSVGElement>(null);
  /** The spot under the pointer: its new page shows where it would fold to. */
  const [hover, setHover] = useState<Spot | null>(null);

  /**
   * While something is dragged, the framing holds still, so the shape does not swim under the pointer; and what stands open
   * stays open, but for a page being folded: it is drawn as it is folded, going on from where it stood.
   */
  const [held, setHeld] = useState<{ mid: Vec3; radius: number; opening: Opening | null } | null>(null);
  /** Every page and flap folded, all ends closed; and as drawn, the picked end standing open. */
  const shut = liftLayers(net, placed(net), 1);
  // The closures' flaps as sides of their own, folded with the pages, which stay where they are without them.
  // A double wall's nubs go down through the base, out of sight.
  const nubless = { ...net, tabs: net.tabs.map((t) => (t.lock ? { ...t, lock: undefined } : t)) };
  const flapped = withFlaps(nubless);
  const flaps = flapped.faces.filter((f) => isFlap(f.id));
  if (flaps.length) {
    const all = liftLayers(flapped, placed(flapped), 1);
    for (const f of flaps) {
      const page = f.id.slice(0, f.id.indexOf("~"));
      const [now, was] = [shut.get(page)!, all.get(page)!];
      shut.set(f.id, mul(translation([now[3] - was[3], now[7] - was[7], now[11] - was[11]]), all.get(f.id)!));
    }
  }
  const open = held ? held.opening : opening;
  const transforms = open ? standOpen(nubless, shut, open) : shut;
  /** The pages that fold: every page joined to another, the one its piece folds round as well. */
  const foldable = new Set([...foldTree(net)].flatMap(([id, l]) => (l ? [id, l.parent] : [])));
  const whole = sphere(net, shut);
  /** With an end open, still about the middle of the shape itself, so it keeps its place as the end is picked and turned: only as much more as what stands open takes. */
  const reach = open ? Math.max(...flapped.faces.flatMap((f) => f.points.map((p) => apply(transforms.get(f.id)!, [p[0], p[1], 0]))).map((p) => Math.hypot(...p.map((v, i) => v - whole.mid[i])))) : 0;
  const live = { ...whole, radius: Math.max(whole.radius, reach / OPEN_ROOM) };
  /** While a new piece hangs on the pointer, the framing holds still too: as it was when the piece was added. */
  const [frozen, setFrozen] = useState<{ id: string; mid: Vec3; radius: number } | null>(null);
  if (placing && frozen?.id !== placing) setFrozen({ id: placing, ...live });
  if (!placing && frozen) setFrozen(null);
  /**
   * Otherwise the framing stays as it is while the shape still fits it well, so folding a page does not make the shape and the
   * table bob up and down: it is taken anew only once the shape grows out of it or shrinks to well under it, or on Fit.
   */
  const [frame, setFrame] = useState(live);
  const out = Math.hypot(live.mid[0] - frame.mid[0], live.mid[1] - frame.mid[1], live.mid[2] - frame.mid[2]) + live.radius > frame.radius * FRAME_SLACK;
  const lost = live.radius < frame.radius * FRAME_SHRINK;
  if (!held && !placing && (out || lost)) setFrame(live);
  const { mid, radius } = held ?? (placing && frozen?.id === placing ? frozen : frame);

  const cam = camera(view.yaw, view.pitch);
  const eye = perspective(apply(cam, mid), radius * EYE_DISTANCE);
  /** A point of page `m` to the drawing, with its depth (bigger is nearer). */
  const project = (m: Mat, p: Vec2): Vec3 => {
    const q = apply(mul(cam, m), [p[0], p[1], 0]);
    const s = eye.project(q);
    return [s[0], -s[1], q[2]];
  };
  /** A point in space on the drawing. */
  const show = (p: Vec3): Vec2 => {
    const s = eye.project(apply(cam, p));
    return [s[0], -s[1]];
  };
  /** The picked object's corners, and a handle on its top and on the one of its left and right, and front and back, facing you. */
  const pulls = (() => {
    if (!object) return null;
    const { at, right, up, into } = objectFrame(net, transforms, object.id);
    const [w, d, h] = object.size;
    const point = (x: number, y: number, z: number) => at.map((v, i) => v + right[i] * x * w + into[i] * y * d + up[i] * z * h) as Vec3;
    const back = (v: Vec3) => v.map((k) => -k) as Vec3;
    const sides: { side: CartonSide; from: Vec3; way: Vec3 }[] = [
      { side: "top", from: point(0.5, 0.5, 1), way: up },
      { side: "right", from: point(1, 0.5, 0.5), way: right },
      { side: "left", from: point(0, 0.5, 0.5), way: back(right) },
      { side: "front", from: point(0.5, 0, 0.5), way: back(into) },
      { side: "back", from: point(0.5, 1, 0.5), way: into },
    ];
    /** How squarely a side faces the eye. */
    const facing = ({ from, way }: { from: Vec3; way: Vec3 }) => {
      const [p, n] = [apply(cam, from), apply(cam, way)];
      return n.reduce((s, v, i) => s + v * (eye.eye[i] - p[i]), 0);
    };
    const nearer = (a: number, b: number) => (facing(sides[a]) >= facing(sides[b]) ? sides[a] : sides[b]);
    return {
      corners: [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1].map((z) => point(x, y, z)))),
      sides,
      handles: [sides[0], nearer(1, 2), nearer(3, 4)],
    };
  })();
  /** A point on the drawing taken back onto page `m`'s plane, in mm on the flat net. */
  const unproject = (m: Mat, at: Vec2): Vec2 => {
    const r = mul(cam, m);
    const plane: Mat3 = [r[0], r[1], r[3], r[4], r[5], r[7], r[8], r[9], r[11]];
    return through(invert3(mul3(FLIP_Y, eye.homography(plane))), at);
  };
  /** Where a piece stands on the table: its folded corners straight down onto the ground, the outline round them. */
  const allPieces = netPieces(net);
  const pieceOf = (page: string) => allPieces.find((p) => p.faces.includes(page));
  const footprint = (page: string): Vec2[] =>
    hull(
      (pieceOf(page)?.faces ?? []).flatMap((id) => {
        const face = net.faces.find((f) => f.id === id);
        const m = shut.get(id);
        if (!face || !m) return [];
        return face.points.map((p): Vec2 => {
          const q = apply(m, [p[0], p[1], 0]);
          return [q[0], q[1]];
        });
      }),
    );
  /** The grid size on page `m` near `at`: the finest whose lines show at least GRID_PX apart. */
  const gridStep = (m: Mat, at: Vec2) => {
    const [a, b] = [project(m, at), project(m, [at[0] + 1, at[1]])];
    const [a2, b2] = [a, project(m, [at[0], at[1] + 1])];
    const pxPerMm = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(b2[0] - a2[0], b2[1] - a2[1])) / unit;
    return GRID_STEPS.find((g) => g * pxPerMm >= GRID_PX) ?? GRID_STEPS.at(-1)!;
  };
  const c = eye.project(apply(cam, mid));
  const half = (radius * 1.25) / view.zoom;
  // On a phone the net card and the page bar take the top of the stage, so the shape sits lower, where the room is.
  const [phone, setPhone] = useState(false);
  useEffect(() => {
    const q = window.matchMedia("(max-width: 639.98px)");
    const update = () => setPhone(q.matches);
    update();
    q.addEventListener("change", update);
    return () => q.removeEventListener("change", update);
  }, []);
  const lower = phone ? half * 0.3 : 0;
  const box = [c[0] - half - view.pan[0], -c[1] - half - view.pan[1] - lower, half * 2, half * 2];
  /** Drawing units per px, for lines and handles that keep one size on screen. */
  const [unit, setUnit] = useState(1);
  /** The stage's width over its height: the drawing shows that much more than `box` across (or down). */
  const [aspect, setAspect] = useState(1);
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const measure = () => {
      const r = cssBox(el);
      if (!r.width || !r.height) return;
      setUnit((half * 2) / Math.min(r.width, r.height));
      setAspect(r.width / r.height);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [half]);

  // Each page drawn as it is cut: its rounded corners curves.
  const shaped = shapedPages(net);
  const pages = [...net.faces, ...flaps].map((face) => {
      const m = transforms.get(face.id)!;
      const outline = shaped.get(face.id)?.outline ?? face.points;
      const pts = outline.map((p) => project(m, p));
      const depth = pts.reduce((s, p) => s + p[2], 0) / pts.length;
      const r = mul(cam, m);
      const n: Vec3 = [r[2], r[6], r[10]];
      const mid3 = apply(r, [...centroid(face.points), 0] as Vec3);
      const toEye = eye.eye.map((v, i) => v - mid3[i]);
      const front = n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] > 0;
      const light = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      const label = project(m, centroid(face.points));
      const world = outline.map((p) => apply(r, [p[0], p[1], 0]));
      const flap = isFlap(face.id);
      /** The holes cut in it, as a handle has. */
      const holes = (net.windows ?? []).filter((h) => h.face === face.id).map((h) => windowOutline(h).map((q): Vec2 => [project(m, q)[0], project(m, q)[1]]));
      const [on, at] = face.id.split("~");
      // A double wall is a part of its wall, not of what closes the end over it.
      const double = flap && net.tabs.some((t) => t.kind === "wall" && t.face === on && t.edge === Number(at));
      const end = (!double && ends.find((e) => e.covers.includes(on) || (flap && e.edges.includes(`${on}:${at}`)))) || null;
      return { face, m, outline, pts, world, depth, front, light, label, end, holes, kind: flap ? ("flap" as const) : ("page" as const) };
    });
  /** An end's corners in space, and on the drawing. */
  const ringOf = (end: End) => end.corners.map((k) => ({ world: apply(mul(cam, transforms.get(k.face)!), [k.at[0], k.at[1], 0]), at: project(transforms.get(k.face)!, k.at) }));
  // An end with nothing on it, marked: a side to click where a page would close it.
  const bare = ends
    .filter((e) => e.marked && !e.covers.length && !pages.some((p) => p.end === e))
    .map((end) => {
      const ring = ringOf(end);
      const face = { id: `open-${end.key}`, name: "Open end", points: [] as Vec2[] };
      const depth = ring.reduce((s, r) => s + r.at[2], 0) / ring.length;
      return { face, m: TABLE, outline: [] as Vec2[], pts: ring.map((r) => r.at), world: ring.map((r) => r.world), depth, front: true, light: 1, label: [0, 0, 0] as Vec3, end, holes: [] as Vec2[][], kind: "open" as const };
    });
  const faces = [...pages, ...bare].sort((a, b) => a.depth - b.depth);
  // A page another goes through is drawn in parts, each in front of what it covers.
  const { pieces, crossings } = depthOrder(
    faces.map((f) => f.world),
    eye.eye,
    (q) => {
      const s = eye.project(q);
      return [s[0], -s[1]];
    },
  );
  const clipKey = useId();
  const layers = pieces.map((piece, k) => {
    const f = faces[piece.side];
    const mine = pieces.filter((p) => p.side === piece.side);
    const part = mine.indexOf(piece);
    return {
      ...f,
      piece,
      k,
      key: part ? `${f.face.id}~part${part}` : f.face.id,
      // Its number goes on the part it is on; its grips on the part drawn last.
      labelled: mine.length === 1 || mine.find((p) => inside2([f.label[0], f.label[1]], p.screen)) === piece || (!mine.some((p) => inside2([f.label[0], f.label[1]], p.screen)) && part === 0),
      top: part === mine.length - 1,
    };
  });

  const ghost = (() => {
    if (!hover) return null;
    const t = preview(hover);
    if (!t) return "blocked" as const;
    const f = t.faces.at(-1)!;
    const m = placed(t).get(f.id);
    return m ? f.points.map((p) => project(m, p)) : null;
  })();

  // ---- Pointers: a click picks, a drag on a page folds it, on a corner moves it, beside the shape turns it ----
  const press = useRef<Press | null>(null);
  const lastEdgeClick = useRef<{ key: string; t: number } | null>(null);
  /** The fold angle left standing by a page after it is dragged or clicked, where the pointer let go (px from the page's middle). */
  const [angle, setAngle] = useState<{ id: string; off: Vec2 } | null>(null);
  /** The edge ("page:edge") whose length is being typed: it is drawn thicker. */
  const [measuring, setMeasuring] = useState<string | null>(null);
  /** The angle being typed, while its field has the focus. */
  const [typed, setTyped] = useState<string | null>(null);
  // A press anywhere but on the angle lets it go, on the page or beside it; a drag or click on a page brings it back.
  useEffect(() => {
    if (!angle) return;
    const away = (e: Event) => {
      if (!(e.target as Element).closest?.("[data-angle]")) setAngle(null);
    };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  }, [angle]);
  /** px from page `id`'s middle to `at` on the drawing. */
  const offFrom = (id: string, at: Vec2): Vec2 => {
    const face = net.faces.find((f) => f.id === id)!;
    const [cx, cy] = project(transforms.get(id)!, centroid(face.points));
    return [(at[0] - cx) / unit, (at[1] - cy) / unit];
  };
  const [dragging, setDragging] = useState<{ deg: number; at: Vec2; meets: boolean; seams: Set<string> } | CornerDrag | PieceDrag | { round: string } | PullDrag | null>(null);

  /** The rounding corner's page, its corners in mm, its number round the page and the radius it is cut with now. */
  const roundAt = (() => {
    if (!rounding) return null;
    const face = net.faces.find((f) => f.id === rounding.page);
    const j = corners.filter((c) => c.page === rounding.page).findIndex((c) => c.point === rounding.point);
    if (!face || j < 0) return null;
    return { face, j, r: cornerRadii(face.points, face.round ?? [])[j] };
  })();

  /** A piece just added follows the pointer over the table, its middle under it. */
  const follow = (x: number, y: number) => {
    if (!placing) return;
    const ring = footprint(placing);
    if (!ring.length) return;
    const [cx, cy] = centroid(ring);
    const [px, py] = unproject(TABLE, toDrawing(x, y));
    const by: Vec2 = [Math.round(px - cx), Math.round(py - cy)];
    if (by[0] || by[1]) onMovePiece(placing, by, `place:${placing}`);
  };

  const toDrawing = (x: number, y: number): Vec2 => {
    const m = svg.current?.getScreenCTM();
    if (!m) return [x, y];
    const p = new DOMPoint(x, y).matrixTransform(m.inverse());
    return [p.x, p.y];
  };

  /** The fold that brings page `id`'s middle nearest `target` on the drawing; near `prev` where two would do. */
  const bestFold = (id: string, target: Vec2, prev: number, free: boolean, meets: number[]): { deg: number; meets: boolean } => {
    const face = net.faces.find((f) => f.id === id)!;
    const cen = centroid(face.points);
    const off = (deg: number) => {
      const t = {
        ...net,
        faces: net.faces.map((f) => (f.id === id ? { ...f, fold: deg } : f)),
      };
      const [x, y] = project(placed(t).get(id)!, cen);
      return Math.hypot(x - target[0], y - target[1]);
    };
    // Where an edge would meet another page's edge cleanly, the page settles first, when the pointer comes near.
    if (!free) {
      const meet = meets
        .map((deg) => [deg, off(deg)] as const)
        .filter(([, d]) => d / unit <= MEET_SNAP)
        .sort((a, b) => a[1] - b[1])[0];
      if (meet) return { deg: meet[0], meets: true };
    }
    const at = (deg: number) => off(deg) + (Math.abs(deg - prev) / 180) * radius * 0.08;
    let best = prev;
    let cost = Infinity;
    for (let d = 0; d <= 180; d += 4) {
      const k = at(d);
      if (k < cost) [best, cost] = [d, k];
    }
    for (let d = Math.max(0, best - 4); d <= Math.min(180, best + 4); d++) {
      const k = at(d);
      if (k < cost) [best, cost] = [d, k];
    }
    return { deg: snapFold(best, free), meets: false };
  };

  // ---- Two fingers on a touch screen: a pinch zooms about where they are, and moving them together moves the shape ----
  const fingers = useRef(new Map<number, Vec2>());
  const pinch = useRef<{ ids: [number, number]; zoom: number; pan: Vec2; unit: number; gap: number; mid: Vec2 } | null>(null);
  /** A finger's place from the stage's middle, in its CSS px. */
  const fromMiddle = (e: { clientX: number; clientY: number }): Vec2 => {
    const el = svg.current!;
    const { width, height } = cssBox(el);
    const [x, y] = cssPoint(el, e);
    return [x - width / 2, y - height / 2];
  };
  const pinchState = (ids: [number, number]) => {
    const [a, b] = ids.map((id) => fingers.current.get(id)!);
    return { gap: Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Vec2 };
  };

  /** The fold a drag of page `face` goes on from: what it is, or where it stands open. */
  const foldShown = (face: Face) => Math.max(0, open?.folds[face.id] ?? face.fold ?? 90);

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    if (e.pointerType === "touch") {
      fingers.current.set(e.pointerId, fromMiddle(e));
      if (pinch.current) return;
      if (fingers.current.size === 2) {
        // A second finger: whatever the first began is let go, and the two pinch.
        press.current = null;
        setHeld(null);
        setDragging(null);
        setHover(null);
        const ids = [...fingers.current.keys()] as [number, number];
        pinch.current = { ids, zoom: view.zoom, pan: view.pan, unit, ...pinchState(ids) };
        return;
      }
    }
    const el = e.target as Element;
    if (el.closest("[data-angle], [data-field]")) return;
    // A piece hanging on the pointer: a press sets it down there.
    if (placing) {
      follow(e.clientX, e.clientY);
      onPlaced();
      return;
    }
    const base = {
      x: e.clientX,
      y: e.clientY,
      moved: false,
      yaw: view.yaw,
      pitch: view.pitch,
      pan: view.pan,
      group: `${e.clientX},${e.clientY},${e.timeStamp}`,
    };
    const handle = el.closest("[data-piece]");
    if (handle) {
      press.current = {
        ...base,
        kind: "piece",
        id: handle.getAttribute("data-piece")!,
        ground: { pointer: unproject(TABLE, toDrawing(e.clientX, e.clientY)), moved: [0, 0] },
      };
      return;
    }
    const pullSide = el.closest("[data-pull]")?.getAttribute("data-pull");
    const pulled = pulls?.handles.find((s) => s.side === pullSide);
    if (pulled && object) {
      const [px, py] = toDrawing(e.clientX, e.clientY);
      const [x, y] = show(pulled.from);
      press.current = { ...base, kind: "pull", id: object.id, offset: [x - px, y - py], pull: { ...pulled, mm: object.size[axisOf(pulled.side)] } };
      return;
    }
    if (el.closest("[data-round]") && rounding) {
      press.current = { ...base, kind: "round", point: rounding.point, page: rounding.page };
      return;
    }
    const cornerEl = el.closest("[data-corner]");
    if (cornerEl) {
      press.current = {
        ...base,
        kind: "corner",
        point: cornerEl.getAttribute("data-corner")!,
        page: cornerEl.getAttribute("data-on")!,
      };
      return;
    }
    const edgeEl = el.closest("[data-edge]");
    if (edgeEl) {
      const [page, idx] = edgeEl.getAttribute("data-edge")!.split(":");
      const index = Number(idx);
      const ring = corners.filter((c) => c.page === page);
      const [ka, kb] = [ring[index], ring[(index + 1) % ring.length]];
      const spot = spots.find((s) => s.face === page && s.edge === index);
      press.current = {
        ...base,
        kind: "edge",
        page,
        // A click on a hinge is a click on its page; on an open edge it picks the edge.
        id: page,
        spot,
        edge: { index, a: ka.point, b: kb.point, from: [ka.at, kb.at], pointer: unproject(transforms.get(page)!, toDrawing(e.clientX, e.clientY)) },
      };
      return;
    }
    const insertEl = el.closest("[data-insert]");
    if (insertEl) {
      const [page, edge] = insertEl.getAttribute("data-insert")!.split(":");
      press.current = { ...base, kind: "corner", page, insert: Number(edge) };
      return;
    }
    const endKey = el.closest("[data-end]")?.getAttribute("data-end");
    if (endKey) {
      press.current = { ...base, kind: e.button === 1 || e.button === 2 || e.shiftKey ? "move" : "turn", end: endKey };
      return;
    }
    const id = el.closest("[data-page]")?.getAttribute("data-page") ?? undefined;
    const spotId = el.closest("[data-spot]")?.getAttribute("data-spot");
    const spot = spotId ? spots[Number(spotId)] : undefined;
    const moving = e.button === 1 || e.button === 2 || e.shiftKey;
    // Only a picked page folds; dragging any other turns the view, as beside the shape. It folds about its edge across from
    // where it is gripped, all that hangs on it going with it: where it hung on another, the page across that edge keeps
    // still from now on, nothing moving.
    // A page on its own has no neighbour to fold against: it stands up off the table, about its edge across from the grip.
    const kind = moving && !id ? "move" : id && picked.includes(id) && !spot ? (foldable.has(id) ? "fold" : "tip") : "turn";
    const against = kind === "fold" && id ? foldsAgainst(net, id, unproject(transforms.get(id)!, toDrawing(e.clientX, e.clientY))) : null;
    if (kind === "fold" && id && against && foldTree(net).get(id)?.parent !== against) {
      onHoldStill(id, against, `drag:${base.group}`);
      press.current = { ...base, kind, id, against };
    } else if (kind === "fold" && id) {
      const face = net.faces.find((f) => f.id === id)!;
      const [cx, cy] = project(transforms.get(id)!, centroid(face.points));
      const [px, py] = toDrawing(e.clientX, e.clientY);
      press.current = {
        ...base,
        kind,
        id,
        offset: [cx - px, cy - py],
        fold: foldShown(face),
        meets: meetingFolds(net, id),
        seams: seamEdges(net),
      };
    } else if (kind === "tip" && id) {
      // Lying flat, it turns about its edge across from the grip; standing on an edge, about that edge, wherever gripped.
      const m = transforms.get(id)!;
      const pts = net.faces.find((f) => f.id === id)!.points;
      const z = pts.map((q) => apply(m, [q[0], q[1], 0])[2]);
      const stands = z.some((h) => h < -ON_TABLE) ? z.findIndex((h, i) => Math.abs(h) < ON_TABLE && Math.abs(z[(i + 1) % z.length]) < ON_TABLE) : -1;
      const edge = stands >= 0 ? stands : farEdge(net, id, unproject(m, toDrawing(e.clientX, e.clientY)));
      press.current = { ...base, kind, id, tip: { edge, from: net, deg: 0 } };
    } else press.current = { ...base, kind, id, spot };
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (fingers.current.has(e.pointerId)) fingers.current.set(e.pointerId, fromMiddle(e));
    const pn = pinch.current;
    if (pn) {
      if (!pn.ids.includes(e.pointerId)) return;
      const { gap, mid } = pinchState(pn.ids);
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (pn.zoom * gap) / pn.gap));
      // The spot on the drawing that was between the fingers stays between them.
      const now = (pn.unit * pn.zoom) / zoom;
      setView((v) => ({
        ...v,
        zoom,
        pan: [pn.pan[0] + mid[0] * now - pn.mid[0] * pn.unit, pn.pan[1] + mid[1] * now - pn.mid[1] * pn.unit],
      }));
      return;
    }
    const p = press.current;
    if (!p) return follow(e.clientX, e.clientY);
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.moved && Math.hypot(dx, dy) < SLOP) return;
    if (!p.moved) {
      p.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setHover(null);
      if (p.kind === "fold" || p.kind === "tip" || p.kind === "corner" || p.kind === "edge" || p.kind === "piece") setHeld({ mid, radius, opening: p.kind === "fold" ? null : opening });
      if (p.kind === "piece" && p.id) setDragging({ piece: p.id, from: footprint(p.id) });
      if (p.kind === "pull" && p.pull) {
        setHeld({ mid, radius, opening });
        setDragging({ pull: p.pull.side });
      }
      if (p.kind === "round" && p.point) {
        setHeld({ mid, radius, opening });
        setDragging({ round: p.point });
      }
      // A corner or edge of a page not picked yet: grabbing it picks the page, so its grid and outline show.
      if ((p.kind === "corner" || p.kind === "edge") && p.page && !picked.includes(p.page)) onPick(p.page, false);
      if (p.kind === "corner" && p.insert !== undefined) p.point = onInsertCorner(p.page!, p.insert, `corner:${p.group}`);
      if (p.kind === "corner") onCorner(p.point!);
      if (p.kind === "corner") {
        // A new corner starts halfway along its edge, so the edge stays straight as it is pulled out.
        const ring = corners.filter((c) => c.page === p.page);
        const half = p.insert !== undefined && ring.length ? [ring[p.insert].at, ring[(p.insert + 1) % ring.length].at] : null;
        p.start = half
          ? [(half[0][0] + half[1][0]) / 2, (half[0][1] + half[1][1]) / 2]
          : corners.find((c) => c.point === p.point && c.page === p.page)?.at;
      }
    }
    if (p.kind === "round" && p.point && roundAt) {
      // Along the line halving the corner: back onto the corner it is sharp, all the way out it is full. A whole mm at a time,
      // settling on full near it; Ctrl/⌘ for any radius.
      const { face, j } = roundAt;
      const full = fullRadius(face.points, j);
      let r = radiusToward(face.points, j, unproject(transforms.get(face.id)!, toDrawing(e.clientX, e.clientY)));
      if (!freeHand(e)) r = full - r < Math.max(1, full * 0.04) ? full : Math.round(r);
      onRound(p.point, r < SHARP ? 0 : r, `round:${p.group}`);
      return;
    }
    if (p.kind === "pull" && p.id && p.pull) {
      // As far out along its side's own way as brings the handle nearest the pointer, step by step since what is nearer shows bigger.
      const { side, from, way, mm } = p.pull;
      const [px, py] = toDrawing(e.clientX, e.clientY);
      const target: Vec2 = [px + p.offset![0], py + p.offset![1]];
      const at = (t: number) => show(from.map((v, i) => v + way[i] * t) as Vec3);
      let t = 0;
      for (let i = 0; i < 12; i++) {
        const [q, r] = [at(t), at(t + 0.5)];
        const v = [(r[0] - q[0]) * 2, (r[1] - q[1]) * 2];
        const l2 = v[0] * v[0] + v[1] * v[1];
        // Seen end on, there is no telling how far.
        if (l2 < 1e-4) break;
        const step = ((target[0] - q[0]) * v[0] + (target[1] - q[1]) * v[1]) / l2;
        t = Math.max(-mm, Math.min(LARGEST - mm, t + Math.max(-60, Math.min(60, step))));
      }
      const step = freeHand(e) ? 1 : PULL_STEP;
      onSize(p.id, side, Math.round((mm + t) / step) * step, `pull:${p.group}`);
      return;
    }
    if (p.kind === "piece" && p.id && p.ground) {
      // Over the table, a grid step at a time; Ctrl/⌘ for anywhere.
      const now = unproject(TABLE, toDrawing(e.clientX, e.clientY));
      const { pointer, moved } = p.ground;
      const step = Math.min(10, gridStep(TABLE, now));
      const snap = (v: number) => (freeHand(e) ? Math.round(v * 100) / 100 : Math.round(v / step) * step);
      const to: Vec2 = [snap(now[0] - pointer[0]), snap(now[1] - pointer[1])];
      if (to[0] !== moved[0] || to[1] !== moved[1]) {
        p.ground.moved = to;
        onMovePiece(p.id, [to[0] - moved[0], to[1] - moved[1]], `piece:${p.group}`);
      }
      return;
    }
    if (p.kind === "edge" && p.edge && p.page) {
      // Straight out from the edge, forwards or back, a grid step at a time; sideways only when pulled well off that line.
      const m = transforms.get(p.page)!;
      const { from, pointer } = p.edge;
      const [A, B] = from;
      const len = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1;
      const u: Vec2 = [(B[0] - A[0]) / len, (B[1] - A[1]) / len];
      const nrm: Vec2 = [-u[1], u[0]];
      const now = unproject(m, toDrawing(e.clientX, e.clientY));
      const d: Vec2 = [now[0] - pointer[0], now[1] - pointer[1]];
      let dn = d[0] * nrm[0] + d[1] * nrm[1];
      let dt = d[0] * u[0] + d[1] * u[1];
      const midStart: Vec2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
      const free = freeHand(e);
      const step = gridStep(m, midStart);
      if (!free) {
        // How far the pointer is, on screen, from the straight track out from where it grabbed the edge:
        // measured there rather than on the page, so it feels the same however the page is turned.
        const track = project(m, [pointer[0] + nrm[0] * dn, pointer[1] + nrm[1] * dn]);
        const at = toDrawing(e.clientX, e.clientY);
        if (Math.hypot(at[0] - track[0], at[1] - track[1]) / unit < EDGE_SIDEWAYS) dt = 0;
        dn = Math.round(dn / step) * step;
        dt = Math.round(dt / step) * step;
      }
      const round = (v: number) => Math.round(v * 100) / 100;
      const shift = (q: Vec2): Vec2 => [round(q[0] + nrm[0] * dn + u[0] * dt), round(q[1] + nrm[1] * dn + u[1] * dt)];
      const [toA, toB] = [shift(A), shift(B)];
      const midNow: Vec2 = [(toA[0] + toB[0]) / 2, (toA[1] + toB[1]) / 2];
      setDragging({
        snapped: false,
        glow: [],
        page: p.page,
        at: midNow,
        step,
        // The track it moves along, while it goes straight.
        guides: !free && dt === 0 && dn !== 0 ? [{ a: midStart, b: midNow, kind: "line" }] : [],
        free,
      });
      onMoveEdge(p.edge.a, p.edge.b, toA, toB, `edge:${p.group}`);
    } else if (p.kind === "corner" && p.point && p.page) {
      const m = transforms.get(p.page)!;
      const at = toDrawing(e.clientX, e.clientY);
      const [x, y] = unproject(m, at);
      // What a corner settles on, nearest first, measured on screen so it feels the same at any zoom:
      // another corner; else where two guides cross; else along one guide. Guides are other pages' edges,
      // its own edges carried on past their corners, and the grid. Only where the page can truly reach in
      // space: in its own plane, or where another page's edge passes through that plane.
      const reach = CORNER_SNAP * unit;
      const o: Vec3 = [m[3], m[7], m[11]];
      const n: Vec3 = [m[2], m[6], m[10]];
      const rel = (w: Vec3) => [w[0] - o[0], w[1] - o[1], w[2] - o[2]] as Vec3;
      const dot = (u: Vec3, v: Vec3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      const height = (w: Vec3) => dot(rel(w), n);
      /** A point in space on the page's plane, in mm on the page. */
      const local = (w: Vec3): Vec2 => [dot(rel(w), [m[0], m[4], m[8]]), dot(rel(w), [m[1], m[5], m[9]])];
      const world = (page: string, p2: Vec2) => apply(transforms.get(page)!, [p2[0], p2[1], 0]);
      const onScreen = (q: Vec2) => Math.hypot(project(m, q)[0] - at[0], project(m, q)[1] - at[1]);
      const FLAT = 0.5;
      const free = freeHand(e);
      const targets = free ? null : snapTargets(p.point);
      const step = gridStep(m, [x, y]);

      /** Points to settle on, in mm on the page: corners in its plane, and edges crossing it. */
      const points: { at: Vec2; glow: Glow[] }[] = [];
      const guides: Guide[] = [];
      const same = (u: Vec2, v: Vec2) => Math.hypot(u[0] - v[0], u[1] - v[1]) < 0.01;
      for (const q of targets?.corners ?? []) {
        const w = world(q.page, q.at);
        // A corner of another page: it lights up with the edges meeting there.
        if (Math.abs(height(w)) < FLAT)
          points.push({ at: local(w), glow: (targets?.edges ?? []).filter((k) => k.page === q.page && (same(k.a, q.at) || same(k.b, q.at))) });
      }
      for (const q of targets?.edges ?? []) {
        const [wa, wb] = [world(q.page, q.a), world(q.page, q.b)];
        const [ha, hb] = [height(wa), height(wb)];
        if (Math.abs(ha) < FLAT && Math.abs(hb) < FLAT) guides.push({ a: local(wa), b: local(wb), kind: "edge", glow: q });
        else if (ha * hb < 0) {
          const t = ha / (ha - hb);
          points.push({ at: local([wa[0] + (wb[0] - wa[0]) * t, wa[1] + (wb[1] - wa[1]) * t, wa[2] + (wb[2] - wa[2]) * t]), glow: [q] });
        }
      }
      if (!free) {
        // At each corner either side: its edge carried on in the way it ran when the drag began, so pulling the corner
        // out keeps the edge straight; and square to that corner's other edge, for right angles.
        const ring = corners.filter((k) => k.page === p.page);
        const i = ring.findIndex((k) => k.point === p.point);
        if (i >= 0 && ring.length >= 3 && p.start) {
          const at2 = (d: number) => ring[(i + d + ring.length) % ring.length].at;
          for (const [b, other] of [
            [at2(-1), at2(-2)],
            [at2(1), at2(2)],
          ]) {
            if (Math.hypot(p.start[0] - b[0], p.start[1] - b[1]) > 0.01) guides.push({ a: b, b: p.start, kind: "line" });
            const [ox, oy] = [other[0] - b[0], other[1] - b[1]];
            if (Math.hypot(ox, oy) > 0.01) guides.push({ a: b, b: [b[0] - oy, b[1] + ox], kind: "line" });
          }
        }
        // The grid, square to the flat net: corners on it make right angles and straight lines easy.
        const [gx, gy] = [Math.round(x / step) * step, Math.round(y / step) * step];
        guides.push({ a: [gx, 0], b: [gx, 1], kind: "grid" }, { a: [0, gy], b: [1, gy], kind: "grid" });
      }

      const target = points
        .map((q) => [q, onScreen(q.at)] as const)
        .filter(([, d]) => d <= reach)
        .sort((u, v) => u[1] - v[1])[0]?.[0];
      const atPoint = target?.at;
      // The guides within reach, nearest first; where the two nearest cross near the pointer, it settles there.
      const nearGuides = atPoint
        ? []
        : guides
            .map((g) => [g, footOn(g, [x, y])] as const)
            .map(([g, q]) => [g, q, onScreen(q)] as const)
            .filter(([, , d]) => d <= reach)
            .sort((u, v) => u[2] - v[2]);
      let found: Vec2 | undefined = atPoint;
      let used: Guide[] = [];
      const cross = (near: typeof nearGuides) => {
        for (let i = 0; !found && i < near.length; i++)
          for (let j = i + 1; !found && j < near.length; j++) {
            const q = crossing(near[i][0], near[j][0]);
            if (q && onScreen(q) <= reach * 1.5) {
              found = q;
              used = [near[i][0], near[j][0]];
            }
          }
      };
      // Lengths go before the grid, but after other pages' edges, straight lines and right angles: along one of those the corner
      // settles where its edge is a whole or half cm long, or as long as another.
      const shaped = nearGuides.filter(([g]) => g.kind !== "grid");
      cross(shaped);
      if (!found && targets) {
        const settled = snapLengths({
          at: [x, y],
          ends: targets.ends,
          lines: shaped.map(([g]) => g),
          lengths: targets.lengths,
          // From anywhere between two half cm, however near the shape is.
          reach: Math.max(reach, onScreen([x + HALF_CM_REACH, y]), onScreen([x, y + HALF_CM_REACH])),
          off: onScreen,
        });
        if (settled && (settled.line || !shaped.length)) {
          found = settled.at;
          used = settled.line ? [settled.line] : [];
        }
      }
      if (!found) cross(nearGuides);
      if (!found && nearGuides.length) {
        found = nearGuides[0][1];
        used = [nearGuides[0][0]];
      }
      const round = (v: number) => Math.round(v * 100) / 100;
      const near = found && ([round(found[0]), round(found[1])] as Vec2);
      const to = near ?? [round(x), round(y)];
      setDragging({
        snapped: !!near,
        page: p.page,
        at: to,
        step,
        guides: used.filter((g) => g.kind !== "grid"),
        free,
        // Settled on another page's corner or edge, not only the grid or its own lines: those light up.
        glow: target ? target.glow : used.flatMap((g) => (g.glow ? [g.glow] : [])),
      });
      onMoveCorner(p.point, to, `corner:${p.group}`);
    } else if (p.kind === "fold" && p.id) {
      const [px, py] = toDrawing(e.clientX, e.clientY);
      if (p.against) {
        // Not shown hung on its neighbour yet: the drag waits for it, rather than fold what is still the old way round.
        if (foldTree(net).get(p.id)?.parent !== p.against) return;
        const face = net.faces.find((f) => f.id === p.id)!;
        const [cx, cy] = project(transforms.get(p.id)!, centroid(face.points));
        Object.assign(p, { against: undefined, offset: [cx - px, cy - py], fold: foldShown(face), meets: meetingFolds(net, p.id), seams: seamEdges(net) });
      }
      const { deg, meets } = bestFold(p.id, [px + p.offset![0], py + p.offset![1]], p.fold!, freeHand(e), p.meets ?? []);
      p.fold = deg;
      setDragging({ deg, at: [px, py], meets, seams: p.seams ?? new Set() });
      onFold(p.id, deg, `drag:${p.group}`);
    } else if (p.kind === "tip" && p.id && p.tip) {
      const { edge, from } = p.tip;
      const id = p.id;
      const face = from.faces.find((f) => f.id === id)!;
      const target = toDrawing(e.clientX, e.clientY);
      const at = (deg: number) => {
        const turned = turnedAbout(from, id, edge, deg)!;
        const [x, y] = project(placed(withPose(from, turned.root, turned.pose)).get(id)!, centroid(face.points));
        return { turned, off: Math.hypot(x - target[0], y - target[1]) };
      };
      // The turn that puts the page's middle nearest the pointer, a little loath to jump far from where it was.
      let best = p.tip.deg;
      let cost = Infinity;
      for (let d = 0; d <= 180; d += 2) {
        const k = at(d).off + (Math.abs(d - p.tip.deg) / 180) * radius * 0.08;
        if (k < cost) [best, cost] = [d, k];
      }
      // It settles at the steps of its tilt against the table, not of how far this drag has turned it.
      const tilt = (d: number) => (Math.acos(Math.max(-1, Math.min(1, at(d).turned.pose[10]))) * 180) / Math.PI;
      const way = tilt(Math.min(180, best + 1)) >= tilt(Math.max(0, best - 1)) ? 1 : -1;
      const deg = Math.max(0, Math.min(180, best + way * (snapFold(tilt(best), freeHand(e)) - tilt(best))));
      p.tip.deg = deg;
      const { turned } = at(deg);
      setDragging({ deg, at: target, meets: false, seams: new Set() });
      onTurnPiece(turned.root, turned.pose, `drag:${p.group}`);
    } else if (p.kind === "move") {
      setView((v) => ({
        ...v,
        pan: [p.pan[0] + dx * unit, p.pan[1] + dy * unit],
      }));
    } else {
      setView((v) => ({
        ...v,
        yaw: p.yaw - dx * TURN,
        pitch: clampPitch(p.pitch + dy * TURN),
      }));
    }
  };

  /** A finger lifted: the pinch ends once one of its two is off, and the finger left does nothing until lifted too. */
  const liftFinger = (e: PointerEvent<SVGSVGElement>) => {
    if (!fingers.current.delete(e.pointerId)) return false;
    if (pinch.current?.ids.includes(e.pointerId)) pinch.current = null;
    return fingers.current.size > 0 || pinch.current !== null;
  };

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const pinched = pinch.current !== null || fingers.current.size > 1;
    if (liftFinger(e) || pinched) return;
    const p = press.current;
    press.current = null;
    setHeld(null);
    setDragging(null);
    if (p?.kind === "fold" && p.moved && p.id)
      setAngle({
        id: p.id,
        off: offFrom(p.id, toDrawing(e.clientX, e.clientY)),
      });
    if (!p || p.moved) return;
    const add = e.shiftKey || e.ctrlKey || e.metaKey;
    if (p.kind === "fold" && p.id && !add)
      setAngle({
        id: p.id,
        off: offFrom(p.id, toDrawing(e.clientX, e.clientY)),
      });
    if (p.kind === "corner") {
      // A click on a corner picks it, with its page; on the dot along an edge, it makes the corner there.
      if (p.page && !picked.includes(p.page)) onPick(p.page, false);
      onCorner(p.point ?? onInsertCorner(p.page!, p.insert!, `corner:${p.group}`));
    } else if (p.spot) {
      // A click picks the edge; a second one soon after on the same edge grows a page there.
      const key = `${p.spot.face}:${p.spot.edge}`;
      const last = lastEdgeClick.current;
      lastEdgeClick.current = { key, t: e.timeStamp };
      if (last && last.key === key && e.timeStamp - last.t < 400) {
        lastEdgeClick.current = null;
        onAdd(p.spot);
      } else onEdge(p.spot);
    } else if (p.end) onEnd(p.end);
    else onPick(p.id ?? null, add);
  };

  // A mouse wheel or a pinch zooms; a trackpad's two fingers move the shape. The page itself stays put.
  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  const lastTrackpad = useRef(0);
  useEffect(() => {
    wheel.current = (e) => {
      e.preventDefault();
      const unitPx = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * unitPx;
      const dy = e.deltaY * unitPx;
      const zoomBy = (f: number) =>
        setView((v) => ({
          ...v,
          zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * f)),
        }));
      if (e.ctrlKey) return zoomBy(Math.exp(-dy * 0.01));
      const mouse = e.deltaMode !== 0 || (dx === 0 && Math.abs(dy) >= 50 && e.timeStamp - lastTrackpad.current > 400);
      if (mouse) return zoomBy(Math.exp(-dy * 0.0015));
      lastTrackpad.current = e.timeStamp;
      setView((v) => ({
        ...v,
        pan: [v.pan[0] - dx * unit, v.pan[1] - dy * unit],
      }));
    };
  });
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const on = (e: WheelEvent) => wheel.current(e);
    el.addEventListener("wheel", on, { passive: false });
    return () => el.removeEventListener("wheel", on);
  }, []);
  const dialFrom = useRef(0);

  /** Grips along each edge of `page`: drag to move the edge, corners and all; hovering an open one shows the page that could grow there. */
  const edgeGrips = (page: string) => {
    const ring = corners.filter((c) => c.page === page);
    const m = transforms.get(page);
    if (!m) return [];
    return ring.map((k, i) => {
      const next = ring[(i + 1) % ring.length];
      const [a, b] = [project(m, k.at), project(m, next.at)];
      // The way it goes, across the edge on screen, picks the resize cursor that points that way.
      const mid2: Vec2 = [(k.at[0] + next.at[0]) / 2, (k.at[1] + next.at[1]) / 2];
      const len = Math.hypot(next.at[0] - k.at[0], next.at[1] - k.at[1]) || 1;
      const out = project(m, [mid2[0] - (next.at[1] - k.at[1]) / len, mid2[1] + (next.at[0] - k.at[0]) / len]);
      const q = project(m, mid2);
      const deg = ((Math.atan2(out[1] - q[1], out[0] - q[0]) * 180) / Math.PI + 180) % 180;
      const cursor = resizeCursor(deg);
      const spot = spots.find((s) => s.face === page && s.edge === i);
      const lit = !!spot && hover === spot;
      const blocked = lit && ghost === "blocked";
      return (
        <line
          key={`edge-${page}-${i}`}
          data-edge={`${page}:${i}`}
          role={spot ? "button" : undefined}
          aria-label={spot ? "Edge" : undefined}
          aria-pressed={spot ? edge === `${page}:${i}` : undefined}
          data-tip={blocked ? "No room on the flat net" : spot ? "Drag to move · double-click for a page" : "Drag to move"}
          x1={a[0]}
          y1={a[1]}
          x2={b[0]}
          y2={b[1]}
          stroke={blocked ? "#E8B4B4" : lit ? "#EFD58A" : "#4F6A8C"}
          strokeWidth={10 * unit}
          strokeLinecap="butt"
          className={lit ? "[stroke-opacity:0.9]" : "[stroke-opacity:0] transition-[stroke-opacity] hover:[stroke-opacity:0.3]"}
          style={{ cursor }}
          onPointerEnter={() => spot && setHover(spot)}
          onPointerLeave={() => spot && setHover((h) => (h === spot ? null : h))}
        />
      );
    });
  };

  /** Where the length of the edge a–b of page `page` stands: its middle on the drawing, and the way out from the page across it. */
  const beside = (page: string, a: Vec2, b: Vec2): { at: Vec2; out: Vec2 } => {
    const m = transforms.get(page)!;
    const [p, q] = [project(m, a), project(m, b)];
    const mid = project(m, centroid(net.faces.find((f) => f.id === page)!.points));
    const at: Vec2 = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const n: Vec2 = [(q[1] - p[1]) / l, (p[0] - q[0]) / l];
    const side = (at[0] - mid[0]) * n[0] + (at[1] - mid[1]) * n[1] < 0 ? -1 : 1;
    return { at, out: [n[0] * side, n[1] * side] };
  };

  const pts = (p: Vec3[]) => p.map((q) => `${q[0]},${q[1]}`).join(" ");
  const cutOut = (p: Vec3[], holes: Vec2[][]) => [p, ...holes].map((r) => `M${r.map((q) => `${q[0]},${q[1]}`).join("L")}Z`).join("");
  const line = LINE * unit;
  /** The open edges of the picked pages, each with a dot halfway along for a new corner. */
  const inserts = dragging ? [] : spots.filter((s) => picked.includes(s.face));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="relative min-h-0 flex-1">
        <svg
          ref={svg}
          viewBox={box.join(" ")}
          aria-label={`${net.name}, folded`}
          className={`absolute inset-0 size-full touch-none select-none ${placing ? "cursor-default" : !dragging ? "cursor-grab" : "deg" in dragging ? "" : "cursor-move"}`}
          style={dragging && "deg" in dragging ? { cursor: CURSORS.turn } : undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={(e) => (liftFinger(e), (press.current = null), setHeld(null), setDragging(null))}
          onContextMenu={(e) => e.preventDefault()}
        >
          {/* The table under everything: a grid of lines, fading out towards its rim and before the stage's edges. While a
              page is picked or something on it is dragged, it all but goes, so that page's own grid is the one that shows. */}
          {(() => {
            const [bx, by, bw, bh] = box;
            const [w, h] = [bw * Math.max(1, aspect), bh * Math.max(1, 1 / aspect)];
            const [cx, cy] = [bx + bw / 2, by + bh / 2];
            const solid = pages.map(({ face, outline }) => {
              const on = (ring: Vec2[]) => ring.map((p) => apply(transforms.get(face.id)!, [p[0], p[1], 0]));
              return { outline: on(outline), holes: (net.windows ?? []).filter((q) => q.face === face.id).map((q) => on(windowOutline(q))) };
            });
            // An open bottom hangs down from its box: the table goes down under it, so nothing goes through it.
            const low = tableUnder(solid.map((q) => q.outline));
            const table = translation([0, 0, low]);
            const reach = radius * TABLE_REACH;
            const [ox, oy] = [mid[0], mid[1]];
            // The finest step that shows at least TABLE_PX apart, and no more than TABLE_LINES lines each way.
            const o0 = project(table, [ox, oy]);
            const [o1, o2] = [project(table, [ox + 1, oy]), project(table, [ox, oy + 1])];
            const pxPerMm = Math.min(Math.hypot(o1[0] - o0[0], o1[1] - o0[1]), Math.hypot(o2[0] - o0[0], o2[1] - o0[1])) / unit;
            const first = GRID_STEPS.find((g) => g * pxPerMm >= TABLE_PX) ?? GRID_STEPS.at(-1)!;
            let step = first;
            while ((reach * 2) / step > TABLE_LINES) step *= 2;
            const segs: { a: Vec3; b: Vec3; o: number }[] = [];
            const fade = (d: number) => Math.max(0, 1 - (d / reach) ** 2);
            for (const axis of [0, 1]) {
              for (let v = Math.ceil(((axis ? oy : ox) - reach) / step); v * step <= (axis ? oy : ox) + reach; v++) {
                const at = v * step - (axis ? oy : ox);
                const len = Math.sqrt(Math.max(0, reach * reach - at * at));
                if (!len) continue;
                for (let i = 0; i < TABLE_SEGS; i++) {
                  const [t0, t1] = [-len + (2 * len * i) / TABLE_SEGS, -len + (2 * len * (i + 1)) / TABLE_SEGS];
                  const along = (t: number): Vec2 => (axis ? [ox + t, oy + at] : [ox + at, oy + t]);
                  segs.push({ a: project(table, along(t0)), b: project(table, along(t1)), o: fade(Math.hypot(at, (t0 + t1) / 2)) });
                }
              }
            }
            /** The rim of the table's top, on the drawing. */
            const rim = Array.from({ length: 72 }, (_, i) => project(table, [ox + reach * Math.cos((i * Math.PI) / 36), oy + reach * Math.sin((i * Math.PI) / 36)]));
            // Measured by a piece, not by all of them together: far apart, small ones keep a crisp shadow.
            const size = Math.max(...allPieces.map((p) => sphere({ ...net, faces: net.faces.filter((f) => p.faces.includes(f.id)) }, shut).radius));
            const shadow = (rings: Vec2[][]) => rings.map((ring) => `M${ring.map((p) => project(table, p).slice(0, 2).join(",")).join("L")}Z`).join("");
            const seen = Math.max(0, Math.min(1, view.pitch / TABLE_EDGE_ON));
            const editing = picked.length > 0 || (!!dragging && !("piece" in dragging) && !("pull" in dragging));
            return (
              <>
                <defs>
                  <radialGradient
                    id={`${clipKey}-stage`}
                    gradientUnits="userSpaceOnUse"
                    cx={cx}
                    cy={cy}
                    r={w / 2}
                    gradientTransform={`translate(${cx} ${cy}) scale(1 ${h / w}) translate(${-cx} ${-cy})`}
                  >
                    <stop offset="0.7" stopColor="#FFFFFF" />
                    <stop offset="1" stopColor="#000000" />
                  </radialGradient>
                  <mask id={`${clipKey}-stage-mask`} maskUnits="userSpaceOnUse" x={cx - w / 2} y={cy - h / 2} width={w} height={h}>
                    <rect x={cx - w / 2} y={cy - h / 2} width={w} height={h} fill={`url(#${clipKey}-stage)`} />
                  </mask>
                  <radialGradient id={`${clipKey}-top`}>
                    <stop offset="0.45" stopColor={TABLE_TOP} />
                    <stop offset="1" stopColor={PAGE} />
                  </radialGradient>
                  {[CONTACT_BLUR, SHADOW_BLUR].map((blur) => (
                    <filter key={blur} id={`${clipKey}-blur-${blur}`} filterUnits="userSpaceOnUse" x={cx - w / 2} y={cy - h / 2} width={w} height={h}>
                      <feGaussianBlur stdDeviation={blur * size} />
                    </filter>
                  ))}
                </defs>
                {seen > 0 && (
                  <g data-table mask={`url(#${clipKey}-stage-mask)`} pointerEvents="none" opacity={seen}>
                    <polygon points={pts(rim)} fill={`url(#${clipKey}-top)`} />
                    <path data-shadow d={shadow(shadowOnTable(solid, SHADOW_SLOPE, Infinity, low))} fill={SHADOW} fillOpacity={0.2} filter={`url(#${clipKey}-blur-${SHADOW_BLUR})`} />
                    <path
                      d={shadow(shadowOnTable(solid, [0, 0], CONTACT_HEIGHT * size, low))}
                      fill={SHADOW}
                      stroke={SHADOW}
                      strokeWidth={CONTACT_HEIGHT * size}
                      opacity={0.3}
                      filter={`url(#${clipKey}-blur-${CONTACT_BLUR})`}
                    />
                  </g>
                )}
                <g
                  mask={`url(#${clipKey}-stage-mask)`}
                  stroke="#6E6B67"
                  strokeWidth={line * 0.6}
                  pointerEvents="none"
                  className="transition-opacity duration-200"
                  opacity={editing ? 0.2 : 1}
                >
                  {segs.map((g, i) => (
                    <line key={i} x1={g.a[0]} y1={g.a[1]} x2={g.b[0]} y2={g.b[1]} strokeOpacity={0.32 * g.o} />
                  ))}
                </g>
              </>
            );
          })()}
          {layers.map(({ face, pts: p, front, light, label, piece, k, key, labelled, top, end, kind, holes }) => {
            const on = picked.includes(face.id);
            const clip = piece.clip && `${clipKey}-${key}`;
            const yellow = end?.picked ? END_PICKED : end?.marked ? END : null;
            return (
              <g key={key}>
                {clip && (
                  <clipPath id={clip}>
                    {piece.clip!.map((r, i) => (
                      <polygon key={i} points={r.map((q) => q.join(",")).join(" ")} />
                    ))}
                  </clipPath>
                )}
                <g
                  clipPath={clip ? `url(#${clip})` : undefined}
                  {...(kind === "page" ? { "data-page": face.id, "aria-label": `Page ${labels.get(face.id)}`, "aria-pressed": on } : {})}
                  {...(kind !== "page" && end ? { "data-end": end.key, "aria-label": kind === "open" ? "Open end" : "Closed end", "aria-pressed": end.picked } : {})}
                  data-flap={kind === "flap" ? face.id : undefined}
                  // A flap that closes no end is picked as the page it is on.
                  {...(kind === "flap" && !end ? { "data-page": face.id.split("~")[0], "aria-label": "Flap" } : {})}
                  role="button"
                  data-tip={!on || dragging || placing ? undefined : "Drag to fold · Ctrl for no snap"}
                  className={!on ? "cursor-pointer" : undefined}
                  style={on ? { cursor: CURSORS.turn } : undefined}
                >
                  <path d={cutOut(p, holes)} fillRule="evenodd" fill={on ? PICKED : (yellow ?? (front ? "#FFFFFF" : "#F3F1EE"))} fillOpacity={kind === "open" ? 0.7 : undefined} />
                  <path d={cutOut(p, holes)} fillRule="evenodd" fill="#3A3836" fillOpacity={(1 - light) * (front ? 0.2 : 0.12)} />
                  {holes.map((hole, i) => (
                    <polygon key={i} data-hole={face.id} points={hole.map((q) => q.join(",")).join(" ")} fill="none" stroke="#3A3836" strokeWidth={line} strokeLinejoin="round" pointerEvents="none" />
                  ))}
                  {/* Numbered on both sides: inside a box is worked on as much as outside. */}
                  {labelled && kind === "page" && (
                    <text
                      x={label[0]}
                      y={label[1]}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize={14 * unit * Math.max(0.6, view.zoom)}
                      fill={NUMBER}
                      pointerEvents="none"
                      style={{ fontFamily: "var(--font-swanky)" }}
                    >
                      {labels.get(face.id)}
                    </text>
                  )}
                </g>
                {/* Its own edges, the cuts left out, and where pages go through each other. */}
                <g fill="none" stroke={kind === "open" ? "none" : "#3A3836"} strokeWidth={line} strokeLinejoin="round" strokeLinecap="round" pointerEvents="none">
                  {piece.edges.every(Boolean) ? (
                    <polygon points={piece.screen.map((q) => q.join(",")).join(" ")} />
                  ) : (
                    <path
                      d={piece.screen
                        .map((q, i) => (piece.edges[i] ? `M${q.join(",")}L${piece.screen[(i + 1) % piece.screen.length].join(",")}` : ""))
                        .join("")}
                    />
                  )}
                  {crossings
                    .filter((x) => x.layer === k)
                    .map((x, i) => (
                      <line key={i} x1={x.a[0]} y1={x.a[1]} x2={x.b[0]} y2={x.b[1]} />
                    ))}
                </g>
                {/* Its edges and corners, grabbed straight away: a drag moves them (and picks the page), a click on an open edge
                    picks the edge. In the page's own layer, so a page in front covers them. A picked page has them on top instead. */}
                {top && kind === "page" && !dragging && !on && edgeGrips(face.id)}
                {top &&
                  !dragging &&
                  !on &&
                  corners
                    .filter((k) => k.page === face.id)
                    .map((k) => {
                      const q = project(transforms.get(face.id)!, k.at);
                      return (
                        <g key={`grip-${k.point}`} data-corner={k.point} data-on={face.id} data-tip="Drag to move" className="group cursor-move">
                          <circle cx={q[0]} cy={q[1]} r={9 * unit} fill="transparent" />
                          <circle
                            cx={q[0]}
                            cy={q[1]}
                            r={4.5 * unit}
                            fill="#FFFFFF"
                            stroke="#4F6A8C"
                            strokeWidth={line}
                            className="opacity-0 transition-opacity group-hover:opacity-100"
                          />
                        </g>
                      );
                    })}
              </g>
            );
          })}

          {ghost && ghost !== "blocked" && (
            <polygon
              points={pts(ghost)}
              fill="#CFD9E4"
              fillOpacity={0.35}
              stroke="#6A83A3"
              strokeWidth={line}
              strokeDasharray={`${5 * unit} ${4 * unit}`}
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}

          {/* The grid on the picked page's plane, around the page: faint while it is picked, clearer while a corner is dragged,
              then around the pointer too, with the guides the corner settled on. */}
          {(() => {
            const grid =
              dragging && "page" in dragging
                ? dragging.free
                  ? null
                  : dragging
                : !dragging && picked.length
                  ? { page: picked.at(-1)!, at: null, step: 0, guides: [] as Guide[] }
                  : null;
            const m = grid && transforms.get(grid.page);
            if (!grid || !m) return null;
            const ring = corners.filter((k) => k.page === grid.page).map((k) => k.at);
            if (!ring.length) return null;
            const all = grid.at ? [...ring, grid.at] : ring;
            const g = grid.step || gridStep(m, centroid(ring));
            const faint = !grid.at;
            const pad = g * 4;
            const lo = [Math.min(...all.map((q) => q[0])) - pad, Math.min(...all.map((q) => q[1])) - pad];
            const hi = [Math.max(...all.map((q) => q[0])) + pad, Math.max(...all.map((q) => q[1])) + pad];
            const from = [Math.ceil(lo[0] / g) * g, Math.ceil(lo[1] / g) * g];
            const seg = (a: Vec2, b: Vec2, key: string, props: SVGProps<SVGLineElement>) => {
              const [p1, p2] = [project(m, a), project(m, b)];
              return <line key={key} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} {...props} />;
            };
            const lines = [];
            for (let x = from[0], i = 0; x <= hi[0] && i < 80; x += g, i++)
              lines.push(seg([x, lo[1]], [x, hi[1]], `gx${i}`, { stroke: "#6E6B67", strokeOpacity: faint ? 0.13 : 0.22, strokeWidth: line * 0.6 }));
            for (let y = from[1], i = 0; y <= hi[1] && i < 80; y += g, i++)
              lines.push(seg([lo[0], y], [hi[0], y], `gy${i}`, { stroke: "#6E6B67", strokeOpacity: faint ? 0.13 : 0.22, strokeWidth: line * 0.6 }));
            const guide = { stroke: "#4F6A8C", strokeWidth: line * 1.2, strokeDasharray: `${6 * unit} ${4 * unit}` };
            const tip = grid.at;
            grid.guides.forEach((k, i) => {
              if (k.kind !== "edge" && tip) {
                // Its own edge carried on, or square to the next: from the corner beside through the dragged one, and a little past it.
                const [dx, dy] = [tip[0] - k.a[0], tip[1] - k.a[1]];
                const len = Math.hypot(dx, dy) || 1;
                lines.push(seg(k.a, [tip[0] + (dx / len) * g * 3, tip[1] + (dy / len) * g * 3], `guide${i}`, guide));
              }
            });
            return <g pointerEvents="none">{lines}</g>;
          })()}

          {/* Where a moved piece stood when the drag began, and where a new one will be set down. */}
          {dragging && "piece" in dragging && dragging.from.length > 2 && (
            <polygon
              points={pts(dragging.from.map((q) => project(TABLE, q)))}
              fill="none"
              stroke="#B5AFA7"
              strokeWidth={line}
              strokeDasharray={`${5 * unit} ${4 * unit}`}
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
          {placing && (
            <polygon
              points={pts(footprint(placing).map((q) => project(TABLE, q)))}
              fill="#CFD9E4"
              fillOpacity={0.35}
              stroke="#6A83A3"
              strokeWidth={line}
              strokeDasharray={`${5 * unit} ${4 * unit}`}
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}

          {/* The ends of the picked part's box, marked over everything, so the one behind shows as well. */}
          {!dragging &&
            ends
              .filter((e) => e.marked)
              .map((e) => (
                <polygon
                  key={`end-${e.key}`}
                  data-end-mark={e.key}
                  points={pts(ringOf(e).map((r) => r.at))}
                  fill="none"
                  stroke={END_LINE}
                  strokeWidth={line * (e.picked ? 2.4 : 1.6)}
                  strokeDasharray={e.picked ? undefined : `${5 * unit} ${4 * unit}`}
                  strokeLinejoin="round"
                  pointerEvents="none"
                />
              ))}

          {/* The picked object's outline, as a picked page's. */}
          {pulls && !placing && (
            <polygon
              data-object={object!.id}
              points={hull(pulls.corners.map(show)).map((q) => q.join(",")).join(" ")}
              fill="none"
              stroke="#4F6A8C"
              strokeWidth={line * 1.6}
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}

          {/* The picked edge, on top like a picked page's outline. */}
          {spots
            .filter((s) => edge === `${s.face}:${s.edge}`)
            .map((s) => {
              const m = transforms.get(s.face)!;
              const [a, b] = [project(m, s.a), project(m, s.b)];
              return (
                <line
                  key="edge"
                  data-picked-edge={edge}
                  x1={a[0]}
                  y1={a[1]}
                  x2={b[0]}
                  y2={b[1]}
                  stroke="#4F6A8C"
                  strokeWidth={line * (measuring === edge ? 5 : 3.2)}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              );
            })}

          {/* The picked pages' outline on top, so a pick shows even behind other pages. */}
          {faces
            .filter(({ face }) => picked.includes(face.id))
            .map(({ face, pts: p }) => (
              <polygon
                key={`out-${face.id}`}
                points={pts(p)}
                fill="none"
                stroke="#4F6A8C"
                strokeWidth={line * 2.4}
                strokeLinejoin="round"
                pointerEvents="none"
              />
            ))}

          {/* The picked pages' edges: drag one to move it, its corners going with it; a click on an open one picks it. */}
          {!dragging && picked.flatMap((page) => edgeGrips(page))}

          {/* The picked pages' corners on top: drag to move, click to pick (Delete takes it away); a dot halfway along an open edge makes a new one. */}
          {inserts.map((s) => {
            const m = transforms.get(s.face)!;
            const q = project(m, [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2]);
            return (
              <g key={`ins-${s.face}-${s.edge}`} data-insert={`${s.face}:${s.edge}`} data-tip="Add a corner" className="cursor-copy">
                <circle cx={q[0]} cy={q[1]} r={9 * unit} fill="transparent" />
                <circle cx={q[0]} cy={q[1]} r={3.5 * unit} fill="#FFFFFF" stroke="#6A83A3" strokeWidth={line} />
              </g>
            );
          })}
          {corners
            .filter((k) => picked.includes(k.page))
            .map((k) => {
              const q = project(transforms.get(k.page)!, k.at);
              const on = corner === k.point;
              const snapped = on && dragging && "snapped" in dragging && dragging.snapped;
              const touches = on && dragging && "glow" in dragging && dragging.glow.length > 0;
              return (
                <g
                  key={`${k.point}-${k.page}`}
                  data-corner={k.point}
                  data-on={k.page}
                  data-tip="Drag to move · Ctrl for no snap"
                  className="cursor-move"
                >
                  <circle cx={q[0]} cy={q[1]} r={10 * unit} fill="transparent" />
                  {/* A halo round a corner that has settled on another page's corner or edge. */}
                  {touches && (
                    <circle
                      cx={q[0]}
                      cy={q[1]}
                      r={15 * unit}
                      fill={GLOW}
                      fillOpacity={0.5}
                      stroke={GLOW}
                      strokeWidth={line * 1.5}
                      pointerEvents="none"
                      className={GLOW_CLASS}
                    />
                  )}
                  <circle
                    cx={q[0]}
                    cy={q[1]}
                    r={(on ? 6 : 5) * unit}
                    fill={touches ? GLOW : snapped ? "#EFD58A" : on ? "#4F6A8C" : "#FFFFFF"}
                    className={touches ? GLOW_CLASS : undefined}
                    stroke="#4F6A8C"
                    strokeWidth={line * 1.2}
                  />
                </g>
              );
            })}

          {/* The rounded corner's dot on its curve: drag it to round the corner more or less, back onto the corner to make it sharp.
              Its radius beside it. */}
          {roundAt &&
            (roundAt.r > 0 || (dragging && "round" in dragging)) &&
            (() => {
              const m = transforms.get(roundAt.face.id)!;
              const q = project(m, arcMiddle(roundAt.face.points, roundAt.j, roundAt.r));
              const text = `r ${cm(roundAt.r).replace(".", ",")} cm`;
              const w = (22 + text.length * 8) * unit;
              return (
                <g>
                  <g data-round={rounding!.point} data-tip={dragging ? undefined : "Drag to round · Ctrl for no snap"} className="cursor-move">
                    <circle cx={q[0]} cy={q[1]} r={10 * unit} fill="transparent" />
                    <circle cx={q[0]} cy={q[1]} r={6 * unit} fill="#6A83A3" stroke="#FFFFFF" strokeWidth={line * 1.2} />
                  </g>
                  {roundAt.r > 0 && (
                    <g pointerEvents="none" transform={`translate(${q[0] + 16 * unit} ${q[1] - 16 * unit})`}>
                      <rect x={0} y={-15 * unit} width={w} height={30 * unit} rx={15 * unit} fill="#FFFFFF" stroke="#E4DFD9" strokeWidth={line} />
                      <text
                        x={w / 2}
                        y={0}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={16 * unit}
                        fill="#3A3836"
                        style={{ fontFamily: "var(--font-swanky)" }}
                      >
                        {text}
                      </text>
                    </g>
                  )}
                </g>
              );
            })()}

          {/* While a corner is dragged: how long its edges are, and every edge as long as one of them lit up with it. */}
          {dragging && "snapped" in dragging && corner && (() => {
            const edges = lengthsAt(corner);
            return (
              <g pointerEvents="none">
                {edges
                  .filter((e) => e.same)
                  .map((e, i) => {
                    const m = transforms.get(e.page)!;
                    const [p1, p2] = [project(m, e.a), project(m, e.b)];
                    return <line key={i} data-same-length="" x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke="#6A83A3" strokeWidth={line * 3.2} strokeLinecap="round" />;
                  })}
                {edges
                  .filter((e) => e.own)
                  .map((e, i) => (
                    <LengthChip key={i} {...beside(e.page, e.a, e.b)} unit={unit} mm={Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1])} />
                  ))}
              </g>
            );
          })()}

          {/* What a dragged corner has settled against: the other page's edges, glowing while it stays there. */}
          {dragging &&
            "glow" in dragging &&
            dragging.glow.map((k, i) => {
              const m = transforms.get(k.page);
              if (!m) return null;
              const [p1, p2] = [project(m, k.a), project(m, k.b)];
              return (
                <line
                  key={`glow-${i}`}
                  x1={p1[0]}
                  y1={p1[1]}
                  x2={p2[0]}
                  y2={p2[1]}
                  stroke={GLOW}
                  strokeWidth={line * 3.5}
                  strokeLinecap="round"
                  pointerEvents="none"
                  className={GLOW_CLASS}
                />
              );
            })}

          {/* The edges a fold has just brought together, glowing while the page stays there. */}
          {dragging &&
            "deg" in dragging &&
            dragging.meets &&
            ((seamsNow) =>
              net.faces.flatMap((f) =>
                f.points.flatMap((a, i) => {
                  const key = `${f.id}:${i}`;
                  if (dragging.seams.has(key) || !seamsNow.has(key)) return [];
                  const m = transforms.get(f.id)!;
                  const [p1, p2] = [project(m, a), project(m, f.points[(i + 1) % f.points.length])];
                  return [
                    <line
                      key={`meet-${key}`}
                      x1={p1[0]}
                      y1={p1[1]}
                      x2={p2[0]}
                      y2={p2[1]}
                      stroke={GLOW}
                      strokeWidth={line * 3}
                      strokeLinecap="round"
                      pointerEvents="none"
                      className={GLOW_CLASS}
                    />,
                  ];
                }),
              ))(seamEdges(net))}

          {dragging && "deg" in dragging && (
            <g pointerEvents="none" transform={`translate(${dragging.at[0] + 16 * unit} ${dragging.at[1] - 16 * unit})`}>
              {/* In dusk when the page has settled where its edges meet another page's. */}
              <rect x={0} y={-15 * unit} width={68 * unit} height={30 * unit} rx={15 * unit} fill={dragging.meets ? GLOW : "#3A3836"} />
              <text
                x={34 * unit}
                y={0}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={16 * unit}
                fill={dragging.meets ? "#3A3836" : "#F8F4EF"}
                style={{ fontFamily: "var(--font-swanky)" }}
              >
                {angleText(dragging.deg)}°
              </text>
            </g>
          )}
          {/* The angle stays where the drag let go: click it to type another; a click elsewhere lets it go. */}
          {!dragging &&
            angle &&
            picked.includes(angle.id) &&
            (() => {
              const face = net.faces.find((f) => f.id === angle.id);
              if (!face) return null;
              const [cx, cy] = project(transforms.get(angle.id)!, centroid(face.points));
              const fold = face.fold ?? 90;
              const set = (v: string) => {
                setTyped(v);
                const n = Number(v);
                if (v.trim() !== "" && Number.isFinite(n)) onFold(angle.id, Math.max(0, Math.min(180, Math.round(n * 10) / 10)), `type:${angle.id}`);
              };
              return (
                <g transform={`translate(${cx + (angle.off[0] + 16) * unit} ${cy + (angle.off[1] - 16) * unit}) scale(${unit})`}>
                  <foreignObject x={0} y={-15} width={72} height={30} data-angle>
                    <label
                      data-tip="Type an angle"
                      className="flex h-[30px] w-fit cursor-text items-center rounded-full bg-ink pl-3 pr-2.5 text-[16px] leading-none text-paper transition-colors hover:bg-dusk focus-within:bg-dusk"
                      style={{ fontFamily: "var(--font-swanky)" }}
                    >
                      <input
                        aria-label="Fold"
                        inputMode="numeric"
                        value={typed ?? angleText(fold)}
                        onFocus={(e) => (setTyped(angleText(fold)), e.currentTarget.select())}
                        onChange={(e) => set(e.target.value.replace(/[^\d.]/g, ""))}
                        onBlur={() => setTyped(null)}
                        onKeyDown={(e) => {
                          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                            e.preventDefault();
                            set(String(Math.max(0, Math.min(180, fold + (e.key === "ArrowUp" ? 1 : -1) * (e.shiftKey ? 15 : 1)))));
                          } else if (e.key === "Enter") e.currentTarget.blur();
                          else if (e.key === "Escape") {
                            e.currentTarget.blur();
                            setAngle(null);
                          }
                        }}
                        style={{
                          outline: "none",
                          width: `${Math.max(1, (typed ?? angleText(fold)).length)}ch`,
                        }}
                        className="bg-transparent text-right text-paper"
                      />
                      °
                    </label>
                  </foreignObject>
                </g>
              );
            })()}
          {/* The picked edge's length beside it; a click types another. */}
          {!dragging &&
            spots
              .filter((s) => edge === `${s.face}:${s.edge}`)
              .map((s) => (
                <LengthChip
                  key={`length-${edge}`}
                  {...beside(s.face, s.a, s.b)}
                  unit={unit}
                  mm={Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1])}
                  onSet={(mm) => onLength(s, mm)}
                  onTyping={(typing) => setMeasuring(typing ? edge : null)}
                />
              ))}
          {/* The picked object's sides: a round handle on each, its arrow the way it goes, the size beside it. A click on that types another. */}
          {pulls &&
            object!.pulls &&
            !placing &&
            (!dragging || "pull" in dragging) &&
            (dragging && "pull" in dragging ? pulls.sides.filter((s) => s.side === dragging.pull) : pulls.handles)
              .map(({ side, from, way }) => {
                const [x, y] = show(from);
                const [x2, y2] = show(from.map((v, i) => v + way[i]) as Vec3);
                const turn = (Math.atan2(y2 - y, x2 - x) * 180) / Math.PI;
                const moving = !!dragging;
                const k = axisOf(side);
                // Clear of the box: the top's to the right, the others on the side they face.
                const out: Vec2 = [side === "top" || x2 >= x ? 1 : -1, 0];
                return (
                  <g key={`pull-${side}`}>
                    <g data-pull={side} role="button" aria-label={`Pull ${side}`} data-tip={moving ? undefined : "Drag to size · Ctrl for whole mm"} style={{ cursor: resizeCursor((turn + 360) % 180) }}>
                      <circle cx={x} cy={y} r={17 * unit} fill={moving ? "#6A83A3" : "#FFFFFF"} stroke="#6A83A3" strokeWidth={line} />
                      <path
                        d="M-7 0H7M-4 -3L-7 0L-4 3M4 -3L7 0L4 3"
                        transform={`translate(${x} ${y}) rotate(${turn}) scale(${unit})`}
                        fill="none"
                        stroke={moving ? "#FFFFFF" : "#6A83A3"}
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        pointerEvents="none"
                      />
                    </g>
                    <LengthChip at={[x, y]} out={out} off={54} label={MEASURES[k]} unit={unit} mm={object!.size[k]} onSet={moving ? undefined : (mm) => onSize(object!.id, side, mm)} />
                  </g>
                );
              })}
          {/* The picked page's piece, to move over the table: a handle floating above it, at its left. */}
          {!placing &&
            (!dragging || "piece" in dragging) &&
            (picked.length > 0 || object) &&
            (() => {
              const page = dragging && "piece" in dragging ? dragging.piece : (picked.at(-1) ?? object!.page);
              const drawn = (pieceOf(page)?.faces ?? []).flatMap((id) => {
                const face = net.faces.find((f) => f.id === id);
                const m = transforms.get(id);
                return face && m ? face.points.map((q) => project(m, q)) : [];
              });
              if (!drawn.length) return null;
              const left = Math.min(...drawn.map((q) => q[0]));
              const right = Math.max(...drawn.map((q) => q[0]));
              const topY = Math.min(...drawn.map((q) => q[1]));
              const [x, y] = [left + (right - left) * 0.2, topY - HANDLE_LIFT * unit];
              const r = 15 * unit;
              const moving = !!dragging;
              return (
                <g data-piece={page} role="button" aria-label="Move piece" data-tip={moving ? undefined : "Drag to move the piece"} className="cursor-move">
                  <circle cx={x} cy={y + 2 * unit} r={r} fill="#3A3836" fillOpacity={0.08} pointerEvents="none" />
                  <circle cx={x} cy={y} r={r} fill={moving ? "#6A83A3" : "#FFFFFF"} stroke={moving ? "#6A83A3" : "#D9D4CE"} strokeWidth={line} />
                  <g
                    transform={`translate(${x} ${y}) scale(${unit * 0.62})`}
                    fill="none"
                    stroke={moving ? "#FFFFFF" : "#3A3836"}
                    strokeWidth={2.2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    pointerEvents="none"
                  >
                    <path d="M0 -11V11M-11 0H11M-3.5 -7.5L0 -11L3.5 -7.5M-3.5 7.5L0 11L3.5 7.5M-7.5 -3.5L-11 0L-7.5 3.5M7.5 -3.5L11 0L7.5 3.5" />
                  </g>
                </g>
              );
            })()}
        </svg>
      </div>

      {/* Along the bottom, as on the design page: zoom, see the whole shape, and the turn dial. On a tablet it sits in the row below, between the way back and the way on. */}
      <div className="flex justify-center pt-3 max-sm:mb-3 sm:max-lg:pointer-events-none sm:max-lg:absolute sm:max-lg:inset-x-0 sm:max-lg:-bottom-[46px] sm:max-lg:z-10 sm:max-lg:pt-0 lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-(--edge) lg:pt-0">
        <div
          role="toolbar"
          aria-label="View"
          className={`${panel} pointer-events-auto flex min-h-[46px] items-center gap-0.5 rounded-full px-3 py-0 max-sm:min-h-[38px] max-sm:px-1.5 max-sm:py-[5px]`}
        >
          <ViewControls
            percent={view.zoom * 100}
            canZoomOut={view.zoom > MIN_ZOOM * 1.001}
            onZoom={(f) =>
              setView((v) => ({
                ...v,
                zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * f)),
              }))
            }
            onFit={() => (setView(START), setFrame(live))}
            fitLabel="See the whole shape"
            onQuarter={() => setView((v) => ({ ...v, yaw: v.yaw + 90 }))}
            onDialStart={() => (dialFrom.current = view.yaw)}
            onDial={(dx) => setView((v) => ({ ...v, yaw: dialFrom.current + dx * DIAL }))}
          />
        </div>
      </div>
    </div>
  );
}

/** Whether a point is inside a polygon on the drawing (even-odd). */
function inside2([x, y]: Vec2, poly: Vec2[]) {
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}
