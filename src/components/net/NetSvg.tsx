import { BLANK_FACE, type Design } from "@/lib/design";
import { classifyEdges, edgeParts, flapPolygons, netBounds, tabOf, tabSides, type NetTemplate } from "@/lib/net";
import { slotOutline } from "@/lib/flaps";
import { LINE } from "@/lib/line";
import { shapedPages } from "@/lib/edges";
import { LINE_STYLE } from "@/lib/lines";
import { windowPath } from "@/lib/windows";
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
  /** Folds drawn (the default); false leaves them off, only the cuts printed. */
  folds?: boolean;
};

/** The flat dieline: artwork, glue tabs, solid cut lines and dashed fold lines. */
export function NetSvg({ net, design, idPrefix, print, scale = 1, selected, onSelect, className, margin = 6, nested, line: width, folds = true }: Props) {
  const b = netBounds(net);
  const faces = new Map(net.faces.map((f) => [f.id, f]));
  const edges = classifyEdges(net);
  const shaped = shapedPages(net);
  const profileOf = (face: string, edge: number) => net.profiles?.find((p) => p.face === face && p.edge === edge)?.profile ?? "straight";
  const vb = [b.minX - margin, b.minY - margin, b.w + margin * 2, b.h + margin * 2];
  const line = print
    ? { strokeWidth: 0.25 / scale }
    : {
        strokeWidth: LINE,
        vectorEffect: "non-scaling-stroke" as const,
        ...(width && { style: { strokeWidth: width } }),
      };
  const INK = "#3A3836";
  // Printed, folds are faint and fine: there to find, not to be seen on the folded shape.
  // On a small drawing (a card's preview) they are grey and finer than the cuts, so the artwork stays in front.
  const fold = print
    ? { stroke: "#000000", strokeOpacity: 0.15, strokeWidth: 0.15 / scale }
    : width
      ? { stroke: "#8E8A86", style: { strokeWidth: `max(0.8px, 0.55 * ${width})` } }
      : { stroke: "#6A83A3" };
  const foldDash = print ? `${2 / scale} ${1.4 / scale}` : "5 4";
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
      {/* Under each fold, its page's colour: two pages that only touch let the ground through along their smoothed edges, seen in the gaps of the dashes. */}
      {!print &&
        edges
          .filter((e) => e.kind !== "cut")
          .map((e) => (
            <line
              key={`seam-${e.face}-${e.edge}`}
              data-seam=""
              x1={e.a[0]}
              y1={e.a[1]}
              x2={e.b[0]}
              y2={e.b[1]}
              stroke={(design[e.face] ?? BLANK_FACE).fill}
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          ))}

      {edges
        .filter((e) => e.kind === "tab")
        .map((e) => {
          const face = faces.get(e.face)!;
          const t = tabOf(net, e);
          const kind = t.kind ?? "glue";
          const own = design[e.face] ?? BLANK_FACE;
          return (
            <g key={`tab-${e.face}-${e.edge}`} data-flap={`${e.face}:${e.edge}`} data-kind={kind}>
              {/* One piece, or a lock tab's nubs. */}
              {flapPolygons(face, t, e.a, e.b).map((tab, i) => {
                const points = tab.map((p) => p.join(",")).join(" ");
                return (
                  <g key={i}>
                    {/* Every flap takes its page's background, its colour and pattern: printed on as the page is. */}
                    <FaceArt
                      face={{ id: `${e.face}~${e.edge}`, name: face.name, points: tab, upright: face.upright }}
                      design={{ ...BLANK_FACE, fill: own.fill, pattern: own.pattern, inks: own.inks, patternTurn: own.patternTurn }}
                      clipId={`${idPrefix}-flap-${e.face}-${e.edge}-${i}`}
                    />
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
          // A focused page shows by its tint, and the picked one by the veil on the others. The site's own focus frame
          // would be drawn on the net's scale, huge when zoomed in; it wins over a class, so it is switched off here.
          style={onSelect && { outline: "none" }}
          className={onSelect ? "cursor-pointer [&:focus-visible:not([aria-pressed=true])>.face-hover]:opacity-100 [&:hover>.face-hover]:opacity-100" : undefined}
        >
          <FaceArt
            face={face}
            design={design[face.id] ?? BLANK_FACE}
            clipId={`${idPrefix}-${face.id}`}
            holes={net.windows?.filter((w) => w.face === face.id).map(windowPath)}
            outline={shaped.get(face.id)?.outline}
          />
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

      {edges.map((e) => {
        const run = e.kind === "cut" ? shaped.get(e.face)?.runs[e.edge] : undefined;
        // A lock tab's edge: folded along its nubs' bases, and cut between them.
        if (e.kind === "tab" && tabOf(net, e).kind === "lock") {
          const len = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
          const at = (s: number) => [e.a[0] + ((e.b[0] - e.a[0]) * s) / len, e.a[1] + ((e.b[1] - e.a[1]) * s) / len];
          const part = (s0: number, s1: number, isFold: boolean) => {
            const [p, q] = [at(s0), at(s1)];
            if (isFold && !folds) return null;
            return (
              <line
                key={`${e.face}-${e.edge}-${s0}`}
                data-edge={`${e.face}:${e.edge}`}
                {...(isFold && { "data-fold": "" })}
                x1={p[0]}
                y1={p[1]}
                x2={q[0]}
                y2={q[1]}
                stroke={INK}
                strokeDasharray={isFold ? foldDash : undefined}
                strokeLinecap="round"
                {...line}
                {...(isFold && fold)}
              />
            );
          };
          return edgeParts(tabOf(net, e), len).map((x) => part(x.from, x.to, x.fold));
        }
        // A shaped cut edge: cut along its shape, solid.
        if (run && run.length > 2)
          return (
            <polyline
              key={`${e.face}-${e.edge}`}
              data-edge={`${e.face}:${e.edge}`}
              data-profile={profileOf(e.face, e.edge)}
              points={run.map((p) => p.join(",")).join(" ")}
              fill="none"
              stroke={INK}
              strokeLinejoin="round"
              strokeLinecap="round"
              {...line}
            />
          );
        if (e.kind !== "cut" && !folds) return null;
        return (
          <line
            key={`${e.face}-${e.edge}`}
            data-edge={`${e.face}:${e.edge}`}
            {...(e.kind !== "cut" && { "data-fold": "" })}
            x1={e.a[0]}
            y1={e.a[1]}
            x2={e.b[0]}
            y2={e.b[1]}
            stroke={INK}
            strokeDasharray={e.kind === "cut" ? undefined : foldDash}
            strokeLinecap="round"
            {...line}
            {...(e.kind !== "cut" && fold)}
          />
        );
      })}

      {/* Half-moons for half-moon locks: cut along the curve, folded along the straight side. */}
      {net.moons?.map((m, i) => (
        <g key={`moon-${m.face}-${i}`}>
          {folds && (
            <line data-moon-fold={m.face} data-fold="" x1={m.a[0]} y1={m.a[1]} x2={m.b[0]} y2={m.b[1]} strokeDasharray={foldDash} strokeLinecap="round" {...line} {...fold} />
          )}
          <polyline data-moon={m.face} points={m.curve.map((p) => p.join(",")).join(" ")} fill="none" stroke={INK} strokeLinejoin="round" strokeLinecap="round" {...line} />
        </g>
      ))}

      {/* Slots for lock tabs and slits for half-moons: cut, solid, as slits are. */}
      {net.locks?.map((s, i) => (
        <polygon key={`lock-${s.face}-${i}`} data-lock={s.face} points={slotOutline(s).map((p) => p.join(",")).join(" ")} fill="none" stroke={INK} strokeLinejoin="round" {...line} />
      ))}

      {/* Lines inside pages: slits, perforations and half cuts, in the cut's ink. */}
      {net.lines?.map((l) => {
        const style = LINE_STYLE[l.kind];
        const dash = print ? style.dash?.map((d) => d / scale).join(" ") : (style.screen ?? undefined);
        return (
          <line
            key={`line-${l.id}`}
            data-line={l.id}
            data-kind={l.kind}
            x1={l.a[0]}
            y1={l.a[1]}
            x2={l.b[0]}
            y2={l.b[1]}
            stroke={INK}
            strokeDasharray={dash}
            strokeLinecap="round"
            {...line}
          />
        );
      })}

      {/* Windows: cut out like the outline, solid. */}
      {net.windows?.map((w) => (
        <path key={`window-${w.id}`} data-window={w.id} d={windowPath(w)} fill="none" stroke="#3A3836" strokeLinejoin="round" {...line} />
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
    </svg>
  );
}
