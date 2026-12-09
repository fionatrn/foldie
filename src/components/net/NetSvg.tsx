import { BLANK_FACE, type Design } from "@/lib/design";
import { classifyEdges, netBounds, tabPolygon, type NetTemplate } from "@/lib/net";
import { LINE } from "@/lib/line";
import { FaceArt } from "./FaceArt";

type Props = {
  net: NetTemplate;
  design: Design;
  idPrefix: string;
  /** True-scale output in millimetres, with print line weights. */
  print?: boolean;
  selected?: string | null;
  onSelect?: (faceId: string) => void;
  className?: string;
  margin?: number;
};

/** The flat dieline: artwork, glue tabs, solid cut lines and dashed fold lines. */
export function NetSvg({ net, design, idPrefix, print, selected, onSelect, className, margin = 6 }: Props) {
  const b = netBounds(net);
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const edges = classifyEdges(net);
  const vb = [b.minX - margin, b.minY - margin, b.w + margin * 2, b.h + margin * 2];
  const line = print ? { strokeWidth: 0.3 } : { strokeWidth: LINE, vectorEffect: "non-scaling-stroke" as const };

  return (
    <svg
      viewBox={vb.join(" ")}
      width={print ? `${vb[2]}mm` : undefined}
      height={print ? `${vb[3]}mm` : undefined}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      {edges
        .filter((e) => e.kind === "tab")
        .map((e) => (
          <polygon
            key={`tab-${e.face}-${e.edge}`}
            points={tabPolygon(faces.get(e.face)!, e.a, e.b)
              .map((p) => p.join(","))
              .join(" ")}
            fill="#FFFFFF"
            stroke="#3A3836"
            strokeLinejoin="round"
            {...line}
          />
        ))}

      {net.faces.map((face) => (
        <g
          key={face.id}
          onClick={onSelect ? () => onSelect(face.id) : undefined}
          className={onSelect ? "cursor-pointer [&:hover>.face-hover]:opacity-100" : undefined}
        >
          <FaceArt face={face} design={design[face.id] ?? BLANK_FACE} clipId={`${idPrefix}-${face.id}`} />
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
          strokeDasharray={e.kind === "cut" ? undefined : print ? "2 1.4" : "5 4"}
          strokeLinecap="round"
          {...line}
        />
      ))}

      {selected && faces.get(selected) && (
        <polygon
          points={faces
            .get(selected)!
            .points.map((p) => p.join(","))
            .join(" ")}
          fill="none"
          stroke="#6A83A3"
          strokeWidth={4}
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          pointerEvents="none"
        />
      )}
    </svg>
  );
}
