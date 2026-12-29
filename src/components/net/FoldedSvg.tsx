"use client";

import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { BLANK_FACE, patternColours, shapeLine, type Design, type FaceDesign, type FaceElement, type ShapeElement } from "@/lib/design";
import { depthOrder } from "@/lib/depthOrder";
import { layersAround, pickAt } from "@/lib/elements";
import { inView, stood } from "@/lib/pieces";
import { flattenPath } from "@/lib/flatten";
import { REST_PITCH, REST_YAW, apply, artFrame, camera, foldTransforms, mul, type Mat, type NetTemplate, type Vec2, type Vec3 } from "@/lib/net";
import { LINE } from "@/lib/line";
import { shapedPages } from "@/lib/edges";
import { isFlap, liftLayers, withFlaps } from "@/lib/flaps";
import { liftLocked, moonSides, withMoons } from "@/lib/moons";
import { withWallGaps } from "@/lib/walls";
import { inside as within, LINE_STYLE } from "@/lib/lines";
import { cm } from "@/lib/paper";
import { windowOutline, windowPath } from "@/lib/windows";
import { mergedPattern, moveMark } from "@/lib/patterns";
import { EYE_DISTANCE, perspective, type Mat3 } from "@/lib/perspective";
import { shapeOf } from "@/lib/shapes";
import { FaceArt, inkLinesOf, pageInk, PatternMark, type InkLine } from "./FaceArt";
import { cssBox, cssPoint } from "@/lib/zoom";

type Props = {
  net: NetTemplate;
  design: Design;
  idPrefix: string;
  progress?: number;
  yaw?: number;
  pitch?: number;
  selected?: string | null;
  /** A side clicked, with the text or sticker on it the click landed on, if any. */
  onSelect?: (faceId: string, elementId?: string) => void;
  /** A camera matrix (see `camera`) to draw with instead of yaw and pitch. */
  view?: Mat;
  /** What to show: this world point in the middle, `half` mm each way. Left out, the whole shape. */
  frame?: Framing;
  /** Fitted to its outline as seen: as big as the picture takes and in its middle. For a still picture: turned, it would zoom. */
  fit?: boolean;
  className?: string;
  /** Screen width of the lines (a CSS length), when not LINE: see `smallLine`. */
  line?: string;
  /** The colour of a side's inside, where it is not the usual pale grey. */
  backs?: Record<string, string>;
  /** Width, depth and height drawn along the folded shape, in cm at this print scale. */
  measure?: number;
};

export type Framing = { centre: Vec3; half: number };

const LIGHT: Vec3 = (() => {
  const v: Vec3 = [0.35, 0.65, 0.75];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();

/** Centre and radius of the smallest sphere around the centroid that holds every corner. */
function boundingSphere(net: NetTemplate, transforms: ReturnType<typeof foldTransforms>) {
  const world: Vec3[] = [];
  for (const f of net.faces) for (const p of f.points) world.push(apply(transforms.get(f.id)!, [p[0], p[1], 0]));
  const mid: Vec3 = [0, 1, 2].map((i) => world.reduce((s, p) => s + p[i], 0) / world.length) as Vec3;
  const radius = Math.max(...world.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2])));
  return { mid, radius };
}

/** The whole shape, folded as far as `progress`, centred and with a little room around it. */
export function wholeShape(net: NetTemplate, progress: number): Framing {
  const shown = inView(net, progress);
  const { mid, radius } = boundingSphere(shown, stood(shown, progress));
  return { centre: mid, half: radius * 1.08 };
}

/** The biggest a page's picture is drawn before the browser stretches it, in px each way. */
const MAX_ART_PX = 3000;
/** The most perspective grows anything of the folded shape: what is nearest the eye, a radius in front of the middle. */
const NEAREST = EYE_DISTANCE / (EYE_DISTANCE - 1);

/** a · b for 3×3 matrices, row by row. */
const mul3 = (a: Mat3, b: Mat3): Mat3 =>
  [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c])) as Mat3;

/**
 * `v` rounded far below what shows. Node and browsers may differ in the last digit of a sine: left as it is, a shape drawn on
 * the server would not match the one in the browser (a hydration error).
 */
