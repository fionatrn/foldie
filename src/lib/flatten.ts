import type { Vec2 } from "./net";

/** One run of a path as points, and whether it closes back on its start. */
export type Run = { points: Vec2[]; closed: boolean };

/** Pieces each curve is cut into; arcs get as many per full turn. */
const CURVE_STEPS = 16;
const ARC_STEPS = 64;

/**
 * An SVG path of absolute M, L, H, V, C, Q, A and Z (what the stickers and labels use) as runs
 * of points close enough to draw it with straight lines.
 */
export function flattenPath(d: string): Run[] {
  const tokens = d.match(/[MLHVCQAZ]|-?\d*\.?\d+(?:e-?\d+)?/gi) ?? [];
  const runs: Run[] = [];
  let run: Run | null = null;
  let at: Vec2 = [0, 0];
  let i = 0;
  let cmd = "";
  const num = () => Number(tokens[i++]);
  const to = (p: Vec2) => {
    run!.points.push(p);
    at = p;
  };

  while (i < tokens.length) {
    if (/^[a-z]$/i.test(tokens[i])) cmd = tokens[i++].toUpperCase();
    if (cmd === "Z") {
      if (run) {
        run.closed = true;
        at = run.points[0];
      }
      run = null;
      continue;
    }
    if (cmd === "M") {
      at = [num(), num()];
      run = { points: [at], closed: false };
      runs.push(run);
      cmd = "L";
      continue;
    }
    if (!run) {
      run = { points: [at], closed: false };
      runs.push(run);
    }
    if (cmd === "L") to([num(), num()]);
    else if (cmd === "H") to([num(), at[1]]);
    else if (cmd === "V") to([at[0], num()]);
    else if (cmd === "C") {
      const [p0, p1, p2, p3]: Vec2[] = [at, [num(), num()], [num(), num()], [num(), num()]];
      for (let s = 1; s <= CURVE_STEPS; s++) {
        const t = s / CURVE_STEPS;
        const u = 1 - t;
        const k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
        to([0, 1].map((j) => k[0] * p0[j] + k[1] * p1[j] + k[2] * p2[j] + k[3] * p3[j]) as Vec2);
      }
    } else if (cmd === "Q") {
      const [p0, p1, p2]: Vec2[] = [at, [num(), num()], [num(), num()]];
      for (let s = 1; s <= CURVE_STEPS; s++) {
        const t = s / CURVE_STEPS;
        const u = 1 - t;
        to([0, 1].map((j) => u * u * p0[j] + 2 * u * t * p1[j] + t * t * p2[j]) as Vec2);
      }
    } else if (cmd === "A") {
      const [rx, ry, turn, large, sweep, x, y] = [num(), num(), num(), num(), num(), num(), num()];
      arc(at, rx, ry, turn, !!large, !!sweep, [x, y]).forEach(to);
    } else {
      i++; // Not one of ours: skip it rather than hang.
    }
  }
  return runs;
}

/** An elliptical arc as points after `from`, ending on `end` (SVG's own endpoint-to-centre recipe). */
function arc(from: Vec2, rx: number, ry: number, turnDeg: number, large: boolean, sweep: boolean, end: Vec2): Vec2[] {
  rx = Math.abs(rx);
  ry = Math.abs(ry);
  if (!rx || !ry || (from[0] === end[0] && from[1] === end[1])) return [end];
  const phi = (turnDeg * Math.PI) / 180;
  const [cos, sin] = [Math.cos(phi), Math.sin(phi)];
  const dx = (from[0] - end[0]) / 2;
  const dy = (from[1] - end[1]) / 2;
  const x1 = cos * dx + sin * dy;
  const y1 = -sin * dx + cos * dy;
  const grow = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (grow > 1) {
    rx *= Math.sqrt(grow);
    ry *= Math.sqrt(grow);
  }
  const num = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const den = rx * rx * y1 * y1 + ry * ry * x1 * x1;
  const f = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, num / den));
  const cx1 = (f * rx * y1) / ry;
  const cy1 = (-f * ry * x1) / rx;
  const cx = cos * cx1 - sin * cy1 + (from[0] + end[0]) / 2;
  const cy = sin * cx1 + cos * cy1 + (from[1] + end[1]) / 2;
  const angle = (ux: number, uy: number) => Math.atan2(uy, ux);
  const a0 = angle((x1 - cx1) / rx, (y1 - cy1) / ry);
  let da = angle((-x1 - cx1) / rx, (-y1 - cy1) / ry) - a0;
  if (sweep && da < 0) da += 2 * Math.PI;
  if (!sweep && da > 0) da -= 2 * Math.PI;
  const steps = Math.max(2, Math.ceil((Math.abs(da) / (2 * Math.PI)) * ARC_STEPS));
  const out: Vec2[] = [];
  for (let s = 1; s < steps; s++) {
    const a = a0 + (da * s) / steps;
    const [ex, ey] = [rx * Math.cos(a), ry * Math.sin(a)];
    out.push([cos * ex - sin * ey + cx, sin * ex + cos * ey + cy]);
  }
  out.push(end);
  return out;
}
