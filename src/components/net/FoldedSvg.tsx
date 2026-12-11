"use client";

import { useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { BLANK_FACE, type Design } from "@/lib/design";
import { elementAt } from "@/lib/elements";
import { flattenPath } from "@/lib/flatten";
import { apply, artFrame, camera, foldTransforms, mul, type Mat, type NetTemplate, type Vec2, type Vec3 } from "@/lib/net";
import { LINE } from "@/lib/line";
import { EYE_DISTANCE, perspective, type Mat3 } from "@/lib/perspective";
import { FaceArt, inkLines } from "./FaceArt";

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
  className?: string;
  /** Screen width of the lines (a CSS length), when not LINE: see `smallLine`. */
  line?: string;
  /** The colour of a side's inside, where it is not the usual pale grey. */
  backs?: Record<string, string>;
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
  const { mid, radius } = boundingSphere(net, foldTransforms(net, progress));
  return { centre: mid, half: radius * 1.08 };
}

/** The biggest a page's picture is drawn before the browser stretches it, in px each way. */
const MAX_ART_PX = 3000;
/** The most perspective grows anything of the folded shape: what is nearest the eye, a radius in front of the middle. */
const NEAREST = EYE_DISTANCE / (EYE_DISTANCE - 1);

/** a · b for 3×3 matrices, row by row. */
const mul3 = (a: Mat3, b: Mat3): Mat3 =>
  [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c])) as Mat3;