const steady = (v: number) => Math.round(v * 1e10) / 1e10;

/** Where a 3×3 map takes a point. */
const through = (h: Mat3, [x, y]: Vec2): Vec2 => {
  const w = h[6] * x + h[7] * y + h[8];
  return [steady((h[0] * x + h[1] * y + h[2]) / w), steady((h[3] * x + h[4] * y + h[5]) / w)];
};

/** A point turned by `deg` (as SVG's rotate) and moved by (x, y). */
const place = ([px, py]: Vec2, x: number, y: number, deg: number): Vec2 => {
  const a = (deg * Math.PI) / 180;
  return [x + px * Math.cos(a) - py * Math.sin(a), y + px * Math.sin(a) + py * Math.cos(a)];
};

/** The 3×3 map that undoes `h`. */
const invert3 = (h: Mat3): Mat3 => {
  const [a, b, c, d, e, f, g, k, i] = h;
  const det = a * (e * i - f * k) - b * (d * i - f * g) + c * (d * k - e * g);
  return [e * i - f * k, c * k - b * i, b * f - c * e, f * g - d * i, a * i - c * g, c * d - a * f, d * k - e * g, b * g - a * k, a * e - b * d].map(
    (v) => v / det,
  ) as Mat3;
};

/** A 3×3 map of the flat page as a CSS matrix3d (column by column), the page staying at depth 0. */
const matrix3d = (h: Mat3) =>
  `matrix3d(${[h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, h[8]].map(steady).join(",")})`;

/** The size of an element's content box, kept up to date. */
function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Vec2 | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = cssBox(el);
      setSize(r.width > 0 && r.height > 0 ? [r.width, r.height] : null);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    // The browser paints right after the observer: drawn later, the pictures (placed in px) would
    // show a frame or more off the outlines (which follow the stage on their own).
    const ro = new ResizeObserver(() => flushSync(measure));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * The net folded up (fully or part way) and drawn in perspective. Each side is a layer of its own
 * (a side another goes through, a layer for each part), far ones first: its picture is laid on with a true perspective map, so photos and text stay
 * straight however the shape is turned, and its edge, shade and click area are drawn over it.
 */
