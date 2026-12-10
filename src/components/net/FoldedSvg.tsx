import { BLANK_FACE, type Design } from "@/lib/design";
import { apply, camera, foldTransforms, mul, type Mat, type NetTemplate, type Vec3 } from "@/lib/net";
import { LINE } from "@/lib/line";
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

/** The net folded up (fully or part way) and drawn with a simple orthographic camera. */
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
}: Props) {
  const transforms = foldTransforms(net, progress);
  const cam = view ?? camera(yaw, pitch);

  // Centre on the folded object, sized by its bounding sphere so rotating never zooms.
  const { mid, radius } = boundingSphere(net, transforms);
  const c = apply(cam, frame?.centre ?? mid);
  const pad = frame?.half ?? radius * 1.08;
  // Unfolding grows the net, so the picture zooms out. Lines shrink with it, so they
  // keep the same weight against the shape instead of looking heavier as it opens.
  const zoom = progress >= 1 ? 1 : boundingSphere(net, foldTransforms(net, 1)).radius / radius;
  const line = LINE * Math.max(zoom, 0.5);

  const drawn = net.faces
    .map((face) => {
      const m = mul(cam, transforms.get(face.id)!);
      const pts = face.points.map((p) => apply(m, [p[0], p[1], 0]));
      const depth = pts.reduce((s, p) => s + p[2], 0) / pts.length;
      // Normal of the printed side (+z in net space), rotation part only.
      const n: Vec3 = [m[2], m[6], m[10]];
      const front = n[2] > 0.001;
      const light = Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);
      return { face, m, pts, depth, front, light };
    })
    .sort((a, b) => a.depth - b.depth);

  return (
    <svg
      viewBox={`${c[0] - pad} ${-c[1] - pad} ${pad * 2} ${pad * 2}`}
      className={className}
      overflow="visible"
      xmlns="http://www.w3.org/2000/svg"
    >
      {drawn.map(({ face, m, pts, front, light }) => {
        const poly = pts.map((p) => `${p[0]},${-p[1]}`).join(" ");
        return (
          <g
            key={face.id}
            onClick={onSelect ? () => onSelect(face.id) : undefined}
            className={onSelect ? "cursor-pointer" : undefined}
          >
            {front ? (
              <g transform={`matrix(${m[0]} ${-m[4]} ${m[1]} ${-m[5]} ${m[3]} ${-m[7]})`}>
                <FaceArt face={face} design={design[face.id] ?? BLANK_FACE} clipId={`${idPrefix}-${face.id}`} />
              </g>
            ) : (
              <polygon points={poly} fill="#F3F1EE" />
            )}
            <polygon
              points={poly}
              fill="#3A3836"
              fillOpacity={(1 - light) * (front ? 0.26 : 0.16)}
              stroke="#3A3836"
              strokeWidth={line}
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
