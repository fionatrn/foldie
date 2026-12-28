import { accentOn, AWNING_STRIPE, fontOf, inkOn, PHOTO_COVER, shapeLine, type FaceDesign, type FaceElement, type LabelElement, type ShapeElement, type StickerElement, type TextElement } from "@/lib/design";
import { labelText, photoBox, textBox } from "@/lib/elements";
import { labelOf } from "@/lib/labels";
import { artFrame, type Face, type Vec2 } from "@/lib/net";
import { shapeOf } from "@/lib/shapes";
import { lineOf, paperParts, pipedParts, solidParts, stickerLine, stickerOf, stretchPath } from "@/lib/stickers";

/** A little sprig, 1 long, its stem's foot at the origin, pointing up: two leaves off a short stem, the leaves pattern's mark. */
const LEAF = "M0,0.5 L0,-0.55 M0,0.18 C-0.18,0.1 -0.5,-0.05 -0.5,-0.3 C-0.26,-0.32 -0.06,-0.12 0,0.18Z M0,-0.12 C0.18,-0.2 0.5,-0.35 0.5,-0.6 C0.26,-0.62 0.06,-0.42 0,-0.12Z";
/** A small heart, 2 across, centred on the origin. */
const HEART =
  "M0,0.9 C-0.35,0.62 -1,0.2 -1,-0.32 C-1,-0.72 -0.66,-0.95 -0.36,-0.95 C-0.16,-0.95 -0.04,-0.84 0,-0.68 C0.04,-0.84 0.16,-0.95 0.36,-0.95 C0.66,-0.95 1,-0.72 1,-0.32 C1,0.2 0.35,0.62 0,0.9Z";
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
  } else if (id === "leaves") {
    // Little leaves on stems, each turned its own way, in staggered rows.
    const g = 11;
    for (let y = y0 + g / 2, r = 0; y < h / 2 + g; y += g * 0.85, r++)
      for (let x = x0 + (r % 2 ? g : g / 2), i = 0; x < w / 2 + g; x += g, i++)
        els.push(
          <path
            key={`${x},${y}`}
            d={LEAF}
            fill={color}
            stroke={color}
            strokeWidth={0.07}
            strokeLinecap="round"
            transform={`translate(${x} ${y}) rotate(${((r * 3 + i * 5) % 7) * 50 - 150}) scale(${(r + i) % 3 ? 4.6 : 5.6})`}
          />,
        );
  } else if (id === "hearts") {
    const g = 10;
    for (let y = y0 + g / 2, r = 0; y < h / 2 + g; y += g * 0.8, r++)
      for (let x = x0 + (r % 2 ? g : g / 2), i = 0; x < w / 2 + g; x += g, i++)
        els.push(
          <path
            key={`${x},${y}`}
            d={HEART}
            fill={color}
            transform={`translate(${x} ${y}) rotate(${(i + r) % 2 ? -12 : 12}) scale(1.5)`}
          />,
        );
  } else if (id === "awning") {
    // Wide stripes straight down the page, as on a shop's awning, one right in its middle.
    const g = AWNING_STRIPE;
    for (let x = -g / 2 - g * 2 * Math.ceil(w / 2 / (g * 2)); x < w / 2; x += g * 2)
      els.push(<rect key={x} x={x} y={-h} width={g} height={h * 2} fill={color} opacity={0.9} />);
  } else if (id === "lattice") {
    // Lines of icing crossing in tall diamonds: one path, so a crossing is no stronger than the lines.
    const [gx, gy] = [7, 10];
    const across = w / 2 + (h * gx) / gy;
    let d = "";
    for (let i = -Math.ceil(across / gx); i * gx <= across; i++)
      for (const lean of [-1, 1]) {
        const run = ((lean * h) / 2) * (gx / gy);
        d += `M${i * gx - run} ${y0}L${i * gx + run} ${-y0}`;
      }
    els.push(<path key="lattice" d={d} fill="none" stroke={color} strokeWidth={1.2} />);
  } else if (id === "ribbon" || id === "ribbon-cross") {
    els.push(<rect key="v" x={-5} y={-h} width={10} height={h * 2} fill={color} opacity={0.9} />);
    if (id === "ribbon-cross")
      els.push(<rect key="h" x={-w} y={-5} width={w * 2} height={10} fill={color} opacity={0.9} />);
  }
  return <>{els}</>;
}