/** Where a 3×3 map takes a point. */
const through = (h: Mat3, [x, y]: Vec2): Vec2 => {
  const w = h[6] * x + h[7] * y + h[8];
  return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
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
const matrix3d = (h: Mat3) => `matrix3d(${[h[0], h[3], 0, h[6], h[1], h[4], 0, h[7], 0, 0, 1, 0, h[2], h[5], 0, h[8]].join(",")})`;

/** The size of an element's content box, kept up to date. */
function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Vec2 | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setSize(r.width > 0 && r.height > 0 ? [r.width, r.height] : null);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * The net folded up (fully or part way) and drawn in perspective. Each side is a layer of its own,
 * far ones first: its picture is laid on with a true perspective map, so photos and text stay
 * straight however the shape is turned, and its edge, shade and click area are drawn over it.
 */
export function FoldedSvg({
  net,
  design,
  idPrefix,
  progress = 1,
  yaw = -32,
  pitch = 24,
  selected,
  onSelect,
  view,
  frame,
  className,
  line: width,
  backs,
}: Props) {
  const transforms = foldTransforms(net, progress);
  const cam = view ?? camera(yaw, pitch);

  // Centre on the folded object, sized by its bounding sphere so rotating never zooms.
  const { mid, radius } = boundingSphere(net, transforms);
  const folded = progress >= 1 ? radius : boundingSphere(net, foldTransforms(net, 1)).radius;
  // Seen from a set distance in front of the shape's middle: the far end draws smaller than the near one.
  const eyeAt = perspective(apply(cam, mid), folded * EYE_DISTANCE);
  const toScreen = (p: Vec3): Vec2 => {
    const q = eyeAt.project(p);
    return [q[0], -q[1]];
  };
  const centre = apply(cam, frame?.centre ?? mid);
  const c = toScreen(centre);
  // What is nearer than the middle shows bigger, so room is made for it.
  const half = frame?.half ?? radius * 1.08;
  const pad = half * eyeAt.scale(centre[2]);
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

  const drawn = net.faces.map((face) => {
    const m = mul(cam, transforms.get(face.id)!);
    const pts = face.points.map((p) => apply(m, [p[0], p[1], 0]));
    const depth = pts.reduce((s, p) => s + p[2], 0) / pts.length;
    // Normal of the printed side (+z in net space), rotation part only.
    const n: Vec3 = [m[2], m[6], m[10]];
    const middle: Vec3 = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length) as Vec3;
    const toEye = eyeAt.eye.map((v, i) => v - middle[i]);
    const front = n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] > 0.001;
    const light = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
    return { face, m, screen: pts.map(toScreen), depth, front, light };
  });
  // Far sides behind near ones by z-index, the layers staying where they are in the page: a layer
  // moved there is drawn afresh by the browser, its lines showing thicker or thinner for a moment.
  const behind = drawn.map((d) => d.depth).sort((a, b) => a - b);
  const layer = (depth: number) => behind.indexOf(depth) + 1;

  /** Where a side's picture goes: its own svg, drawn about as big as it shows, mapped onto the screen. */
  const artPlace = (face: NetTemplate["faces"][number], m: Mat) => {
    const xs = face.points.map((p) => p[0]);
    const ys = face.points.map((p) => p[1]);
    const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
    const [bw, bh] = [Math.max(...xs) - x0, Math.max(...ys) - y0];
    // px of the picture per net unit: as many as it can cover on screen, so it stays sharp. Kept the
    // same as the shape turns, so the picture is not drawn afresh each frame with its lines flickering.
    const px = Math.min((Math.min(w, h) / (half * 2)) * NEAREST, MAX_ART_PX / Math.max(bw, bh, 1e-6));
    const fromArt: Mat3 = [1 / px, 0, x0, 0, 1 / px, y0, 0, 0, 1];
    const plane: Mat3 = [m[0], m[1], m[3], m[4], m[5], m[7], m[8], m[9], m[11]];
    const map = mul3(toPx, mul3(flipY, mul3(eyeAt.homography(plane), fromArt)));
    // A corner at or behind the eye cannot be drawn.
    const ahead = face.points.every(([x, y]) => map[6] * (x - x0) * px + map[7] * (y - y0) * px + map[8] > 0);
    return ahead ? { x0, y0, bw, bh, px, transform: matrix3d(map.map((v) => v / map[8]) as Mat3) } : null;
  };

  /**
   * A side's sticker and label lines, set in perspective but one width all the way along: laid
   * on with the picture, a line across the slant would show thin and one along it thick.
   */
  const linesOn = (face: NetTemplate["faces"][number], m: Mat) => {
    const plane: Mat3 = [m[0], m[1], m[3], m[4], m[5], m[7], m[8], m[9], m[11]];
    const map = mul3(flipY, eyeAt.homography(plane));
    const { cx, cy, rot } = artFrame(face);
    return inkLines(design[face.id] ?? BLANK_FACE).map((l) => {
      const toNet = (p: Vec2) => place(place(p, l.x, l.y, l.rotate), cx, cy, rot);
      const d = flattenPath(l.d)
        .map((r) => r.points.map((p, i) => `${i ? "L" : "M"}${through(map, toNet(p)).join(",")}`).join("") + (r.closed ? "Z" : ""))
        .join("");
      // How much the side is drawn bigger or smaller where the sticker sits, the same every way.
      const [o, ox, oy] = [[0, 0], [1, 0], [0, 1]].map((p) => through(map, toNet(p as Vec2)));
      const grow = Math.sqrt(Math.abs((ox[0] - o[0]) * (oy[1] - o[1]) - (ox[1] - o[1]) * (oy[0] - o[0])));
      return { d, color: l.color, width: l.width * grow };
    });
  };

  /** The text or sticker under a click on a side: the click taken back through the perspective onto the face's upright frame. */
  const elementUnder = (face: NetTemplate["faces"][number], m: Mat, e: MouseEvent) => {
    const elements = (design[face.id] ?? BLANK_FACE).elements;
    const r = stage.current?.getBoundingClientRect();
    if (!elements.length || !r) return undefined;
    const plane: Mat3 = [m[0], m[1], m[3], m[4], m[5], m[7], m[8], m[9], m[11]];
    const [x, y] = through(invert3(mul3(toPx, mul3(flipY, eyeAt.homography(plane)))), [e.clientX - r.left, e.clientY - r.top]);
    const { cx, cy, rot } = artFrame(face);
    return elementAt(elements, place([x - cx, y - cy], 0, 0, -rot))?.id;
  };

  return (
    <div className={className}>
      <div ref={stage} className="relative isolate size-full">
        {drawn.map(({ face, m, screen, depth, front, light }) => {
          const poly = screen.map((p) => p.join(",")).join(" ");
          const art = front ? artPlace(face, m) : null;
          return (
            <div key={face.id} data-side={face.id} className="pointer-events-none absolute inset-0" style={{ zIndex: layer(depth) }}>
              {art && (
                <svg
                  aria-hidden
                  viewBox={`${art.x0} ${art.y0} ${art.bw} ${art.bh}`}
                  width={art.bw * art.px}
                  height={art.bh * art.px}
                  overflow="visible"
                  className="absolute top-0 left-0 origin-top-left will-change-transform"
                  style={{ transform: art.transform }}
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <FaceArt face={face} design={design[face.id] ?? BLANK_FACE} clipId={`${idPrefix}-${face.id}`} lines={false} />
                </svg>
              )}
              <svg
                viewBox={`${c[0] - pad} ${c[1] - pad} ${box} ${box}`}
                overflow="visible"
                className="absolute inset-0 size-full"
                xmlns="http://www.w3.org/2000/svg"
              >
                <g
                  onClick={onSelect ? (e) => onSelect(face.id, front ? elementUnder(face, m, e) : undefined) : undefined}
                  className={onSelect ? "pointer-events-auto cursor-pointer" : undefined}
                >
                  {!front && <polygon points={poly} fill={backs?.[face.id] ?? "#F3F1EE"} />}
                  {art && (
                    <>
                      <clipPath id={`${idPrefix}-${face.id}-lines`}>
                        <polygon points={poly} />
                      </clipPath>
                      <g clipPath={`url(#${idPrefix}-${face.id}-lines)`} fill="none" strokeLinecap="round" strokeLinejoin="round">
                        {linesOn(face, m).map((l, i) => (
                          <path key={i} d={l.d} stroke={l.color} strokeWidth={l.width} />
                        ))}
                      </g>
                    </>
                  )}
                  <polygon
                    points={poly}
                    fill="#3A3836"
                    fillOpacity={(1 - light) * (front ? 0.26 : 0.16)}
                    stroke="#3A3836"
                    strokeWidth={line}
                    style={width ? { strokeWidth: width } : undefined}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  {/* The page being worked on stays clear; the rest fades back. */}
                  <polygon
                    points={poly}
                    fill="#F8F4EF"
                    className="pointer-events-none transition-opacity duration-200"
                    opacity={selected && selected !== face.id ? 0.55 : 0}
                  />
                </g>
              </svg>
            </div>
          );
        })}
      </div>
    </div>
  );
}
