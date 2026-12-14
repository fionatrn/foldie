/**
 * foldie's own cursors, so they look the same on every computer: white with a graphite outline
 * (the ink of the page's text), arrow heads in blush. The plain arrow stays the system's own.
 *
 * Each is drawn on a 32 unit square, shown 24 px square (the size of the system's own), from a few parts: strokes (round-ended lines), and blobs and heads
 * (polygons rounded by `r`). Every part is drawn first a little fatter in graphite, then all of them
 * in white, so parts that touch merge into one shape with one outline, and fingers side by side keep
 * a fine line between them.
 */

type Pt = readonly [number, number];
type Part =
  | { kind: "stroke"; pts: Pt[]; w: number }
  | { kind: "blob" | "head"; pts: Pt[]; r: number }
  | { kind: "ring"; at: Pt; radius: number; w: number };

const GRAPHITE = "#3A3836";
const WHITE = "#FFFFFF";
const BLUSH = "#F4B6C4";
/** How far the graphite outline reaches past the white: about a pixel once shown. */
const OUTLINE = 1.3;
/** Width of a shaft (arrows, the text beam, the cross). */
const SHAFT = 2;
/** Width of a finger. */
const FINGER = 3.6;

const stroke = (pts: Pt[], w: number): Part => ({ kind: "stroke", pts, w });
const blob = (pts: Pt[], r: number): Part => ({ kind: "blob", pts, r });

/** An arrow head: a rounded triangle with its tip at `tip`, pointing along the unit vector `dir`. */
function head(tip: Pt, dir: Pt, length = 5, halfWidth = 3.3): Part {
  const [bx, by] = [tip[0] - dir[0] * length, tip[1] - dir[1] * length];
  const [nx, ny] = [-dir[1] * halfWidth, dir[0] * halfWidth];
  return { kind: "head", pts: [tip, [bx + nx, by + ny], [bx - nx, by - ny]], r: 0.4 };
}

/** The palm all the drawn hands share: the same rounded bottom, only its top and left edge move. */
const palm = (left: number, top: number) =>
  blob([[left, top], [23, top], [23, 21.4], [20, 25.6], [15, 25.6], [12.6, 21.8]], 2.6);