/** One text block, centred on its own (x, y) in the face's upright frame. */
function TextArt({ el, color }: { el: TextElement; color: string }) {
  const lines = el.text.split("\n");
  // Left and right set the lines against the box's edges; the box stays centred on (x, y).
  const half = textBox(el).w / 2;
  const edge = el.align === "left" ? -half : el.align === "right" ? half : 0;
  return (
    <text
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
      textAnchor={el.align === "left" ? "start" : el.align === "right" ? "end" : "middle"}
      fontSize={el.size}
      fontWeight={el.bold ? 700 : undefined}
      fontStyle={el.italic ? "italic" : undefined}
      textDecoration={el.underline ? "underline" : undefined}
      fill={el.color ?? color}
      style={{ fontFamily: fontOf(el).family }}
    >
      {lines.map((l, i) => (
        <tspan key={i} x={edge} dy={i === 0 ? `${0.35 - (lines.length - 1) * 0.6}em` : "1.2em"}>
          {l}
        </tspan>
      ))}
    </text>
  );
}

/**
 * One sticker, its box centred on its own (x, y) in the face's upright frame. Stretched by moving
 * its points, never by scaling the drawing, so its line is one width all round.
 */
/** One sticker; `solidOnly`, only its paper and solid parts (the folded view draws its lines apart, over the picture). */
export function StickerArt({ el, color, solidOnly }: { el: Pick<StickerElement, "sticker" | "x" | "y" | "w" | "h" | "rotate" | "color">; color: string; solidOnly?: boolean }) {
  return (
    <g
      data-sticker={el.sticker}
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
      fill="none"
      stroke={el.color ?? color}
      strokeWidth={lineOf(el)}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {stickerOf(el.sticker).paths.map((d, i) =>
        // A paper part is filled white and a solid part in the ink, in the drawing's order.
        paperParts(el.sticker).includes(i) || solidParts(el.sticker).includes(i) ? (
          <path
            key={i}
            d={stretchPath(d, el.w, el.h)}
            fill={paperParts(el.sticker).includes(i) ? "#FFFFFF" : (el.color ?? color)}
            fillRule="evenodd"
            stroke="none"
          />
        ) : (
          !solidOnly && <path key={i} d={stretchPath(d, el.w, el.h)} stroke={pipedParts(el.sticker).includes(i) ? "#FFFFFF" : undefined} />
        ),
      )}
    </g>
  );
}

/**
 * One text sticker: its outline, drawn for its own width and height so the line is one width all
 * round, and its words set to fit inside, in the same ink.
 */
