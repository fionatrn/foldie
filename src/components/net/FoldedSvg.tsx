import { BLANK_FACE, type Design } from "@/lib/design";
import { apply, camera, foldTransforms, mul, type Mat, type NetTemplate, type Vec2, type Vec3 } from "@/lib/net";
import { LINE } from "@/lib/line";
import { affineFrom, EYE_DISTANCE, grow, perspective, triangles } from "@/lib/perspective";
import { FaceArt } from "./FaceArt";

type Props = {
  net: NetTemplate;
  design: Design;
  idPrefix: string;
  progress?: number;
  yaw?: number;
  pitch?: number;
  selected?: string | null;
  onSelect?: (faceId: string) => void;
  /** A camera matrix (see `camera`) to draw with instead of yaw and pitch. */
  view?: Mat;
  /** What to show: this world point in the middle, `half` mm each way. Left out, the whole shape. */
  frame?: Framing;
  className?: string;
  /** Screen width of the lines (a CSS length), when not LINE: see `smallLine`. */
  line?: string;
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

/** The net folded up (fully or part way) and drawn in perspective. */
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
  const pad = (frame?.half ?? radius * 1.08) * eyeAt.scale(centre[2]);
  // Unfolding grows the net, so the picture zooms out. Lines shrink with it, so they
  // keep the same weight against the shape instead of looking heavier as it opens.
  const zoom = progress >= 1 ? 1 : folded / radius;
  const line = LINE * Math.max(zoom, 0.5);
  const seam = pad * 0.004;

  const drawn = net.faces
    .map((face) => {
      const m = mul(cam, transforms.get(face.id)!);
      const pts = face.points.map((p) => apply(m, [p[0], p[1], 0]));
      const depth = pts.reduce((s, p) => s + p[2], 0) / pts.length;
      // Normal of the printed side (+z in net space), rotation part only.
      const n: Vec3 = [m[2], m[6], m[10]];
      const middle: Vec3 = [0, 1, 2].map((i) => pts.reduce((s, p) => s + p[i], 0) / pts.length) as Vec3;
      const toEye = eyeAt.eye.map((v, i) => v - middle[i]);
      const front = n[0] * toEye[0] + n[1] * toEye[1] + n[2] * toEye[2] > 0.001;
      const light = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      const flat = (p: Vec2) => toScreen(apply(m, [p[0], p[1], 0]));
      const scales = pts.map((p) => eyeAt.scale(p[2]));
      return { face, flat, screen: pts.map(toScreen), scales, depth, front, light };
    })
    .sort((a, b) => a.depth - b.depth);

  return (
    <svg
      viewBox={`${c[0] - pad} ${c[1] - pad} ${pad * 2} ${pad * 2}`}
      className={className}
      overflow="visible"
      xmlns="http://www.w3.org/2000/svg"
    >
      {drawn.map(({ face, flat, screen, scales, front, light }) => {
        const poly = screen.map((p) => p.join(",")).join(" ");
        const artId = `${idPrefix}-${face.id}-art`;
        // An SVG picture can only be turned and slanted, not put in perspective: a face whose
        // ends sit at different depths is cut into small triangles, each placed on its own.
        const spread = Math.max(...scales) / Math.min(...scales) - 1;
        const pieces = spread < 0.004 ? 0 : Math.min(4, Math.ceil(spread * 6));
        const place = (t: [Vec2, Vec2, Vec2]) => `matrix(${affineFrom(t, [flat(t[0]), flat(t[1]), flat(t[2])]).join(" ")})`;
        return (
          <g
            key={face.id}
            onClick={onSelect ? () => onSelect(face.id) : undefined}
            className={onSelect ? "cursor-pointer" : undefined}
          >
            {front ? (
              <>
                <defs>
                  <g id={artId}>
                    <FaceArt face={face} design={design[face.id] ?? BLANK_FACE} clipId={`${idPrefix}-${face.id}`} />
                  </g>
                </defs>
                {pieces === 0 ? (
                  <use href={`#${artId}`} transform={place([face.points[0], face.points[1], face.points[2]])} />
                ) : (
                  <>
                    <defs>
                      <clipPath id={`${artId}-face`}>
                        <polygon points={poly} />
                      </clipPath>
                    </defs>
                    <g clipPath={`url(#${artId}-face)`}>
                      {triangles(face.points, pieces).map((t, i) => (
                        <g key={i}>
                          <clipPath id={`${artId}-${i}`}>
                            <polygon points={grow([flat(t[0]), flat(t[1]), flat(t[2])], seam).map((p) => p.join(",")).join(" ")} />
                          </clipPath>
                          <g clipPath={`url(#${artId}-${i})`}>
                            <use href={`#${artId}`} transform={place(t)} />
                          </g>
                        </g>
                      ))}
                    </g>
                  </>
                )}
              </>
            ) : (
              <polygon points={poly} fill="#F3F1EE" />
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
        );
      })}
    </svg>
  );
}
