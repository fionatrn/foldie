// Edge profiles: the shapes a page's cut edges can take, as real dielines shape them.
// A profile only ever cuts into its page, so the page stays within its own straight outline
// and everything that folds, glues or cuts through it is worked out from that outline as before.

import { cornerArc, cornerRadii } from "./corners";
import { centroid, classifyEdges, type Face, type NetTemplate, type Vec2 } from "./net";

/** The profiles a cut edge can have, in the order they are offered. */
export const EDGE_PROFILES = ["straight", "rounded", "notch", "thumb", "wave"] as const;
export type EdgeProfile = (typeof EDGE_PROFILES)[number];

/** A cut edge of a page given a profile other than straight. */
export type EdgeShape = { face: string; edge: number; profile: EdgeProfile };

/** The largest radius (mm) a rounded corner is given. */
const CORNER = 5;
/** Points along each curve. */
const STEPS = 10;

const len = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const dir = (a: Vec2, b: Vec2): Vec2 => {
  const l = len(a, b) || 1;
  return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
};

/** The profile asked for each edge of `face`, straight where none was. */
const profilesOf = (face: Face, shapes: EdgeShape[]) => {
  const out: EdgeProfile[] = face.points.map(() => "straight");
  for (const s of shapes) if (s.face === face.id && s.edge < out.length) out[s.edge] = s.profile;
  return out;
};

/** The points of a profile inside its edge a→b, from a towards b, cut in along `n` (the page's inside). */
function along(profile: EdgeProfile, a: Vec2, b: Vec2, n: Vec2, margin: number): Vec2[] {
  const L = len(a, b);
  const e = dir(a, b);
  const at = (s: number, d: number): Vec2 => [a[0] + e[0] * s + n[0] * d, a[1] + e[1] * s + n[1] * d];
  if (profile === "thumb") {
    const r = Math.min(7.5, L * 0.15);
    return Array.from({ length: STEPS * 2 + 1 }, (_, i) => {
      const th = (Math.PI * i) / (STEPS * 2);
      return at(L / 2 - r * Math.cos(th), r * Math.sin(th));
    });
  }
  if (profile === "notch") {
    const w = Math.min(L * 0.3, 20);
    const d = Math.min(2.5, L * 0.08);
    return [at(L / 2 - w / 2, 0), at(L / 2 - w / 2 + d, d), at(L / 2 + w / 2 - d, d), at(L / 2 + w / 2, 0)];
  }
  if (profile === "wave") {
    const span = L - margin * 2;
    const count = Math.max(2, Math.round(span / 12));
    const W = span / count;
    const d = Math.min(2.5, W * 0.3);
    const pts: Vec2[] = [];
    for (let k = 0; k < count; k++)
      for (let i = 0; i < STEPS; i++) {
        const t = i / STEPS;
        pts.push(at(margin + W * (k + t), d * Math.sin(Math.PI * t)));
      }
    pts.push(at(L - margin, 0));
    return pts;
  }
  return [];
}

/**
 * Each edge of the page as it is cut, edge by edge from its start corner to its end corner: rounded corners where an edge
 * asks for them and the edges on both sides of the corner are cut (each edge taking its half of the curve), notches,
 * thumb notches and waves cut into the middle of their edge. `cut` holds the page's edges, by number, that are cut
 * (not folds or glued); only those take a profile. A straight edge is its two corners.
 */