export function FoldedSvg({
  net: flat,
  design,
  idPrefix,
  progress = 1,
  yaw = flat.yaw ?? REST_YAW,
  pitch = flat.pitch ?? REST_PITCH,
  selected,
  onSelect,
  view,
  frame,
  fit,
  className,
  line: width,
  backs,
  measure,
}: Props) {
  // Tuck, dust and lock flaps and double walls fold in as sides of their own.
  // A wall folded back stands a card's thickness off the one before it, so the double wall shows.
  // Pieces that would only lie loose about the folded shape are left out once it folds.
  // A half-moon that locks is a side of its own too, coming up through its slit.
  const net = withWallGaps(withFlaps(withMoons(inView(flat, progress))));
  const moons = moonSides(net);
  /** A side's design: a flap or rim is printed in its page's colour and pattern, and nothing more. */
  const ownerOf = (id: string) => (isFlap(id) ? id.slice(0, id.indexOf("~")) : id);
  const designOf = (id: string) => {
    const own = design[ownerOf(id)] ?? BLANK_FACE;
    return isFlap(id) ? { ...BLANK_FACE, fill: own.fill, pattern: own.pattern, inks: own.inks, patternTurn: own.patternTurn } : own;
  };
  const transforms = liftLayers(net, liftLocked(net, stood(net, progress), progress), progress);
  const cam = view ?? camera(yaw, pitch);

  // Centre on the folded object, sized by its bounding sphere so rotating never zooms.
  const { mid, radius } = boundingSphere(net, transforms);
  const folded = progress >= 1 ? radius : boundingSphere(net, stood(net, 1)).radius;
  // Seen from a set distance in front of the shape's middle: the far end draws smaller than the near one.
  const eyeAt = perspective(apply(cam, mid), folded * EYE_DISTANCE);
  const toScreen = (p: Vec3): Vec2 => {
    const q = eyeAt.project(p);
    return [steady(q[0]), steady(-q[1])];
  };
  const centre = apply(cam, frame?.centre ?? mid);
  const shaped = shapedPages(net);
  const seen = fit ? net.faces.flatMap((f) => (shaped.get(f.id)?.outline ?? f.points).map((p) => toScreen(apply(cam, apply(transforms.get(f.id)!, [p[0], p[1], 0]))))) : null;
  const ends = seen && [0, 1].map((i) => [Math.min(...seen.map((p) => p[i])), Math.max(...seen.map((p) => p[i]))]);
  const c: Vec2 = ends ? [(ends[0][0] + ends[0][1]) / 2, (ends[1][0] + ends[1][1]) / 2] : toScreen(centre);
  // What is nearer than the middle shows bigger, so room is made for it.
  const pad = ends ? Math.max(...ends.map(([lo, hi]) => hi - lo)) / 2 : (frame?.half ?? radius * 1.08) * eyeAt.scale(centre[2]);
  const half = pad / eyeAt.scale(centre[2]);
  /** The room the folded shape would get in this framing: unfolding grows the net, not its pages. */
  const artHalf = half * (folded / radius);
  // Unfolding grows the net, so the picture zooms out. Lines shrink with it, so they
  // keep the same weight against the shape instead of looking heavier as it opens.
  const zoom = progress >= 1 ? 1 : folded / radius;
  const line = LINE * Math.max(zoom, 0.5);

  const [stage, size] = useSize();
  const box = pad * 2;
  // Drawing units → px, as the outline layers' viewBox is fitted into the stage (centred, whole).
  const [w, h] = size ?? [box, box];
  const k = Math.min(w, h) / box;
  const toPx: Mat3 = [k, 0, (w - box * k) / 2 - (c[0] - pad) * k, 0, k, (h - box * k) / 2 - (c[1] - pad) * k, 0, 0, 1];
  const flipY: Mat3 = [1, 0, 0, 0, -1, 0, 0, 0, 1];

  const drawn = net.faces.map((side) => {
    const m = mul(cam, transforms.get(side.id)!);
    // A half-moon is a part of its page: the page's own art shows on it, cut to its outline.
    const moonOn = moons.get(side.id);
    // So is a stretch of a bent page, but that page itself is not among the sides.
    const face = net.faces.find((f) => f.id === moonOn) ?? side.page ?? side;
    const pts = side.points.map((p) => apply(m, [p[0], p[1], 0]));
    // Normal of the printed side (+z in net space), rotation part only.
    const n: Vec3 = [m[2], m[6], m[10]];
    const middle: Vec3 = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length) as Vec3;
    const toEye = eyeAt.eye.map((v, i) => v - middle[i]);
    const front = n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] > 0.001;
    const light = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    // Its windows on screen, each a ring of points: holes in the side.
    const onScreen = (ps: Vec2[]) => ps.map((p) => toScreen(apply(m, [p[0], p[1], 0])));
    const holes = (net.windows ?? []).filter((w) => w.face === side.id).map((w) => ({ id: w.id, screen: onScreen(windowOutline(w)) }));
    // And where a half-moon is cut in it: that part is a side of its own.
    for (const f of net.faces) if (moons.get(f.id) === side.id) holes.push({ id: f.id, screen: onScreen(f.points) });
    // Its lines inside, on screen: slits, perforations and half cuts.
    const slits = (net.locks ?? []).filter((s) => !s.width).map((s, i) => ({ ...s, id: `slit-${i}`, kind: "slit" as const }));
    const inner = [...(net.lines ?? []), ...slits].filter((l) => l.face === side.id).map((l) => ({ id: l.id, kind: l.kind, a: toScreen(apply(m, [l.a[0], l.a[1], 0])), b: toScreen(apply(m, [l.b[0], l.b[1], 0])) }));
    // Its outline as cut, where its edges are shaped: notches and rounded corners left open.
    const partOfPage = moonOn || side.page;
    const cut = partOfPage ? undefined : shaped.get(side.id)?.outline;
    const outline = partOfPage ? onScreen(side.points) : cut && onScreen(cut);
    const world = cut ? cut.map((p) => apply(m, [p[0], p[1], 0])) : pts;
    return { sideId: side.id, face, m, world, screen: pts.map(toScreen), front, light, holes, inner, outline };
  });
  // A side another goes through is drawn in parts, each in front of what it covers.
  const { pieces, crossings } = depthOrder(
    drawn.map((d) => d.world),
    eyeAt.eye,
    toScreen,
  );
  // Far sides behind near ones by z-index, the layers staying where they are in the page: a layer
  // moved there is drawn afresh by the browser, its lines showing thicker or thinner for a moment.
  // So each side's first part keeps the side's own key, and its parts after it follow.
  const layers = pieces
    .map((piece, k) => ({
      piece,
      k,
      d: drawn[piece.side],
      first: piece.clip === null,
      // Which part of its side, counted from the first: ids and keys that stay put as the shape turns.
      id: piece.clip ? `${drawn[piece.side].sideId}~part${pieces.slice(0, k).filter((p) => p.side === piece.side).length}` : drawn[piece.side].sideId,
    }))
    .sort((a, b) => Number(b.first) - Number(a.first) || a.piece.side - b.piece.side || a.k - b.k);
  const toPxPoint = (p: Vec2) => through(toPx, p);
  const ring = (r: Vec2[]) => r.map((p, i) => `${i ? "L" : "M"}${toPxPoint(p).map((v) => v.toFixed(2)).join(" ")}`).join("") + "Z";
  /** The part of a side to show: its regions, with its windows left open (even-odd, so a hole inside a region cuts it). */
  const clipPath = (regions: Vec2[][], holes: Vec2[][] = []) =>
    holes.length ? `path(evenodd, '${[...regions, ...holes].map(ring).join("")}')` : `path('${regions.map(ring).join("")}')`;
  /** A part's own edges, the cuts left out. */
  const outline = (screen: Vec2[], edges: boolean[]) =>
    screen.map((p, i) => (edges[i] ? `M${p.join(",")}L${screen[(i + 1) % screen.length].join(",")}` : "")).join("");

  /** Where a side's picture goes: its own svg, drawn about as big as it shows, mapped onto the screen. */
  const artPlace = (face: NetTemplate["faces"][number], m: Mat) => {
    const xs = face.points.map((p) => p[0]);
    const ys = face.points.map((p) => p[1]);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const [bw, bh] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
    // px of the picture per net unit: as many as it can cover on screen, so it stays sharp. Kept the
    // same as the shape turns and as it folds (sized for the folded shape, which shows biggest), so the
    // picture is not drawn afresh each frame with its lines flickering between widths.
    const px = Math.min((Math.min(w, h) / (artHalf * 2)) * NEAREST, MAX_ART_PX / Math.max(bw, bh, 1e-6));
    const fromArt: Mat3 = [1 / px, 0, x0, 0, 1 / px, y0, 0, 0, 1];
    const plane: Mat3 = [m[0], m[1], m[3], m[4], m[5], m[7], m[8], m[9], m[11]];
    const map = mul3(toPx, mul3(flipY, mul3(eyeAt.homography(plane), fromArt)));
    // A corner at or behind the eye cannot be drawn.
    const ahead = face.points.every(([x, y]) => map[6] * (x - x0) * px + map[7] * (y - y0) * px + map[8] > 0);
    return ahead ? { x0, y0, bw, bh, px, transform: matrix3d(map.map((v) => v / map[8]) as Mat3) } : null;
  };

  /**
   * A path in a side's upright frame, sitting at (x, y) turned `rotate`, set in perspective on the
   * screen; and how much the side is drawn bigger or smaller where it sits, the same every way.
   */
  const project = (face: NetTemplate["faces"][number], m: Mat, path: string, x: number, y: number, rotate: number) => {
    const plane: Mat3 = [m[0], m[1], m[3], m[4], m[5], m[7], m[8], m[9], m[11]];
    const map = mul3(flipY, eyeAt.homography(plane));
    const { cx, cy, rot } = artFrame(face);
    const toNet = (p: Vec2) => place(place(p, x, y, rotate), cx, cy, rot);
    const d = flattenPath(path)
      .map((r) => r.points.map((p, i) => `${i ? "L" : "M"}${through(map, toNet(p)).join(",")}`).join("") + (r.closed ? "Z" : ""))
      .join("");
    const [o, ox, oy] = [[0, 0], [1, 0], [0, 1]].map((p) => through(map, toNet(p as Vec2)));
    const grow = Math.sqrt(Math.abs((ox[0] - o[0]) * (oy[1] - o[1]) - (ox[1] - o[1]) * (oy[0] - o[0])));
    return { d, grow };
  };

  /** A page's pattern set in perspective on the screen, its lines one width all the way along. */
  const patternOn = (face: NetTemplate["faces"][number], m: Mat, design: FaceDesign) => {
    const plane: Mat3 = [m[0], m[1], m[3], m[4], m[5], m[7], m[8], m[9], m[11]];
    const map = mul3(flipY, eyeAt.homography(plane));
    const { cx, cy, rot } = artFrame(face);
    const { grow } = project(face, m, "", 0, 0, 0);
    return mergedPattern(design.pattern, face, design.patternTurn).map((mark) => ({
      mark,
      // Its marks are small or straight, so moving their points alone sets them right.
      d: moveMark(mark, (p) => through(map, place(p, cx, cy, rot))),
      width: mark.line && mark.line * grow,
    }));
  };

  /**
   * Sticker and label lines on a side, set in perspective but one width all the way along: laid
   * on with the picture, a line across the slant would show thin and one along it thick.
   */
  const linesOn = (face: NetTemplate["faces"][number], m: Mat, lines: InkLine[]) =>
    lines.map((l) => {
      const { d, grow } = project(face, m, l.d, l.x, l.y, l.rotate);
      return { d, color: l.color, width: l.width * grow, name: l.name };
    });

  /**
   * A side's art bottom up, in layers: the page and the elements on it, drawn as the side's picture,
   * broken at each shape and after each sticker's or label's line, which are set in perspective on
   * their own. Laid on with the picture, a shape's outline flickered between widths as the shape
   * folded; this way shapes and lines keep one width and still lie between the rest exactly as they
   * do on the page, whatever kind is over or under what. The page's pattern is one of them, between
   * its colour and what lies on it: no line of any kind may be in the picture (see pictureLines.test).
   */
  const layersOf = (design: FaceDesign) => {
    const layers: ({ kind: "art"; ground: boolean | "colour" | "photo"; elements: FaceElement[] } | { kind: "pattern" } | { kind: "shape"; el: ShapeElement } | { kind: "lines"; lines: InkLine[] })[] = [];
    const ink = pageInk(design);
    const { under, over } = layersAround(design);
    const between = !!design.image && under.length > 0;
    let run: FaceElement[] = [];
    if (design.pattern !== "none") layers.push({ kind: "art", ground: "colour", elements: [] }, { kind: "pattern" });
    else if (between) layers.push({ kind: "art", ground: "colour", elements: [] });
    const flush = () => {
      if (!layers.length || run.length) layers.push({ kind: "art", ground: !layers.length, elements: run });
      run = [];
    };
    const add = (el: FaceElement) => {
      if (el.kind === "shape") {
        flush();
        layers.push({ kind: "shape", el });
        return;
      }
      run.push(el);
      const lines = inkLinesOf(el, ink);
      if (lines.length) {
        flush();
        layers.push({ kind: "lines", lines });
      }
    };
    under.forEach(add);
    if (between) flush();
    // On plain paper with nothing under it, the photo is in the same picture as the paper.
    if (design.image && layers.length) layers.push({ kind: "art", ground: "photo", elements: [] });
    over.forEach(add);
    flush();
    return layers;
  };

  /** The element or photo under a click on a side: the click taken back through the perspective onto the face's upright frame. */
  const elementUnder = (face: NetTemplate["faces"][number], m: Mat, e: MouseEvent) => {
    const page = designOf(face.id);
    if ((!page.elements.length && !page.image) || !stage.current) return undefined;
    const plane: Mat3 = [m[0], m[1], m[3], m[4], m[5], m[7], m[8], m[9], m[11]];
    const [x, y] = through(invert3(mul3(toPx, mul3(flipY, eyeAt.homography(plane)))), cssPoint(stage.current, e));
    const { cx, cy, rot, w, h } = artFrame(face);
    // Its texts, stickers and shapes, or its photo: what shows there.
    return pickAt(page, { w, h }, place([x - cx, y - cy], 0, 0, -rot)) ?? undefined;
  };

  /** Drawing units per px, so the measures keep one size on screen. */
  const u = 1 / k;
  const dims = (measure != null && progress >= 0.98 ? measureLines(net, transforms, cam, toScreen, measure) : [])
    // An edge seen end on has no length to show.
    .filter((d) => Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) > 48 * u);

  return (
    <div className={className}>
      <div ref={stage} className="relative isolate size-full">
        {layers.map(({ piece, k, id, d: { sideId, face, m, screen, front, light, holes, inner, outline: shape } }) => {
          const poly = screen.map((p) => p.join(",")).join(" ");
          const art = front ? artPlace(face, m) : null;
          const whole = piece.edges.every(Boolean);
          const faded = selected && selected !== ownerOf(face.id);
          // A window's outline goes with the last part it is cut in, so no other part covers half of it; a side's lines with its first.
          const partOf = (hole: Vec2[]) => {
            const last = pieces.findLastIndex((p) => p.side === piece.side && hole.some((q) => within(q, p.screen)));
            return last < 0 ? pieces.findIndex((p) => p.side === piece.side) : last;
          };
          const firstPart = pieces.findIndex((p) => p.side === piece.side) === k;
          // The part of the side, and within it the side as cut: its shaped outline, its windows left open.
          const part = piece.clip ? clipPath(piece.clip) : null;
          const cut = holes.length || shape ? clipPath([shape ?? screen], holes.map((hh) => hh.screen)) : null;
          return (
            <div
              key={id}
              data-side={sideId}
              className="pointer-events-none absolute inset-0"
              style={{ zIndex: k + 1 }}
            >
              <div className="absolute inset-0" style={part ? { clipPath: part } : undefined}>
                <div className="absolute inset-0" style={cut ? { clipPath: cut } : undefined}>
                  {art && (
                    // Until the stage is measured (on the server, before the page wakes) the pictures' px are a guess.
                    <div className="contents" style={size ? undefined : { visibility: "hidden" }}>
                    {layersOf(designOf(face.id)).map((layer, i) => {
                      if (layer.kind === "art")
                        return (
                          <svg
                            key={i}
                            aria-hidden
                            viewBox={`${art.x0} ${art.y0} ${art.bw} ${art.bh}`}
                            width={art.bw * art.px}
                            height={art.bh * art.px}
                            overflow="visible"
                            className="absolute top-0 left-0 origin-top-left will-change-transform"
                            style={{ transform: art.transform }}
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <FaceArt
                              face={face}
                              design={{ ...designOf(face.id), elements: layer.elements }}
                              clipId={`${idPrefix}-${id}-${i}`}
                              lines={false}
                              ground={layer.ground}
                              holes={net.windows?.filter((w) => w.face === face.id).map(windowPath)}
                            />
                          </svg>
                        );
                      if (layer.kind === "pattern")
                        return (
                          <svg
                            key={i}
                            aria-hidden
                            viewBox={`${c[0] - pad} ${c[1] - pad} ${box} ${box}`}
                            overflow="visible"
                            className="absolute inset-0 size-full"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <clipPath id={`${idPrefix}-${id}-${i}`}>
                              <polygon points={poly} />
                            </clipPath>
                            <g clipPath={`url(#${idPrefix}-${id}-${i})`}>
                              {patternOn(face, m, designOf(face.id)).map((p, j) => (
                                <PatternMark key={j} mark={p.mark} d={p.d} colours={patternColours(designOf(face.id)).map((c) => c.css)} width={p.width} />
                              ))}
                            </g>
                          </svg>
                        );
                      if (layer.kind === "lines")
                        return (
                          <svg
                            key={i}
                            aria-hidden
                            viewBox={`${c[0] - pad} ${c[1] - pad} ${box} ${box}`}
                            overflow="visible"
                            className="absolute inset-0 size-full"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <clipPath id={`${idPrefix}-${id}-${i}`}>
                              <polygon points={poly} />
                            </clipPath>
                            <g clipPath={`url(#${idPrefix}-${id}-${i})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
                              {linesOn(face, m, layer.lines).map((l, j) => (
                                <path key={j} data-ink={l.name} d={l.d} stroke={l.color} strokeWidth={l.width} />
                              ))}
                            </g>
                          </svg>
                        );
                      const { el } = layer;
                      const { d, grow } = project(face, m, shapeOf(el.shape).path(el.w, el.h, el.radius), el.x, el.y, el.rotate);
                      const ink = pageInk(designOf(face.id));
                      const width = shapeLine(el) * grow;
                      return (
                        <svg
                          key={i}
                          aria-hidden
                          viewBox={`${c[0] - pad} ${c[1] - pad} ${box} ${box}`}
                          overflow="visible"
                          className="absolute inset-0 size-full"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <clipPath id={`${idPrefix}-${id}-${i}`}>
                            <polygon points={poly} />
                          </clipPath>
                          {(el.filled || width > 0) && (
                            <path
                              data-shape={el.shape}
                              d={d}
                              clipPath={`url(#${idPrefix}-${id}-${i})`}
                              fill={el.filled ? (el.fill ?? ink) : "none"}
                              stroke={width ? (el.color ?? ink) : undefined}
                              strokeWidth={width || undefined}
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          )}
                        </svg>
                      );
                    })}
                    </div>
                  )}
                  <svg
                    viewBox={`${c[0] - pad} ${c[1] - pad} ${box} ${box}`}
                    overflow="visible"
                    className="absolute inset-0 size-full"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <g
                      onClick={onSelect ? (e) => onSelect(ownerOf(face.id), front ? elementUnder(face, m, e) : undefined) : undefined}
                      className={onSelect ? "pointer-events-auto cursor-pointer" : undefined}
                    >
                      {!front && <polygon points={poly} fill={backs?.[face.id] ?? "#F3F1EE"} />}
                      <polygon points={poly} fill="#3A3836" fillOpacity={steady((1 - light) * (front ? 0.26 : 0.16))} />
                      {/* The page being worked on stays clear; the rest fades back. */}
                      <polygon
                        points={poly}
                        fill="#F8F4EF"
                        className="pointer-events-none transition-opacity duration-200"
                        opacity={faded ? 0.55 : 0}
                      />
                    </g>
                  </svg>
                </div>
              </div>
              <svg
                aria-hidden
                viewBox={`${c[0] - pad} ${c[1] - pad} ${box} ${box}`}
                overflow="visible"
                className="absolute inset-0 size-full"
                xmlns="http://www.w3.org/2000/svg"
              >
                <g
                  fill="none"
                  stroke="#3A3836"
                  strokeWidth={line}
                  style={width ? { strokeWidth: width } : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  className="transition-opacity duration-200"
                  opacity={faded ? 0.45 : 1}
                >
                  {whole && shape ? (
                    <polygon data-outline points={shape.map((p) => p.join(",")).join(" ")} vectorEffect="non-scaling-stroke" />
                  ) : whole ? (
                    <polygon points={piece.screen.map((p) => p.join(",")).join(" ")} vectorEffect="non-scaling-stroke" />
                  ) : (
                    <path d={outline(piece.screen, piece.edges)} vectorEffect="non-scaling-stroke" />
                  )}
                  {holes
                    .filter((hh) => partOf(hh.screen) === k)
                    .map((hh) => <polygon key={hh.id} data-window={hh.id} points={hh.screen.map((p) => p.join(",")).join(" ")} vectorEffect="non-scaling-stroke" />)}
                  {firstPart &&
                    inner.map((l) => (
                      <line
                        key={l.id}
                        data-line={l.id}
                        x1={l.a[0]}
                        y1={l.a[1]}
                        x2={l.b[0]}
                        y2={l.b[1]}
                        strokeDasharray={LINE_STYLE[l.kind].screen ?? undefined}
                        vectorEffect="non-scaling-stroke"
                      />
                    ))}
                  {crossings
                    .filter((x) => x.layer === k)
                    .map((x, i) => (
                      <line key={i} x1={x.a[0]} y1={x.a[1]} x2={x.b[0]} y2={x.b[1]} vectorEffect="non-scaling-stroke" />
                    ))}
                </g>
              </svg>
            </div>
          );
        })}
        {dims.length > 0 && (
          <svg
            aria-hidden
            data-measures
            viewBox={`${c[0] - pad} ${c[1] - pad} ${box} ${box}`}
            overflow="visible"
            className="pointer-events-none absolute inset-0 size-full"
            style={{ zIndex: pieces.length + 1 }}
            xmlns="http://www.w3.org/2000/svg"
          >
            {dims.map((d) => {
              const [ox, oy] = [d.out[0] * 14 * u, d.out[1] * 14 * u];
              const [a, b] = [d.a, d.b].map((p) => [p[0] + ox, p[1] + oy]);
              const [lx, ly] = [(a[0] + b[0]) / 2 + d.out[0] * 16 * u, (a[1] + b[1]) / 2 + d.out[1] * 16 * u];
              const label = `${d.text} cm`;
              const lw = (label.length * 9 + 14) * u;
              return (
                <g key={d.axis} data-axis={d.axis}>
                  <line x1={d.a[0]} y1={d.a[1]} x2={a[0]} y2={a[1]} stroke="#6A83A3" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                  <line x1={d.b[0]} y1={d.b[1]} x2={b[0]} y2={b[1]} stroke="#6A83A3" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#6A83A3" strokeWidth={1.6} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
                  <rect x={lx - lw / 2} y={ly - 12 * u} width={lw} height={24 * u} rx={12 * u} fill="#FFFFFF" stroke="#6A83A3" strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
                  <text x={lx} y={ly} textAnchor="middle" dominantBaseline="central" fontSize={15 * u} fill="#3A3836" className="tabular-nums">
                    {label}
                  </text>
                </g>
              );
            })}
          </svg>
        )}
      </div>
    </div>
  );
}

