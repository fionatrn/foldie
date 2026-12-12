import { BLANK_FACE, type Design } from "@/lib/design";
import { centroid, classifyEdges, netBounds, tabPolygon, tabSides, type EdgeInfo, type NetTemplate } from "@/lib/net";
import { LINE } from "@/lib/line";
import { cm } from "@/lib/paper";
import { FaceArt } from "./FaceArt";

type Props = {
  net: NetTemplate;
  design: Design;
  idPrefix: string;
  /** True-scale output in millimetres, with print line weights. */
  print?: boolean;
  /** Printed this many times the net's own size. */
  scale?: number;
  /** The page being worked on: every other page and tab is faded back. */
  selected?: string | null;
  onSelect?: (faceId: string) => void;
  className?: string;
  margin?: number;
  /**
   * Draw inside another SVG: the net keeps its own millimetre coordinates,
   * so the parent can move, turn and zoom it with a transform.
   */
  nested?: boolean;
  /** Screen width of the lines (a CSS length), when not LINE: see `smallLine`. */
  line?: string;
  /** Each cut and fold edge's printed length in cm, written just inside it. */
  lengths?: boolean;
};

/** Where an edge's length is written: its middle, a little in towards its page, turned to read along it. */
function lengthLabel(e: EdgeInfo, inward: [number, number], scale: number) {
  const [dx, dy] = [e.b[0] - e.a[0], e.b[1] - e.a[1]];
  const len = Math.hypot(dx, dy);
  const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2];
  // The normal that points into the page.
  let [nx, ny] = [-dy / len, dx / len];
  if (nx * (inward[0] - mid[0]) + ny * (inward[1] - mid[1]) < 0) [nx, ny] = [-nx, -ny];
  let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (deg > 90) deg -= 180;
  else if (deg <= -90) deg += 180;
  const off = 2.6 / scale;
  return { x: mid[0] + nx * off, y: mid[1] + ny * off, deg, mm: len * scale };
}

/** The flat dieline: artwork, glue tabs, solid cut lines and dashed fold lines. */
export function NetSvg({ net, design, idPrefix, print, scale = 1, selected, onSelect, className, margin = 6, nested, line: width, lengths }: Props) {
  const b = netBounds(net);
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const edges = classifyEdges(net);
  const vb = [b.minX - margin, b.minY - margin, b.w + margin * 2, b.h + margin * 2];
  const line = print
    ? { strokeWidth: 0.3 / scale }
    : {
        strokeWidth: LINE,
        vectorEffect: "non-scaling-stroke" as const,
        ...(width && { style: { strokeWidth: width } }),
      };
  const focus = selected && faces.has(selected) ? selected : null;
  /** Paper-coloured veil over what is not being worked on. */
  const veil = (points: string, on: boolean) =>
    !print && (
      <polygon
        points={points}
        fill="#F8F4EF"
        className="pointer-events-none transition-opacity duration-200"
        opacity={on ? 0.62 : 0}
      />
    );

  return (
    <svg
      viewBox={vb.join(" ")}
      {...(nested
        ? { x: vb[0], y: vb[1], width: vb[2], height: vb[3], overflow: "visible" }
        : { width: print ? `${vb[2] * scale}mm` : undefined, height: print ? `${vb[3] * scale}mm` : undefined })}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {edges
        .filter((e) => e.kind === "tab")
        .map((e) => {
          const tab = tabPolygon(faces.get(e.face)!, e.a, e.b);
          const points = tab.map((p) => p.join(",")).join(" ");
          return (
            <g key={`tab-${e.face}-${e.edge}`}>
              <polygon points={points} fill="#FFFFFF" />
              <polyline
                points={tabSides(tab).map((p) => p.join(",")).join(" ")}
                fill="none"
                stroke="#3A3836"
                strokeLinejoin="round"
                strokeLinecap="round"
                {...line}
              />
              {veil(points, !!focus)}
            </g>
          );
        })}

      {net.faces.map((face) => (
        <g
          key={face.id}
          data-face={face.id}
          {...(onSelect && {
            role: "button",
            "aria-label": face.name,
            "aria-pressed": face.id === selected,
            tabIndex: 0,
            onClick: () => onSelect(face.id),
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              onSelect(face.id);
            },
          })}
          className={onSelect ? "cursor-pointer outline-none [&:focus-visible>.face-hover]:opacity-100 [&:hover>.face-hover]:opacity-100" : undefined}
        >
          <FaceArt face={face} design={design[face.id] ?? BLANK_FACE} clipId={`${idPrefix}-${face.id}`} />
          {veil(face.points.map((p) => p.join(",")).join(" "), !!focus && face.id !== focus)}
          {onSelect && (
            <polygon
              className="face-hover opacity-0 transition-opacity"
              points={face.points.map((p) => p.join(",")).join(" ")}
              fill="rgba(106,131,163,0.12)"
            />
          )}
        </g>
      ))}

      {edges.map((e) => (
        <line
          key={`${e.face}-${e.edge}`}
          x1={e.a[0]}
          y1={e.a[1]}
          x2={e.b[0]}
          y2={e.b[1]}
          stroke={e.kind === "cut" ? "#3A3836" : "#6A83A3"}
          strokeDasharray={e.kind === "cut" ? undefined : print ? `${2 / scale} ${1.4 / scale}` : "5 4"}
          strokeLinecap="round"
          {...line}
        />
      ))}

      {/* Cuts inside pages, where another page goes through: dashed like a fold, in the cut's colour. */}
      {net.slots?.map((s, i) => (
        <line
          key={`slot-${s.face}-${i}`}
          data-slot={s.face}
          x1={s.a[0]}
          y1={s.a[1]}
          x2={s.b[0]}
          y2={s.b[1]}
          stroke="#3A3836"
          strokeDasharray={print ? `${3 / scale} ${1.2 / scale}` : "8 4"}
          strokeLinecap="round"
          {...line}
        />
      ))}

      {lengths &&
        edges
          .filter((e) => e.kind !== "tab")
          .map((e) => ({ e, ...lengthLabel(e, centroid(faces.get(e.face)!.points), scale) }))
          // Too short to hold its own number.
          .filter((l) => l.mm >= 12)
          .map(({ e, x, y, deg, mm }) => (
            <text
              key={`len-${e.face}-${e.edge}`}
              data-length
              x={x}
              y={y}
              transform={`rotate(${deg} ${x} ${y})`}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={2.2 / scale}
              fill="#6E6B67"
              // A white edge round the letters, so they read on a dark page too.
              stroke="#FFFFFF"
              strokeWidth={0.5 / scale}
              strokeLinejoin="round"
              paintOrder="stroke"
              fontFamily="system-ui, sans-serif"
            >
              {cm(mm)} cm
            </text>
          ))}
    </svg>
  );
}