export function LabelArt({ el, color, lines = true }: { el: LabelElement; color: string; lines?: boolean }) {
  const ink = el.color ?? color;
  return (
    <g>
      {lines && <path
        d={labelOf(el.label).path(el.w, el.h)}
        transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
        fill="none"
        stroke={ink}
        strokeWidth={stickerLine(el.w, el.h)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />}
      {el.text.trim() && <TextArt el={labelText(el)} color={ink} />}
    </g>
  );
}

/**
 * One shape, drawn for its own width and height about its (x, y), so its outline is the width it
 * was given all round however it is sized; its fill under its outline. Drawn with the rest of the
 * page's art everywhere, the 3D view too, so shapes lie on one another as they do on the page.
 */
export function ShapeArt({
  el,
  color,
}: {
  el: Pick<ShapeElement, "shape" | "x" | "y" | "w" | "h" | "rotate" | "color" | "filled" | "fill" | "outline" | "line" | "radius">;
  color: string;
}) {
  const width = shapeLine(el);
  if (!el.filled && !width) return null;
  return (
    <path
      data-shape={el.shape}
      d={shapeOf(el.shape).path(el.w, el.h, el.radius)}
      transform={`translate(${el.x} ${el.y}) rotate(${el.rotate})`}
      fill={el.filled ? (el.fill ?? color) : "none"}
      stroke={width ? (el.color ?? color) : undefined}
      strokeWidth={width || undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

/** The ink that reads on a page: white over a photo, else the one that suits its colour. */
export const pageInk = (design: FaceDesign) => (design.image ? "#FFFFFF" : inkOn(design.fill));

/** A sticker's or label's line on a face: its path, ink and width (mm), where it sits, and which sticker or label it is. */
export type InkLine = { d: string; color: string; width: number; x: number; y: number; rotate: number; name: string };

/**
 * The lines of one sticker or label on a page inked `ink`, for drawing apart from the rest of its
 * art (`FaceArt` with `lines={false}`), in its place among the page's elements. Each sits in the
 * face's upright frame (`artFrame`). A text or shape has none: it is drawn with the page's art.
 */
export function inkLinesOf(el: FaceElement, ink: string): InkLine[] {
  if (el.kind === "text" || el.kind === "shape") return [];
  const paths = el.kind === "sticker" ? stickerOf(el.sticker).paths.map((d) => stretchPath(d, el.w, el.h)) : [labelOf(el.label).path(el.w, el.h)];
  const width = el.kind === "sticker" ? lineOf(el) : stickerLine(el.w, el.h);
  const name = el.kind === "sticker" ? el.sticker : el.label;
  // Solid parts are painted with the picture, under what goes on after them.
  const piped = el.kind === "sticker" ? pipedParts(el.sticker) : [];
  const solid = el.kind === "sticker" ? [...solidParts(el.sticker), ...paperParts(el.sticker)] : [];
  return paths.flatMap((d, i) => (solid.includes(i) ? [] : [{ d, color: piped.includes(i) ? "#FFFFFF" : (el.color ?? ink), width, x: el.x, y: el.y, rotate: el.rotate, name }]));
}

/** The lines of all a face's stickers and labels, bottom up. */
export function inkLines(design: FaceDesign): InkLine[] {
  const ink = pageInk(design);
  return design.elements.flatMap((el) => inkLinesOf(el, ink));
}

/**
 * Artwork for one face, drawn in net coordinates (mm) and clipped to the face.
 * Pattern, photo and elements sit in the face's upright frame (`artFrame`),
 * so they read correctly once the net is folded.
 */
export function FaceArt({
  face,
  design,
  clipId,
  lines = true,
  ground = true,
  holes = [],
  outline,
}: {
  face: Face;
  design: FaceDesign;
  clipId: string;
  lines?: boolean;
  /** `false` leaves the page's colour, pattern and photo out, for elements drawn over them apart. */
  ground?: boolean;
  /** Windows cut out of the face, as paths in net coordinates: the art leaves them open. */
  holes?: string[];
  /** The face's outline as cut, where its edges are shaped: the art keeps inside it. */
  outline?: Vec2[];
}) {
  const { cx, cy, rot, w, h } = artFrame(face);
  const poly = (outline ?? face.points).map((p) => p.join(",")).join(" ");
  const ink = pageInk(design);
  const place = design.photo ?? PHOTO_COVER;
  const photo = photoBox(place, { w, h });

  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <path d={`M${poly}Z${holes.join("")}`} clipRule="evenodd" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        {ground && <polygon points={poly} fill={design.fill} />}
        <g transform={`translate(${cx} ${cy}) rotate(${rot})`}>
          {ground && <Pattern id={design.pattern} w={w * 1.5} h={h * 1.5} color={accentOn(design.fill)} />}
          {ground && design.image && (
            <image
              href={design.image}
              transform={`translate(${place.x} ${place.y}) rotate(${place.rotate})`}
              x={-photo.w / 2}
              y={-photo.h / 2}
              width={photo.w}
              height={photo.h}
              preserveAspectRatio="xMidYMid slice"
            />
          )}
          {design.elements.map((el) =>
            el.kind === "sticker" ? (
              <StickerArt key={el.id} el={el} color={ink} solidOnly={!lines} />
            ) : el.kind === "shape" ? (
              <ShapeArt key={el.id} el={el} color={ink} />
            ) : el.kind === "label" ? (
              <LabelArt key={el.id} el={el} color={ink} lines={lines} />
            ) : (
              el.text && <TextArt key={el.id} el={el} color={ink} />
            ),
          )}
        </g>
      </g>
    </g>
  );
}