/**
 * The three outer measures of the folded shape (its box's width, depth and height), each drawn
 * along the box edge that shows most on the outside of the picture, lowest first, so the lines
 * stand clear of the shape. A bent piece hanging out of it, or what shows beside it, is not measured. `out` is the screen direction (unit) to push the line and label off it.
 */
function measureLines(net: NetTemplate, transforms: Map<string, Mat>, cam: Mat, toScreen: (p: Vec3) => Vec2, scale: number) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const f of net.faces.filter((f) => !f.page && !f.aside && !isFlap(f.id)))
    for (const [x, y] of f.points) {
      const p = apply(transforms.get(f.id)!, [x, y, 0]);
      for (let i = 0; i < 3; i++) {
        lo[i] = Math.min(lo[i], p[i]);
        hi[i] = Math.max(hi[i], p[i]);
      }
    }
  const corner = (bits: number[]): Vec2 => toScreen(apply(cam, bits.map((b, i) => (b ? hi[i] : lo[i])) as Vec3));
  const corners = [0, 1].flatMap((x) => [0, 1].flatMap((y) => [0, 1].map((z) => corner([x, y, z]))));
  const mid: Vec2 = [corners.reduce((s, p) => s + p[0], 0) / 8, corners.reduce((s, p) => s + p[1], 0) / 8];
  return (["width", "depth", "height"] as const).flatMap((axis, i) => {
    const size = hi[i] - lo[i];
    if (size < 1e-6) return [];
    const j = (i + 1) % 3;
    const options = [0, 1].flatMap((bj) =>
      [0, 1].map((bk) => {
        const bits = (end: number) => [0, 1, 2].map((n) => (n === i ? end : n === j ? bj : bk));
        const [a, b] = [corner(bits(0)), corner(bits(1))];
        const m: Vec2 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        // Off the middle of the picture, and a little more for an edge lower down (screen y grows downwards).
        const score = Math.hypot(m[0] - mid[0], m[1] - mid[1]) + (m[1] - mid[1]) * 0.35;
        return { a, b, m, score };
      }),
    );
    const best = options.reduce((x, y) => (y.score > x.score ? y : x));
    // Push it off at right angles to the edge, away from the middle; along the edge it would not move.
    const [dx, dy] = [best.b[0] - best.a[0], best.b[1] - best.a[1]];
    const len = Math.hypot(dx, dy) || 1;
    let out: Vec2 = [-dy / len, dx / len];
    if (out[0] * (best.m[0] - mid[0]) + out[1] * (best.m[1] - mid[1]) < 0) out = [-out[0], -out[1]];
    return [{ axis, a: best.a, b: best.b, out, text: cm(size * scale) }];
  });
}