/** A curved arrow with a head at each end, along the top of a circle: it turns either way. */
function turnArrow(): Part[] {
  const [cx, cy, radius] = [16, 27, 15];
  const [a0, a1] = [(212 * Math.PI) / 180, (328 * Math.PI) / 180];
  const at = (a: number): Pt => [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
  const arc = Array.from({ length: 17 }, (_, i) => at(a0 + ((a1 - a0) * (i + 4)) / 24));
  const along = (a: number, sign: number): Pt => [-Math.sin(a) * sign, Math.cos(a) * sign];
  return [stroke(arc, SHAFT), head(at(a0), along(a0, -1), 4.6, 3.1), head(at(a1), along(a1, 1), 4.6, 3.1)];
}

const SIZE_ARROW: Part[] = [stroke([[9, 16], [23, 16]], SHAFT), head([3, 16], [-1, 0]), head([29, 16], [1, 0])];

const n = (v: number) => String(Math.round(v * 100) / 100);
const points = (pts: Pt[]) => pts.map(([x, y]) => `${n(x)},${n(y)}`).join(" ");

/** The SVG elements of `parts`, outlined (`grow` > 0) or filled. */
function layer(parts: Part[], grow: number, fill: (p: Part) => string): string {
  return parts
    .map((p) => {
      const c = fill(p);
      if (p.kind === "stroke")
        return `<polyline points="${points(p.pts)}" fill="none" stroke="${c}" stroke-width="${n(p.w + 2 * grow)}" stroke-linecap="round" stroke-linejoin="round"/>`;
      if (p.kind === "ring") return `<circle cx="${p.at[0]}" cy="${p.at[1]}" r="${p.radius}" fill="none" stroke="${c}" stroke-width="${n(p.w + 2 * grow)}"/>`;
      return `<polygon points="${points(p.pts)}" fill="${c}" stroke="${c}" stroke-width="${n(2 * (p.r + grow))}" stroke-linejoin="round"/>`;
    })
    .join("");
}

const draw = (parts: Part[]) => layer(parts, OUTLINE, () => GRAPHITE) + layer(parts, 0, (p) => (p.kind === "head" ? BLUSH : WHITE));

/** The closed hand, drawn by Fiona: four knuckles, the thumb folded along the left, fine lines tapering down from the notches. */
const CLOSED_HAND = [
  `<path d="M10.5 13.5C8.5 14.2 7.5 15.8 8.2 18.2L9.2 21.5C9.8 23.2 11.2 24.4 12.2 25.3C12.6 25.7 12.9 26.3 13.1 26.8C13.4 27.4 13.8 27.6 14.4 27.6L20 27.6C20.6 27.6 21 27.4 21.3 26.8C21.5 26.3 21.8 25.7 22.3 25.2C23.8 23.8 25 21.5 25.3 18.5L25.6 13.5C25.7 11.5 24.2 10.3 22.7 10.7C22.4 10.8 22.1 11 21.9 11.2C21.7 9.4 20.2 8.4 18.6 8.8C18.2 8.9 17.9 9.1 17.6 9.4C17.2 7.8 15.5 7.2 14 7.8C13.5 8 13.1 8.4 12.9 8.9C11.4 8.3 9.8 9.2 9.7 11L9.7 13.8Z" fill="${WHITE}"/>`,
  `<path d="M10.2 13.6L9.8 11.2C9.6 9.3 11.4 8.2 13 8.9C13.4 7.5 15.4 7 16.8 8C17.2 8.3 17.5 8.7 17.7 9.2C18.5 8.3 20.4 8.3 21.3 9.4C21.7 9.9 21.9 10.5 21.9 11.1C22.8 10.3 24.6 10.5 25.2 11.8C25.5 12.4 25.6 13.2 25.5 14.2L25.2 18.5C24.9 21.4 23.8 23.7 22.3 25.1C21.8 25.7 21.5 26.3 21.3 26.8C21 27.4 20.6 27.6 20 27.6L14.4 27.6C13.8 27.6 13.4 27.4 13.1 26.8C12.9 26.3 12.6 25.7 12.2 25.2C11.1 24.3 9.8 23.1 9.2 21.4L8.2 18.1C7.5 15.8 8.6 14.1 10.8 13.4" fill="none" stroke="${GRAPHITE}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>`,
  `<path d="M12.28 8.8Q12.93 11.2 13.65 13.6Q13.67 11.1 13.62 8.6ZM17.03 9.05Q17.5 11.28 18.05 13.5Q18.25 11.22 18.37 8.95ZM21.23 10.93Q21.59 12.51 22.02 14.1Q22.33 12.49 22.57 10.87ZM10.18 13.58Q10.43 15.69 10.75 17.8Q11.17 15.71 11.52 13.62Z" fill="${GRAPHITE}"/>`,
].join("");

/** How big a cursor shows, in CSS pixels. */
const SIZE = 24;

/**
 * A CSS cursor value: the drawing `body`, pointing at (x, y) of its 32 unit square, the system's
 * `fallback` where it can't be drawn.
 */
function cursor(body: string, x: number, y: number, fallback: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 32 32">${body}</svg>`;
  const scale = SIZE / 32;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") ${Math.round(x * scale)} ${Math.round(y * scale)}, ${fallback}`;
}

export const CURSORS = {
  /** The plain arrow, everywhere nothing else is asked for. */
  default: cursor(
    draw([blob([[6.2, 4.2], [6.2, 24.6], [10.8, 20.6], [14, 27.4], [16.9, 26.1], [13.8, 19.6], [19.8, 19.6]], 0.5)]),
    5, 3, "default",
  ),
  /** Something to click. */
  pointer: cursor(
    draw([
      palm(14.2, 17.5),
      stroke([[13.6, 19], [13.6, 4.8]], FINGER),
      stroke([[17.3, 17], [17.3, 13.4]], FINGER),
      stroke([[20.8, 17.5], [20.8, 14]], FINGER),
      stroke([[23.8, 19], [23.8, 15.8]], FINGER),
      stroke([[13.8, 24.2], [6.9, 17.2]], FINGER),
    ]),
    13, 3, "pointer",
  ),
  /** Something to take hold of and drag: the open hand. */
  grab: cursor(
    draw([
      palm(13.4, 17),
      stroke([[12.6, 17], [11.6, 7.5]], FINGER),
      stroke([[16.3, 16], [16.3, 5.2]], FINGER),
      stroke([[20, 16], [20.6, 6.8]], FINGER),
      stroke([[23.8, 17.5], [24.8, 10.6]], FINGER),
      stroke([[13.2, 23.6], [6.8, 16.6]], FINGER),
    ]),
    16, 16, "grab",
  ),
  /** Holding on while dragging: the closed hand. */
  grabbing: cursor(CLOSED_HAND, 16, 18, "grabbing"),
  /** Moving something anywhere: arrows four ways. */
  move: cursor(
    draw([
      stroke([[16, 8], [16, 24]], SHAFT),
      stroke([[8, 16], [24, 16]], SHAFT),
      head([16, 2.5], [0, -1]),
      head([16, 29.5], [0, 1]),
      head([2.5, 16], [-1, 0]),
      head([29.5, 16], [1, 0]),
    ]),
    16, 16, "move",
  ),
  /** Text to click into: a beam with curled ends. */
  text: cursor(
    draw([
      stroke([[16, 7], [16, 25]], SHAFT),
      stroke([[11.5, 6], [14, 6], [16, 7.5], [18, 6], [20.5, 6]], SHAFT * 0.85),
      stroke([[11.5, 26], [14, 26], [16, 24.5], [18, 26], [20.5, 26]], SHAFT * 0.85),
    ]),
    16, 16, "text",
  ),
  /** Turning something. */
  turn: cursor(draw(turnArrow()), 16, 16, "alias"),
  /** Something that can't be done. */
  notAllowed: cursor(draw([{ kind: "ring", at: [16, 16], radius: 10, w: 2.2 }, stroke([[9, 9], [23, 23]], 2.2)]), 16, 16, "not-allowed"),
  /** Picking an exact spot. */
  crosshair: cursor(draw([stroke([[16, 4], [16, 28]], SHAFT), stroke([[4, 16], [28, 16]], SHAFT)]), 16, 16, "crosshair"),
};


/** The system's sizing arrows, an eighth of a turn apart: across, down-right, down, down-left. */
const RESIZE_KEYWORDS = ["ew-resize", "nwse-resize", "ns-resize", "nesw-resize"] as const;

/**
 * The cursor for sizing along a line turned `deg` (clockwise on screen) from across: the two-headed
 * arrow turned just as far, falling back to the nearest of the system's own.
 */
export function resizeCursor(deg: number): string {
  const turn = ((Math.round(deg) % 180) + 180) % 180;
  const fallback = RESIZE_KEYWORDS[Math.round(turn / 45) % 4];
  return cursor(`<g transform="rotate(${turn} 16 16)">${draw(SIZE_ARROW)}</g>`, 16, 16, fallback);
}

/** The cursors as CSS variables (`--cursor-pointer`, `--cursor-ew-resize`, …) for the page's styles to use. */
export function cursorVariables(): string {
  const named: [string, string][] = [
    ...Object.entries(CURSORS).map(([name, value]): [string, string] => [name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), value]),
    ...RESIZE_KEYWORDS.map((name, i): [string, string] => [name, resizeCursor(i * 45)]),
  ];
  return `:root{${named.map(([name, value]) => `--cursor-${name}:${value};`).join("")}}`;
}

/** A pipette, tip at the bottom left: the cap, the collar and the tube. Shared with its button's icon. */
export const PIPETTE_PATHS = ["M12.2 7.2 15.7 3.7a1.84 1.84 0 0 1 2.6 2.6L14.8 9.8", "M11.45 6.95l3.6 3.6", "M12.1 8.1 5.1 15.1 3.5 18.5 6.9 16.9 13.9 9.9"];
const PIPETTE = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 22 22" fill="none" stroke-linecap="round" stroke-linejoin="round">${PIPETTE_PATHS.map((d) => `<path d="${d}" stroke="#000000" stroke-width="3.5"/>`).join("")}${PIPETTE_PATHS.map((d) => `<path d="${d}" stroke="#FFFFFF" stroke-width="1.6"/>`).join("")}</svg>`;
/** The cursor while the pipette is out: picking at its tip. */
export const PIPETTE_CURSOR = `url("data:image/svg+xml,${encodeURIComponent(PIPETTE)}") 4 20, crosshair`;