export function edgeRuns(face: Face, shapes: EdgeShape[], cut: Set<number>): Vec2[][] {
  const pts = face.points;
  const count = pts.length;
  const profiles = profilesOf(face, shapes).map((p, i) => (cut.has(i) ? p : "straight"));
  const c = centroid(pts);
  const inward = (a: Vec2, b: Vec2): Vec2 => {
    const e = dir(a, b);
    const n: Vec2 = [-e[1], e[0]];
    const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return (c[0] - m[0]) * n[0] + (c[1] - m[1]) * n[1] >= 0 ? n : [-n[0], -n[1]];
  };
  // Corner j sits between edge j-1 and edge j.
  const radius = (j: number) => {
    const [prev, next] = [(j - 1 + count) % count, j];
    const round = (profiles[prev] === "rounded" || profiles[next] === "rounded") && cut.has(prev) && cut.has(next);
    if (!round) return 0;
    return Math.min(CORNER, len(pts[prev], pts[j]) * 0.2, len(pts[j], pts[(j + 1) % count]) * 0.2);
  };
  // A corner rounded on its own (in the template editor) where both its edges are cut, else as its edges' profiles ask.
  const own = cornerRadii(
    pts,
    pts.map((_, j) => (cut.has((j - 1 + count) % count) && cut.has(j) ? (face.round?.[j] ?? 0) : 0)),
  );
  const radii = pts.map((_, j) => (own[j] ? 0 : radius(j)));
  /** Corner j as cut: the corner itself, or a curve from r back along the edge before, about it, to r along the edge after. */
  const corner = (j: number): Vec2[] => {
    const p = pts[j];
    if (own[j]) return cornerArc(pts, j, own[j]);
    const r = radii[j];
    if (!r) return [p];
    const back = dir(p, pts[(j - 1 + count) % count]);
    const on = dir(p, pts[(j + 1) % count]);
    const [p0, p2]: Vec2[] = [
      [p[0] + back[0] * r, p[1] + back[1] * r],
      [p[0] + on[0] * r, p[1] + on[1] * r],
    ];
    return Array.from({ length: STEPS + 1 }, (_, i) => {
      const t = i / STEPS;
      const [u, v, w] = [(1 - t) * (1 - t), 2 * (1 - t) * t, t * t];
      return [u * p0[0] + v * p[0] + w * p2[0], u * p0[1] + v * p[1] + w * p2[1]] as Vec2;
    });
  };
  const corners = pts.map((_, j) => corner(j));
  /** How far along its edges corner j's curve reaches, so a profile keeps clear of it. */
  const reach = (j: number) => (corners[j].length > 1 ? len(pts[j], corners[j][0]) : 0);
  return pts.map((p, j) => {
    const k = (j + 1) % count;
    const q = pts[k];
    const margin = Math.max(reach(j), reach(k), Math.min(5, len(p, q) * 0.1));
    // Each curve has an even number of steps: its middle point is where one edge's cut ends and the next one's begins.
    const from = corners[j].slice((corners[j].length - 1) / 2);
    const to = corners[k].slice(0, (corners[k].length - 1) / 2 + 1);
    return [...from, ...along(profiles[j], p, q, inward(p, q), margin), ...to];
  });
}

/** The page's whole outline as cut (see `edgeRuns`): its own corners where no edge is shaped. */
export function faceOutline(face: Face, shapes: EdgeShape[], cut: Set<number>): Vec2[] {
  const runs = edgeRuns(face, shapes, cut);
  if (runs.every((r) => r.length === 2)) return face.points;
  return runs.flatMap((r) => r.slice(0, -1));
}

/** The cut edges of every page of `net`, by page, as numbers: a glue tab's edge is folded, not cut. */
function cutEdges(net: Pick<NetTemplate, "faces" | "tabs">) {
  const out = new Map<string, Set<number>>(net.faces.map((f) => [f.id, new Set()]));
  for (const e of classifyEdges(net)) if (e.kind === "cut") out.get(e.face)?.add(e.edge);
  return out;
}

/** Every page of `net` that has a shaped edge or a rounded corner, with its edges as cut (see `edgeRuns`) and its whole outline. */
export function shapedPages(net: Pick<NetTemplate, "faces" | "tabs" | "profiles">): Map<string, { runs: Vec2[][]; outline: Vec2[] }> {
  const out = new Map<string, { runs: Vec2[][]; outline: Vec2[] }>();
  const shapes = (net.profiles ?? []).filter((s) => s.profile !== "straight");
  const rounded = (f: Face) => f.round?.some(Boolean) ?? false;
  if (!shapes.length && !net.faces.some(rounded)) return out;
  const cut = cutEdges(net);
  for (const f of net.faces) {
    if (!shapes.some((s) => s.face === f.id) && !rounded(f)) continue;
    const runs = edgeRuns(f, shapes, cut.get(f.id)!);
    if (runs.every((r) => r.length === 2)) continue;
    out.set(f.id, { runs, outline: runs.flatMap((r) => r.slice(0, -1)) });
  }
  return out;
}
