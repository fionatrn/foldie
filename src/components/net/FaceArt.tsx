import { accentOn, inkOn, type FaceDesign } from "@/lib/design";
import { bounds, centroid, type Face } from "@/lib/net";

const SPARKLE = "M0,-1 C0.12,-0.12 0.12,-0.12 1,0 C0.12,0.12 0.12,0.12 0,1 C-0.12,0.12 -0.12,0.12 -1,0 C-0.12,-0.12 -0.12,-0.12 0,-1Z";

/** Pattern shapes covering a w×h box centred on the origin. */
function Pattern({ id, w, h, color }: { id: FaceDesign["pattern"]; w: number; h: number; color: string }) {
  const x0 = -w / 2;
  const y0 = -h / 2;
  const els: React.ReactNode[] = [];
  if (id === "dots") {
    const g = 7;
    for (let y = y0 + g / 2, r = 0; y < h / 2; y += g, r++)
      for (let x = x0 + (r % 2 ? g : g / 2); x < w / 2; x += g)
        els.push(<circle key={`${x},${y}`} cx={x} cy={y} r={0.9} fill={color} />);
  } else if (id === "stars") {
    const g = 13;
    for (let y = y0 + g / 2, r = 0; y < h / 2 + g; y += g * 0.8, r++)
      for (let x = x0 + (r % 2 ? g : g / 2); x < w / 2 + g; x += g)
        els.push(
          <path key={`${x},${y}`} d={SPARKLE} fill={color} transform={`translate(${x} ${y}) scale(${r % 3 ? 2 : 2.8})`} />,
        );
  } else if (id === "stripes") {
    const g = 6;
    const span = w + h;
    for (let i = -span; i < span; i += g)
      els.push(
        <line key={i} x1={i} y1={-span} x2={i + span} y2={span} stroke={color} strokeWidth={1.3} opacity={0.8} />,
      );
  } else if (id === "checks") {
    const g = 8;
    for (let y = y0, r = 0; y < h / 2; y += g, r++)
      for (let x = x0 + (r % 2) * g; x < w / 2; x += g * 2)
        els.push(<rect key={`${x},${y}`} x={x} y={y} width={g} height={g} fill={color} opacity={0.35} />);
  } else if (id === "ribbon" || id === "ribbon-cross") {
    els.push(<rect key="v" x={-5} y={-h} width={10} height={h * 2} fill={color} opacity={0.9} />);
    if (id === "ribbon-cross")
      els.push(<rect key="h" x={-w} y={-5} width={w * 2} height={10} fill={color} opacity={0.9} />);
  }
  return <>{els}</>;
}

/**
 * Artwork for one face, drawn in net coordinates (mm) and clipped to the face.
 * Patterns, photo and text are turned by `face.upright` so they read correctly
 * once the net is folded.
 */
export function FaceArt({ face, design, clipId }: { face: Face; design: FaceDesign; clipId: string }) {
  const b = bounds(face.points);
  const [cx, cy] = face.points.length === 3 ? centroid(face.points) : [b.minX + b.w / 2, b.minY + b.h / 2];
  const rot = face.upright ?? 0;
  const sideways = Math.abs(rot % 180) === 90;
  const w = sideways ? b.h : b.w;
  const h = sideways ? b.w : b.h;
  const poly = face.points.map((p) => p.join(",")).join(" ");
  const lines = design.text ? design.text.split("\n") : [];
  const fontSize = Math.max(4, Math.min(w, h) * (face.points.length === 3 ? 0.13 : 0.17));

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <polygon points={poly} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <polygon points={poly} fill={design.fill} />
        <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
          <Pattern id={design.pattern} w={w * 1.5} h={h * 1.5} color={accentOn(design.fill)} />
          {design.image && (
            <image
              href={design.image}
              x={-w / 2}
              y={-h / 2}
              width={w}
              height={h}
              preserveAspectRatio="xMidYMid slice"
            />
          )}
          {lines.length > 0 && (
            <text
              textAnchor="middle"
              fontSize={fontSize}
              fill={design.image ? "#FFFFFF" : inkOn(design.fill)}
              style={{ fontFamily: "var(--font-swanky), cursive" }}
              y={face.points.length === 3 && rot === 0 ? h * 0.12 : 0}
            >
              {lines.map((l, i) => (
                <tspan key={i} x={0} dy={i === 0 ? `${0.35 - (lines.length - 1) * 0.6}em` : "1.2em"}>
                  {l}
                </tspan>
              ))}
            </text>
          )}
        </g>
      </g>
    </g>
  );
}
